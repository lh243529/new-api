package controller

import (
	"crypto/subtle"
	"errors"
	"io"
	"net/http"
	"os"
	"strings"
	"unicode/utf8"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/logger"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

func qqBonusError(c *gin.Context, code int, message string) {
	status := http.StatusOK
	if code < 1000 {
		status = code
	}
	c.JSON(status, gin.H{"success": false, "code": code, "message": message})
}

func GrantQQBonus(c *gin.Context) {
	secret := os.Getenv("QQ_BOT_SECRET")
	values := c.Request.Header.Values("X-Bot-Secret")
	c.Request.Header.Del("X-Bot-Secret")
	if secret == "" || len(values) != 1 || subtle.ConstantTimeCompare([]byte(values[0]), []byte(secret)) != 1 {
		qqBonusError(c, http.StatusForbidden, "鉴权失败")
		return
	}

	var req struct {
		QQID    string `json:"qq_id"`
		Account string `json:"account"`
		Quota   int64  `json:"quota"`
	}
	if limit := common.GetAnonymousRequestBodyLimitBytes(); limit > 0 {
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, limit)
	}
	body, err := io.ReadAll(c.Request.Body)
	if err != nil || common.Unmarshal(body, &req) != nil {
		qqBonusError(c, http.StatusBadRequest, "参数错误")
		return
	}
	req.QQID = strings.TrimSpace(req.QQID)
	req.Account = strings.TrimSpace(req.Account)
	if req.QQID == "" || utf8.RuneCountInString(req.QQID) > 64 || req.Account == "" || req.Quota <= 0 || req.Quota > common.MaxWalletQuota {
		qqBonusError(c, http.StatusBadRequest, "参数错误")
		return
	}

	user, err := model.GrantQQBonus(req.QQID, req.Account, req.Quota)
	if err != nil {
		switch {
		case errors.Is(err, gorm.ErrRecordNotFound):
			qqBonusError(c, 1001, "站内账号不存在")
		case errors.Is(err, model.ErrQQBonusClaimed):
			qqBonusError(c, 1002, "该 QQ 已领取过赠金")
		case errors.Is(err, model.ErrQQBonusUserClaimed):
			qqBonusError(c, 1003, "该站内账号已领取过赠金")
		case errors.Is(err, model.ErrQQBonusUserInvalid):
			qqBonusError(c, 1004, "账号状态异常")
		case errors.Is(err, model.ErrTopUpQuotaLimitExceeded), errors.Is(err, model.ErrInvalidTopUpQuota):
			qqBonusError(c, http.StatusBadRequest, "参数错误")
		default:
			logger.LogError(c, common.LogText("failed to grant QQ bonus: %s", err.Error()))
			qqBonusError(c, http.StatusInternalServerError, "服务器内部错误")
		}
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"code":    0,
		"message": "领取成功",
		"data":    gin.H{"user_id": user.Id, "username": user.Username, "quota": req.Quota},
	})
}
