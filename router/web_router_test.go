package router

import (
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestFrontendLandingPage(t *testing.T) {
	template, err := os.ReadFile("../web/index.html")
	require.NoError(t, err)
	previous := common.OptionMap
	t.Cleanup(func() { common.OptionMap = previous })
	common.OptionMap = make(map[string]string)
	engine := gin.New()
	engine.NoRoute(frontendPageHandler(template))

	for _, tc := range []struct {
		path, custom, nav string
		home, pricing     bool
	}{
		{"/", "", "", true, true},
		{"/?aff=example", "", `{"pricing":{"enabled":true,"requireAuth":false}}`, true, true},
		{"/pricing", "", "", false, false},
		{"/sign-in", "", "", false, false},
		{"/dashboard", "", "", false, false},
		{"/", "<h1>Custom</h1>", "", false, false},
		{"/", "# Custom", "", false, false},
		{"/", "https://example.org/", "", false, false},
		{"/", "", `{"pricing":false}`, true, false},
		{"/", "", `{"pricing":{"requireAuth":true}}`, true, false},
	} {
		t.Run(tc.path, func(t *testing.T) {
			common.OptionMap["HomePageContent"] = tc.custom
			common.OptionMap["HeaderNavModules"] = tc.nav
			w := httptest.NewRecorder()
			engine.ServeHTTP(w, httptest.NewRequest(http.MethodGet, tc.path, nil))
			require.Equal(t, http.StatusOK, w.Code)
			assert.Equal(t, "no-cache", w.Header().Get("Cache-Control"))
			body := w.Body.String()
			assert.Contains(t, body, `id="root"`)
			assert.Contains(t, body, `name="baidu-site-verification"`)
			for _, text := range []string{"<h1", "多家模型，一处接入", `rel="canonical"`, `application/ld+json`, `property="og:title"`} {
				assert.Equal(t, tc.home, strings.Contains(body, text), text)
			}
			assert.Equal(t, tc.pricing, strings.Contains(body, `href="/pricing"`))
			if tc.custom != "" {
				assert.NotContains(t, body, tc.custom)
			}
		})
	}
}

func TestFrontendWithoutLandingContent(t *testing.T) {
	const shell = `<html><body><div id="root"></div><script src="/app.js"></script></body></html>`
	engine := gin.New()
	engine.NoRoute(frontendPageHandler([]byte(shell)))
	for _, path := range []string{"/", "/dashboard"} {
		w := httptest.NewRecorder()
		engine.ServeHTTP(w, httptest.NewRequest(http.MethodGet, path, nil))
		require.Equal(t, http.StatusOK, w.Code)
		assert.Equal(t, shell, w.Body.String())
	}
}
