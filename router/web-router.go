package router

import (
	"embed"
	"html"
	"net/http"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/controller"
	"github.com/QuantumNous/new-api/middleware"
	"github.com/gin-contrib/gzip"
	"github.com/gin-gonic/gin"
)

// WebAssets holds the embedded dashboard frontend assets.
type WebAssets struct {
	BuildFS   embed.FS
	IndexPage []byte
}

// The landing page is part of the built index. Older SPA builds have no marked
// sections and are served unchanged.
func replaceHomeSection(page, section, replacement string) string {
	before, rest, found := strings.Cut(page, "<!--home-"+section+"-->")
	if !found {
		return page
	}
	_, after, found := strings.Cut(rest, "<!--/home-"+section+"-->")
	if !found {
		return page
	}
	return before + replacement + after
}

func frontendPageHandler(index []byte) gin.HandlerFunc {
	// Build the variants once after analytics injection; consult live settings
	// only when selecting the response for a homepage request.
	name := html.EscapeString(common.SystemName)
	title := `<title>` + name + `</title><meta name="title" content="` + name + `">`
	plain := replaceHomeSection(string(index), "head", title)
	spa := []byte(replaceHomeSection(plain, "body", ""))
	withoutPricing := []byte(replaceHomeSection(string(index), "pricing", ""))

	return func(c *gin.Context) {
		uri := c.Request.RequestURI
		if strings.HasPrefix(uri, "/v1") || strings.HasPrefix(uri, "/api") || strings.HasPrefix(uri, "/assets") {
			controller.RelayNotFound(c)
			return
		}
		c.Header("Cache-Control", "no-cache")
		page := spa
		if c.Request.URL.Path == "/" {
			common.OptionMapRWMutex.RLock()
			custom := common.OptionMap["HomePageContent"] != ""
			common.OptionMapRWMutex.RUnlock()
			switch {
			case custom:
				// React owns administrator-configured content.
			case middleware.HeaderNavModulePublic("pricing"):
				page = index
			default:
				page = withoutPricing
			}
		}
		c.Data(http.StatusOK, "text/html; charset=utf-8", page)
	}
}

func SetWebRouter(router *gin.Engine, assets WebAssets, pluginDispatcher gin.HandlerFunc) {
	frontendFS := common.EmbedFolder(assets.BuildFS, "web/dist")
	compress := gzip.Gzip(gzip.DefaultCompression)

	router.NoRoute(
		pluginDispatcher,
		middleware.RouteTag("web"),
		func(c *gin.Context) {
			// ServeFrontendFiles sends build files already compressed.
			if !frontendFS.Exists("/", c.Request.URL.Path) {
				compress(c)
			}
		},
		middleware.AccessTokenAudit(),
		middleware.GlobalWebRateLimit(frontendFS),
		middleware.Cache(),
		middleware.ServeFrontendFiles(frontendFS),
		frontendPageHandler(assets.IndexPage),
	)
}
