package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"nova-canvas-backend/internal/errs"
	"nova-canvas-backend/internal/workflow"
)

// RunWorkflow executes a submitted workflow graph (nodes + edges + variables)
// through the backend workflow engine and returns per-node results.
func (h *Handler) RunWorkflow(c *gin.Context) {
	var req struct {
		Nodes     []workflow.Node `json:"nodes"`
		Edges     []workflow.Edge `json:"edges"`
		Variables map[string]any  `json:"variables"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		errs.RespondError(c, errs.ErrBadRequest(err.Error()))
		return
	}
	// 图规模上限：节点/边数量无界时拓扑排序与执行引擎开销可被放大（2MB body 兜底不够）。
	if len(req.Nodes) > 200 {
		errs.RespondError(c, errs.ErrBadRequest("nodes are limited to 200 entries"))
		return
	}
	if len(req.Edges) > 400 {
		errs.RespondError(c, errs.ErrBadRequest("edges are limited to 400 entries"))
		return
	}

	g := workflow.Graph{Nodes: req.Nodes, Edges: req.Edges}
	eng := workflow.DefaultRegistry()
	results, err := eng.Run(c.Request.Context(), g, req.Variables)
	if err != nil {
		errs.RespondError(c, errs.ErrBadRequest("workflow execution failed: "+err.Error()))
		return
	}

	c.JSON(http.StatusOK, gin.H{"results": results})
}
