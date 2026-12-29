package script

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"strings"
	"time"

	"github.com/dop251/goja"
	"github.com/google/uuid"
)

// forbiddenScriptTokens are denied in user scripts because they escape the
// sandbox (node builtins, network, filesystem, dynamic code generation).
var forbiddenScriptTokens = []string{
	"require(", "import(", "process.", "child_process",
	"module.exports", "fetch(", "XMLHttpRequest",
	"__dirname", "__filename", "eval(",
}

var (
	ErrTimeout       = errors.New("script execution timeout")
	ErrMemoryLimit   = errors.New("memory limit exceeded")
	ErrPermissionDenied = errors.New("permission denied")
	ErrScriptError   = errors.New("script execution error")
)

type Permission string

const (
	PermNetwork  Permission = "network"
	PermReadFS   Permission = "readfs"
	PermWriteFS  Permission = "writefs"
	PermExec     Permission = "exec"
	PermEnv      Permission = "env"
)

type ResourceLimits struct {
	// MaxMemoryMB/MaxCPUPercent 当前无法在进程内 Goja 运行时强制执行（无内存上限钩子），
	// 字段保留用于成本估算（estimateScriptCost）与未来容器沙箱的配置透传。
	MaxMemoryMB   int     `json:"max_memory_mb"`
	MaxCPUPercent int     `json:"max_cpu_percent"`
	// MaxExecutionTimeSecs 以「秒」为单位的执行时限（1–60s，越界钳制）。
	// 历史上直绑 time.Duration（纳秒）：客户端传 30 表示 30ns、传 9e15 可拉到任意长，
	// 2026-12 接口评审后改为秒并加上限。
	MaxExecutionTimeSecs float64 `json:"max_execution_time"`
	MaxOutputSize        int64   `json:"max_output_size"`
}

func DefaultResourceLimits() ResourceLimits {
	return ResourceLimits{
		MaxMemoryMB:          128,
		MaxCPUPercent:        50,
		MaxExecutionTimeSecs: 30,
		MaxOutputSize:        1024 * 1024, // 1MB
	}
}

// NormalizeResourceLimits 把客户端提交的时限钳制到 [0.1s, 60s]；非正数回落默认值。
func NormalizeResourceLimits(limits ResourceLimits) ResourceLimits {
	if limits.MaxExecutionTimeSecs <= 0 {
		limits.MaxExecutionTimeSecs = DefaultResourceLimits().MaxExecutionTimeSecs
	}
	if limits.MaxExecutionTimeSecs > 60 {
		limits.MaxExecutionTimeSecs = 60
	}
	if limits.MaxExecutionTimeSecs < 0.1 {
		limits.MaxExecutionTimeSecs = 0.1
	}
	if limits.MaxOutputSize <= 0 {
		limits.MaxOutputSize = DefaultResourceLimits().MaxOutputSize
	}
	return limits
}

// executionTimeout 把秒制时限换算为 time.Duration。
func executionTimeout(limits ResourceLimits) time.Duration {
	return time.Duration(limits.MaxExecutionTimeSecs * float64(time.Second))
}

type ScriptConfig struct {
	Language      string         `json:"language"`       // javascript, python, bash
	Source        string         `json:"source"`         // script source code
	Args          []string       `json:"args"`           // command line arguments
	Env           map[string]string `json:"env"`         // environment variables
	Permissions   []Permission   `json:"permissions"`    // granted permissions
	Limits        ResourceLimits `json:"limits"`         // resource limits
	WorkingDir    string         `json:"working_dir"`    // working directory
}

type ExecutionResult struct {
	TaskID      string                 `json:"task_id"`
	Status      string                 `json:"status"`       // success, failed, timeout, killed
	ExitCode    int                    `json:"exit_code"`
	Output      string                 `json:"output"`
	Error       string                 `json:"error"`
	DurationMs  int64                  `json:"duration_ms"`
	MemoryPeak  int64                  `json:"memory_peak_bytes"`
	Result      map[string]interface{} `json:"result"`       // parsed JSON result if applicable
	StartedAt   time.Time              `json:"started_at"`
	FinishedAt  time.Time              `json:"finished_at"`
}

type ProgressCallback func(progress ProgressUpdate)

type ProgressUpdate struct {
	TaskID    string                 `json:"task_id"`
	Progress  int                    `json:"progress"`   // 0-100
	Message   string                 `json:"message"`
	Timestamp time.Time              `json:"timestamp"`
	Metadata  map[string]interface{} `json:"metadata"`
}

