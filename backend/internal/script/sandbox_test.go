package script

import (
	"context"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestGojaSandbox_ExecuteJS_Success(t *testing.T) {
	sandbox := NewGojaSandbox()
	ctx := context.Background()

	source := `
		var x = 10;
		var y = 20;
		progress(50, "halfway");
		({ result: x + y });
	`

	result, err := sandbox.ExecuteJS(ctx, source, DefaultResourceLimits(), nil)

	require.NoError(t, err)
	assert.Equal(t, "success", result.Status)
	assert.NotEmpty(t, result.TaskID)
	assert.Equal(t, int64(30), result.Result["result"])
	assert.GreaterOrEqual(t, result.DurationMs, int64(0))
}

func TestGojaSandbox_ExecuteJS_WithProgressCallback(t *testing.T) {
	sandbox := NewGojaSandbox()
	ctx := context.Background()

	var updates []ProgressUpdate
	source := `
		progress(25, "start");
		progress(75, "middle");
		"done";
	`

	result, err := sandbox.ExecuteJS(ctx, source, DefaultResourceLimits(), func(u ProgressUpdate) {
		updates = append(updates, u)
	})

	require.NoError(t, err)
	assert.Equal(t, "success", result.Status)
	assert.GreaterOrEqual(t, len(updates), 2)
	assert.Equal(t, 25, updates[0].Progress)
	assert.Equal(t, "start", updates[0].Message)
	assert.Equal(t, 75, updates[1].Progress)
	assert.Equal(t, "middle", updates[1].Message)
}

func TestGojaSandbox_ExecuteJS_Timeout(t *testing.T) {
	sandbox := NewGojaSandbox()
	ctx := context.Background()

	source := `
		var i = 0;
		while (true) {
			i++;
			if (i % 1000 === 0) { progress(0, "spin"); }
		}
	`

	limits := DefaultResourceLimits()
	limits.MaxExecutionTimeSecs = 0.1

	result, err := sandbox.ExecuteJS(ctx, source, limits, nil)

	assert.Error(t, err)
	assert.Equal(t, ErrTimeout, err)
	assert.Equal(t, "timeout", result.Status)
	assert.Contains(t, result.Error, "timeout")
}

func TestGojaSandbox_ExecuteJS_ScriptError(t *testing.T) {
	sandbox := NewGojaSandbox()
	ctx := context.Background()

	source := `throw new Error("intentional error");`

	result, err := sandbox.ExecuteJS(ctx, source, DefaultResourceLimits(), nil)

	assert.Error(t, err)
	assert.Equal(t, "failed", result.Status)
	assert.Contains(t, result.Error, "intentional error")
}

func TestGojaSandbox_ExecuteJS_ConsoleLog(t *testing.T) {
	sandbox := NewGojaSandbox()
	ctx := context.Background()

	var logs []string
	source := `
		console.log("hello");
		console.log("world", 123);
	`

	result, err := sandbox.ExecuteJS(ctx, source, DefaultResourceLimits(), func(u ProgressUpdate) {
		if u.Message != "" {
			logs = append(logs, u.Message)
		}
	})

	require.NoError(t, err)
	assert.Equal(t, "success", result.Status)
	assert.Contains(t, logs, "[LOG] hello")
	assert.Contains(t, logs, "[LOG] world 123")
}

func TestValidateScriptSource_RejectsForbiddenTokens(t *testing.T) {
	assert.Error(t, ValidateScriptSource("const fs = require('fs');"))
	assert.Error(t, ValidateScriptSource("process.exit(1)"))
	assert.Error(t, ValidateScriptSource("fetch('http://evil')"))
	assert.NoError(t, ValidateScriptSource("const x = 1 + 2;"))
}

func TestValidateScriptConfig_DeniesHighRiskPermissions(t *testing.T) {
	assert.Error(t, ValidateScriptConfig(ScriptConfig{
		Language:    "javascript",
		Source:      "1+1",
		Permissions: []Permission{PermNetwork},
	}))
	assert.Error(t, ValidateScriptConfig(ScriptConfig{
		Language:    "javascript",
		Source:      "1+1",
		Permissions: []Permission{PermExec},
	}))
	assert.NoError(t, ValidateScriptConfig(ScriptConfig{
		Language: "javascript",
		Source:   "1+1",
		Permissions: []Permission{PermReadFS},
	}))
}

func TestGojaSandbox_ExecuteJS_ReturnsObject(t *testing.T) {
	sandbox := NewGojaSandbox()
	ctx := context.Background()

	source := `
		({ name: "test", value: 42, nested: { a: 1 } })
	`

	result, err := sandbox.ExecuteJS(ctx, source, DefaultResourceLimits(), nil)

	require.NoError(t, err)
	assert.Equal(t, "success", result.Status)
	assert.Equal(t, "test", result.Result["name"])
	assert.Equal(t, int64(42), result.Result["value"])
	assert.Equal(t, int64(1), result.Result["nested"].(map[string]interface{})["a"])
}

func TestGojaSandbox_Execute_UnsupportedLanguage(t *testing.T) {
	sandbox := NewGojaSandbox()
	ctx := context.Background()

	config := ScriptConfig{
		Language: "rust",
		Source:   "fn main() {}",
		Limits:   DefaultResourceLimits(),
	}

	result, err := sandbox.Execute(ctx, config, nil)

	assert.Error(t, err)
	assert.Nil(t, result)
	assert.ErrorIs(t, err, ErrPermissionDenied)
}

// P0 回归：进程型语言（python/bash）曾被直接 exec，等于任意登录用户的服务器 RCE；
// 现在必须在 ValidateScriptConfig 与 Execute 两层都被拒绝，绝不触达进程执行。
func TestGojaSandbox_Execute_RejectsProcessLanguages(t *testing.T) {
	sandbox := NewGojaSandbox()
	for _, language := range []string{"python", "py", "bash", "sh"} {
		config := ScriptConfig{Language: language, Source: "print(1)", Limits: DefaultResourceLimits()}
		result, err := sandbox.Execute(context.Background(), config, nil)
		assert.Error(t, err, "language %s must be rejected", language)
		assert.Nil(t, result)
		assert.ErrorIs(t, err, ErrPermissionDenied, "language %s", language)
	}
}

func TestValidateScriptConfig_OnlyJavaScript(t *testing.T) {
	for _, language := range []string{"python", "py", "bash", "sh", "rust", "shell", ""} {
		assert.ErrorIs(t, ValidateScriptConfig(ScriptConfig{Language: language, Source: "1"}), ErrPermissionDenied, "language %q", language)
	}
	assert.NoError(t, ValidateScriptConfig(ScriptConfig{Language: "js", Source: "1"}))
	assert.NoError(t, ValidateScriptConfig(ScriptConfig{Language: "javascript", Source: "1"}))
}

func TestDefaultResourceLimits(t *testing.T) {
	limits := DefaultResourceLimits()
	assert.Equal(t, 128, limits.MaxMemoryMB)
	assert.Equal(t, 50, limits.MaxCPUPercent)
	assert.Equal(t, 30.0, limits.MaxExecutionTimeSecs)
	assert.Equal(t, int64(1024*1024), limits.MaxOutputSize)
}

// 秒制时限钳制：非正数回落默认、上限 60s、下限 0.1s（历史纳秒直绑已废除）。
func TestNormalizeResourceLimits(t *testing.T) {
	assert.Equal(t, 30.0, NormalizeResourceLimits(ResourceLimits{}).MaxExecutionTimeSecs)
	assert.Equal(t, 60.0, NormalizeResourceLimits(ResourceLimits{MaxExecutionTimeSecs: 9e15}).MaxExecutionTimeSecs)
	assert.Equal(t, 0.1, NormalizeResourceLimits(ResourceLimits{MaxExecutionTimeSecs: 0.001}).MaxExecutionTimeSecs)
	assert.Equal(t, 5.0, NormalizeResourceLimits(ResourceLimits{MaxExecutionTimeSecs: 5}).MaxExecutionTimeSecs)
	assert.Equal(t, int64(1024*1024), NormalizeResourceLimits(ResourceLimits{}).MaxOutputSize)
}

func TestEstimateScriptCost(t *testing.T) {
	tests := []struct {
		name     string
		script   ScriptConfig
		expected int
	}{
		{
			name: "javascript base",
			script: ScriptConfig{
				Language: "javascript",
				Limits:   DefaultResourceLimits(),
			},
			expected: 2,
		},
		{
			name: "unsupported language base",
			script: ScriptConfig{
				Language: "python",
				Limits:   DefaultResourceLimits(),
			},
			expected: 1,
		},
		{
			name: "long timeout multiplier",
			script: ScriptConfig{
				Language: "javascript",
				Limits: ResourceLimits{
					MaxExecutionTimeSecs: 120,
				},
			},
			expected: 4,
		},
		{
			name: "high memory multiplier",
			script: ScriptConfig{
				Language: "javascript",
				Limits: ResourceLimits{
					MaxMemoryMB: 512,
				},
			},
			expected: 4,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			cost := estimateScriptCost(tt.script)
			assert.Equal(t, tt.expected, cost)
		})
	}
}

func TestCalculateReward(t *testing.T) {
	tests := []struct {
		name     string
		result   *ExecutionResult
		expected int
	}{
		{
			name: "failed no reward",
			result: &ExecutionResult{Status: "failed"},
			expected: 0,
		},
		{
			name: "success fast low mem",
			result: &ExecutionResult{
				Status:      "success",
				DurationMs:  1000,
				MemoryPeak:  10 * 1024 * 1024,
			},
			expected: 3,
		},
		{
			name: "success slow",
			result: &ExecutionResult{
				Status:      "success",
				DurationMs:  10000,
				MemoryPeak:  100 * 1024 * 1024,
			},
			expected: 1,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			reward := calculateReward(ScriptConfig{}, tt.result)
			assert.Equal(t, tt.expected, reward)
		})
	}
}