package model

import (
	"errors"
	"strconv"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/logger"
	"gorm.io/gorm"
)

type QQBonusRecord struct {
	Id        int    `gorm:"primaryKey;autoIncrement"`
	QQId      string `gorm:"column:qq_id;type:varchar(64);uniqueIndex;not null"`
	UserId    int    `gorm:"uniqueIndex;not null"`
	Quota     int64  `gorm:"not null"`
	CreatedAt int64  `gorm:"type:bigint;index"`
}

func (QQBonusRecord) TableName() string {
	return "qq_bonus_records"
}

var (
	ErrQQBonusClaimed     = errors.New("QQ bonus already claimed by this QQ ID")
	ErrQQBonusUserClaimed = errors.New("QQ bonus already claimed by this user")
	ErrQQBonusUserInvalid = errors.New("QQ bonus user is not enabled")
)

func checkQQBonusClaim(qqID string, userID int) error {
	var count int64
	if err := DB.Model(&QQBonusRecord{}).Where("qq_id = ?", qqID).Count(&count).Error; err != nil {
		return err
	}
	if count > 0 {
		return ErrQQBonusClaimed
	}
	if err := DB.Model(&QQBonusRecord{}).Where("user_id = ?", userID).Count(&count).Error; err != nil {
		return err
	}
	if count > 0 {
		return ErrQQBonusUserClaimed
	}
	return nil
}

func GrantQQBonus(qqID, account string, quota int64) (*User, error) {
	var user User
	err := gorm.ErrRecordNotFound
	if id, parseErr := strconv.ParseUint(account, 10, 63); parseErr == nil {
		err = DB.Select("id", "status").Take(&user, "id = ?", int(id)).Error
	}
	if errors.Is(err, gorm.ErrRecordNotFound) {
		err = DB.Select("id", "status").Take(&user, "username = ?", account).Error
	}
	if err != nil {
		return nil, err
	}
	if user.Status != common.UserStatusEnabled {
		return nil, ErrQQBonusUserInvalid
	}
	if err := checkQQBonusClaim(qqID, user.Id); err != nil {
		return nil, err
	}

	record := QQBonusRecord{QQId: qqID, UserId: user.Id, Quota: quota, CreatedAt: common.GetTimestamp()}
	var log Log
	var insertErr error
	err = DB.Transaction(func(tx *gorm.DB) error {
		insertErr = tx.Create(&record).Error
		if insertErr != nil {
			return insertErr
		}

		if err := lockForUpdate(tx).Select("id", "username", "status").Take(&user, "id = ?", record.UserId).Error; err != nil {
			return err
		}
		if user.Status != common.UserStatusEnabled {
			return ErrQQBonusUserInvalid
		}
		if err := creditTopUpQuota(tx, user.Id, int(quota), nil); err != nil {
			return err
		}

		other := NewLogOther()
		other.SetAdmin("qq_id", qqID)
		message := common.NewMessage("Increased user quota by {{quota}}", map[string]any{
			"quota": logger.FormatQuota(int(quota)) + " (QQ)",
		})
		log = Log{
			UserId:    user.Id,
			Username:  user.Username,
			CreatedAt: record.CreatedAt,
			Type:      LogTypeTopup,
			Content:   other.setContent([]*common.Message{message}),
			Other:     other.JSONString(),
		}
		if LOG_DB == DB {
			ensureLogRequestId(&log)
			return tx.Create(&log).Error
		}
		return nil
	})
	// Recheck both unique keys only after the failed insert has rolled back.
	if insertErr != nil {
		if claimErr := checkQQBonusClaim(qqID, record.UserId); claimErr != nil {
			return nil, claimErr
		}
	}
	if err != nil {
		return nil, err
	}

	syncCreditUserQuotaCache(user.Id, int(quota), common.LogText("QQ bonus"))
	if LOG_DB != DB {
		// The credit is committed even if the separate log database is unavailable.
		if err := createLog(&log); err != nil {
			common.SysError(common.LogText("failed to log QQ bonus record %d for user %d: %s", record.Id, user.Id, err.Error()))
		}
	}
	return &user, nil
}