type Sandbox interface {
	Execute(ctx context.Context, config ScriptConfig, onProgress ProgressCallback) (*ExecutionResult, error)
	ExecuteJS(ctx context.Context, source string, limits ResourceLimits, onProgress ProgressCallback) (*ExecutionResult, error)
	ExecuteProcess(ctx context.Context, command string, args []string, limits ResourceLimits, onProgress ProgressCallback) (*ExecutionResult, error)
}

type GojaSandbox struct {
	_ struct{}
}

func NewGojaSandbox() *GojaSandbox {
	return &GojaSandbox{}
}

func (s *GojaSandbox) Execute(ctx context.Context, config ScriptConfig, onProgress ProgressCallback) (*ExecutionResult, error) {
	if err := ValidateScriptConfig(config); err != nil {
		return nil, err
	}
	// 只有 JavaScript 能到这里（ValidateScriptConfig 已拒绝其余语言）；
	// 进程型语言（python/bash）永不执行——曾等价于向任意登录用户开放 RCE。
	switch config.Language {
	case "javascript", "js":
		return s.ExecuteJS(ctx, config.Source, config.Limits, onProgress)
	default:
		return nil, fmt.Errorf("unsupported language: %s", config.Language)
	}
}

func (s *GojaSandbox) ExecuteJS(ctx context.Context, source string, limits ResourceLimits, onProgress ProgressCallback) (*ExecutionResult, error) {
	if err := ValidateScriptSource(source); err != nil {
		return nil, err
	}
	// 时限统一钳制（秒制，1–60s）：客户端不再能用纳秒值绕过或拉长超时。
	limits = NormalizeResourceLimits(limits)

	taskID := uuid.New().String()
	startedAt := time.Now()

	result := &ExecutionResult{
		TaskID:    taskID,
		Status:    "running",
		StartedAt: startedAt,
	}

	// 每次执行独立 VM，互不阻塞（历史上全局互斥锁曾让一个 30s 脚本卡死全部脚本执行）。
	vm := goja.New()

	ctx, cancel := context.WithTimeout(ctx, executionTimeout(limits))
	defer cancel()

	done := make(chan struct{})
	var execErr error

	go func() {
		defer close(done)
		execErr = s.runJS(vm, source, limits, onProgress, taskID, result)
	}()

	select {
	case <-done:
		result.FinishedAt = time.Now()
		result.DurationMs = result.FinishedAt.Sub(result.StartedAt).Milliseconds()
		if execErr != nil {
			if errors.Is(execErr, ErrTimeout) {
				result.Status = "timeout"
			} else {
				result.Status = "failed"
			}
			result.Error = execErr.Error()
			return result, execErr
		}
		result.Status = "success"
	case <-ctx.Done():
		// Hard deadline: force an interrupt so a busy loop cannot peg a CPU
		// core forever, then wait for the runner goroutine to unwind.
		vm.Interrupt(ErrTimeout)
		<-done
		result.Status = "timeout"
		result.Error = ErrTimeout.Error()
		result.FinishedAt = time.Now()
		result.DurationMs = result.FinishedAt.Sub(result.StartedAt).Milliseconds()
		return result, ErrTimeout
	}

	result.FinishedAt = time.Now()
	result.DurationMs = result.FinishedAt.Sub(result.StartedAt).Milliseconds()
	return result, nil
}

// ValidateScriptSource rejects scripts that attempt to escape the sandbox via
// node builtins, dynamic code generation, or network/filesystem access.
func ValidateScriptSource(source string) error {
	for _, tok := range forbiddenScriptTokens {
		if strings.Contains(source, tok) {
			return fmt.Errorf("%w: forbidden token %q in script", ErrPermissionDenied, tok)
		}
	}
	return nil
}

// ValidateScriptConfig enforces the permission policy. High-risk permissions
// (exec, network, write-fs) are never granted by this sandbox, and JS sources
// are scanned for forbidden tokens.
//
// 安全红线：本沙箱只支持 JavaScript（Goja 进程内执行）。python/bash 等进程型语言
// 曾被路由到 ExecuteProcess 直接 exec，等于向任意登录用户开放服务器 RCE，
// 现一律拒绝（SECURITY 声明的「沙箱内运行」仅对 JS 分支成立）。
func ValidateScriptConfig(config ScriptConfig) error {
	switch config.Language {
	case "javascript", "js":
	case "python", "py", "bash", "sh", "":
		return fmt.Errorf("%w: language %q is not supported; only JavaScript runs in the sandbox", ErrPermissionDenied, config.Language)
	default:
		return fmt.Errorf("%w: language %q is not supported; only JavaScript runs in the sandbox", ErrPermissionDenied, config.Language)
	}
	for _, p := range config.Permissions {
		switch p {
		case PermExec, PermNetwork, PermWriteFS:
			return fmt.Errorf("%w: permission %q is not allowed", ErrPermissionDenied, p)
		}
	}
	return ValidateScriptSource(config.Source)
}

