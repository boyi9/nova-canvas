package middleware

import (
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

// LimitBody 给 JSON 路由统一加上请求体大小上限（默认与画布文档一致的 2MB），
// 防止 /agent/chat、/workflows/run 等无界请求体打满内存。
// multipart 上传（/media/）自带 20MB 校验，路径前缀豁免。
func LimitBody(maxBytes int64) gin.HandlerFunc {
	return func(c *gin.Context) {
		if strings.HasPrefix(c.Request.URL.Path, "/api/v1/media/") {
			c.Next()
			return
		}
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxBytes)
		c.Next()
	}
}