func (s *GojaSandbox) runJS(vm *goja.Runtime, source string, limits ResourceLimits, onProgress ProgressCallback, taskID string, result *ExecutionResult) error {
	// 每次执行独立 VM，无需全局互斥（历史上此锁曾让一个慢脚本阻塞所有脚本执行）。
	// Arm a cooperative interrupt so a runaway loop (e.g. `while(true){}`) is
	// terminated at the next interrupt point instead of spinning a core forever.
	if limits.MaxExecutionTimeSecs > 0 {
		time.AfterFunc(executionTimeout(limits), func() {
			vm.Interrupt(ErrTimeout)
		})
	}

	console := vm.NewObject()
	_ = console.Set("log", func(call goja.FunctionCall) goja.Value {
		msg := ""
		for i, arg := range call.Arguments {
			if i > 0 {
				msg += " "
			}
			msg += arg.String()
		}
		if onProgress != nil {
			onProgress(ProgressUpdate{
				TaskID:    taskID,
				Progress:  -1,
				Message:   "[LOG] " + msg,
				Timestamp: time.Now(),
			})
		}
		return goja.Undefined()
	})
	vm.Set("console", console)

	progressFn := func(p int, msg string, meta map[string]interface{}) {
		if onProgress != nil {
			onProgress(ProgressUpdate{
				TaskID:    taskID,
				Progress:  p,
				Message:   msg,
				Timestamp: time.Now(),
				Metadata:  meta,
			})
		}
	}
	vm.Set("progress", progressFn)

	val, err := vm.RunString(source)
	vm.ClearInterrupt()
	if err != nil {
		if ie, ok := err.(*goja.InterruptedError); ok {
			_ = ie
			return ErrTimeout
		}
		return fmt.Errorf("%w: %v", ErrScriptError, err)
	}

	if onProgress != nil {
		onProgress(ProgressUpdate{
			TaskID:    taskID,
			Progress:  100,
			Message:   "Script completed",
			Timestamp: time.Now(),
		})
	}

	if val != nil {
		exportedVal := val.Export()
		if m, ok := exportedVal.(map[string]interface{}); ok {
			result.Result = m
		}
		output, _ := json.MarshalIndent(exportedVal, "", "  ")
		result.Output = string(output)
	}

	return nil
}

func (s *GojaSandbox) ExecuteProcess(ctx context.Context, command string, args []string, limits ResourceLimits, onProgress ProgressCallback) (*ExecutionResult, error) {
	limits = NormalizeResourceLimits(limits)
	taskID := uuid.New().String()
	startedAt := time.Now()

	result := &ExecutionResult{
		TaskID:    taskID,
		Status:    "running",
		StartedAt: startedAt,
	}

	cmd := exec.CommandContext(ctx, command, args...)
	// 环境白名单：绝不继承 os.Environ()——服务端秘密（JWT_SECRET/DB_PASSWORD/供应商 Key）
	// 曾被全量注入子进程，任何进程型执行都必须显式声明所需环境。
	cmd.Env = []string{"PATH=" + os.Getenv("PATH"), "LANG=" + os.Getenv("LANG"), "PYTHONUNBUFFERED=1"}

	var stdout, stderr []byte
	stdoutPipe, _ := cmd.StdoutPipe()
	stderrPipe, _ := cmd.StderrPipe()

	if err := cmd.Start(); err != nil {
		result.Status = "failed"
		result.Error = err.Error()
		result.FinishedAt = time.Now()
		result.DurationMs = result.FinishedAt.Sub(startedAt).Milliseconds()
		return result, err
	}

	done := make(chan error, 1)
	go func() {
		// 输出上限：防止子进程无限输出打满内存（MaxOutputSize，默认 1MB）。
		stdout, _ = io.ReadAll(io.LimitReader(stdoutPipe, limits.MaxOutputSize+1))
		stderr, _ = io.ReadAll(io.LimitReader(stderrPipe, limits.MaxOutputSize+1))
		if int64(len(stdout)) > limits.MaxOutputSize {
			stdout = stdout[:limits.MaxOutputSize]
		}
		if int64(len(stderr)) > limits.MaxOutputSize {
			stderr = stderr[:limits.MaxOutputSize]
		}
		done <- cmd.Wait()
	}()

	timeoutCh := time.After(executionTimeout(limits))

	select {
	case err := <-done:
		result.FinishedAt = time.Now()
		result.DurationMs = result.FinishedAt.Sub(startedAt).Milliseconds()
		result.Output = string(stdout)
		result.Error = string(stderr)
		if err != nil {
			result.Status = "failed"
			result.ExitCode = cmd.ProcessState.ExitCode()
			return result, fmt.Errorf("%w: %v", ErrScriptError, err)
		}
		result.Status = "success"
		result.ExitCode = 0
	case <-timeoutCh:
		result.Status = "timeout"
		result.Error = ErrTimeout.Error()
		_ = cmd.Process.Kill()
		<-done // wait for cleanup
		return result, ErrTimeout
	}

	if onProgress != nil {
		onProgress(ProgressUpdate{
			TaskID:   taskID,
			Progress: 100,
			Message:  "Process completed",
			Timestamp: time.Now(),
		})
	}

	return result, nil
}

type ScriptTaskManager struct {
	sandbox   Sandbox
	queue     TaskQueue
	wsHub     *WSProgressHub
	pointsSvc PointsService
}

type TaskQueue interface {
	EnqueueScriptTask(payload ScriptTaskPayload) error
}

type ScriptTaskPayload struct {
	TaskID      string            `json:"task_id"`
	UserID      uint64            `json:"user_id"`
	Script      ScriptConfig      `json:"script"`
	CallbackURL string            `json:"callback_url,omitempty"`
}

type PointsService interface {
	DeductPoints(userID uint64, amount int, reason string) error
	AddPoints(userID uint64, amount int, reason string) error
	GetBalance(userID uint64) (int, error)
}

func NewScriptTaskManager(sandbox Sandbox, queue TaskQueue, wsHub *WSProgressHub, pointsSvc PointsService) *ScriptTaskManager {
	return &ScriptTaskManager{
		sandbox:   sandbox,
		queue:     queue,
		wsHub:     wsHub,
		pointsSvc: pointsSvc,
	}
}

func (m *ScriptTaskManager) SubmitScriptTask(ctx context.Context, userID uint64, script ScriptConfig, callbackURL string) (string, error) {
	taskID := uuid.New().String()

	estimatedCost := estimateScriptCost(script)
	if estimatedCost > 0 {
		balance, err := m.pointsSvc.GetBalance(userID)
		if err != nil {
			return "", fmt.Errorf("failed to check points balance: %w", err)
		}
		if balance < estimatedCost {
			return "", fmt.Errorf("insufficient points: need %d, have %d", estimatedCost, balance)
		}
	}

	payload := ScriptTaskPayload{
		TaskID:      taskID,
		UserID:      userID,
		Script:      script,
		CallbackURL: callbackURL,
	}

	if err := m.queue.EnqueueScriptTask(payload); err != nil {
		return "", fmt.Errorf("failed to enqueue task: %w", err)
	}

	if estimatedCost > 0 {
		if err := m.pointsSvc.DeductPoints(userID, estimatedCost, "script_execution"); err != nil {
			return "", fmt.Errorf("failed to deduct points: %w", err)
		}
	}

	return taskID, nil
}

func (m *ScriptTaskManager) ProcessScriptTask(ctx context.Context, payload ScriptTaskPayload) error {
	progressCh := make(chan ProgressUpdate, 10)
	done := make(chan struct{})

	go func() {
		for update := range progressCh {
			m.wsHub.Broadcast(update)
			if payload.CallbackURL != "" {
				go sendCallback(payload.CallbackURL, update)
			}
		}
		close(done)
	}()

	onProgress := func(update ProgressUpdate) {
		select {
		case progressCh <- update:
		default:
		}
	}

	result, err := m.sandbox.Execute(ctx, payload.Script, onProgress)
	close(progressCh)
	<-done

	if err != nil && result != nil {
		result.Status = "failed"
		result.Error = err.Error()
	}

	if result != nil && result.Status == "success" {
		reward := calculateReward(payload.Script, result)
		if reward > 0 {
			_ = m.pointsSvc.AddPoints(payload.UserID, reward, "script_completion_reward")
		}
	}

	return nil
}

func estimateScriptCost(script ScriptConfig) int {
	baseCost := 1
	switch script.Language {
	case "javascript", "js":
		baseCost = 2
	default:
		// 其余语言一律会被拒绝（ValidateScriptConfig），仅保留默认估价。
		baseCost = 1
	}
	if script.Limits.MaxExecutionTimeSecs > 30 {
		baseCost *= 2
	}
	if script.Limits.MaxMemoryMB > 256 {
		baseCost *= 2
	}
	return baseCost
}

func calculateReward(script ScriptConfig, result *ExecutionResult) int {
	if result.Status != "success" {
		return 0
	}
	base := 1
	if result.DurationMs < 5000 {
		base += 1
	}
	if result.MemoryPeak < 50*1024*1024 {
		base += 1
	}
	return base
}

func sendCallback(url string, update ProgressUpdate) {
	_ = url
	_ = update
}