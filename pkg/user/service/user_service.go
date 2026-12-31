package user_service

import (
	"bytes"
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"image"
	_ "image/gif"
	"image/jpeg"
	_ "image/png"
	"io"
	"net/http"
	"strings"
	"time"

	instance_model "github.com/evolution-foundation/evolution-go/pkg/instance/model"
	logger_wrapper "github.com/evolution-foundation/evolution-go/pkg/logger"
	"github.com/evolution-foundation/evolution-go/pkg/utils"
	whatsmeow_service "github.com/evolution-foundation/evolution-go/pkg/whatsmeow/service"
	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/appstate"
	"go.mau.fi/whatsmeow/types"
	"go.mau.fi/whatsmeow/types/events"
	"golang.org/x/image/webp"
)

type UserService interface {
	GetUser(data *CheckUserStruct, instance *instance_model.Instance) (*UserCollection, error)
	CheckUser(data *CheckUserStruct, instance *instance_model.Instance) (*CheckUserCollection, error)
	GetAvatar(data *GetAvatarStruct, instance *instance_model.Instance) (*types.ProfilePictureInfo, error)
	GetContacts(instance *instance_model.Instance) ([]ContactInfo, error)
	GetPrivacy(instance *instance_model.Instance) (types.PrivacySettings, error)
	SetPrivacy(data *PrivacyStruct, instance *instance_model.Instance) (*types.PrivacySettings, error)
	BlockContact(data *BlockStruct, instance *instance_model.Instance) (*types.Blocklist, error)
	UnlockContact(data *BlockStruct, instance *instance_model.Instance) (*types.Blocklist, error)
	GetBlockList(instance *instance_model.Instance) (*types.Blocklist, error)
	SetProfilePicture(data *SetProfilePictureStruct, instance *instance_model.Instance) (bool, error)
	SetProfileName(data *SetProfileNameStruct, instance *instance_model.Instance) (bool, error)
	SetProfileStatus(data *SetProfileStatusStruct, instance *instance_model.Instance) (bool, error)
}

type userService struct {
	clientPointer    map[string]*whatsmeow.Client
	whatsmeowService whatsmeow_service.WhatsmeowService
	loggerWrapper    *logger_wrapper.LoggerManager
}

type ContactInfo struct {
	Jid          string `json:"Jid"`
	Found        bool   `json:"Found"`
	FirstName    string `json:"FirstName"`
	FullName     string `json:"FullName"`
	PushName     string `json:"PushName"`
	BusinessName string `json:"BusinessName"`
}

// UserInfo has no json tags on purpose: the official Evolution Go returns these
// fields capitalized and always present, and integrations read them by those names.
type UserInfo struct {
	VerifiedName *types.VerifiedName
	Status       string
	PictureID    string
	Devices      []types.JID
	LID          *string
}

type UserCollection struct {
	Users map[types.JID]UserInfo
}

type User struct {
	Query        string
	IsInWhatsapp bool
	JID          string
	RemoteJID    string
	LID          *string
	VerifiedName string
}

type CheckUserCollection struct {
	Users []User
}

type CheckUserStruct struct {
	Number    []string `json:"number"`
	FormatJid *bool    `json:"formatJid,omitempty"`
}

type GetAvatarStruct struct {
	Number      string `json:"number"`
	Preview     bool   `json:"preview"`
	IsCommunity bool   `json:"isCommunity,omitempty"`
}

type BlockStruct struct {
	Number string `json:"number"`
}

type SetProfilePictureStruct struct {
	Image string `json:"image"`
}

type SetProfileNameStruct struct {
	Name string `json:"name"`
}

type SetProfileStatusStruct struct {
	Status string `json:"status"`
}

type PrivacyStruct struct {
	GroupAdd     types.PrivacySetting `json:"groupAdd"`
	LastSeen     types.PrivacySetting `json:"lastSeen"`
	Status       types.PrivacySetting `json:"status"`
	Profile      types.PrivacySetting `json:"profile"`
	ReadReceipts types.PrivacySetting `json:"readReceipts"`
	CallAdd      types.PrivacySetting `json:"callAdd"`
	Online       types.PrivacySetting `json:"online"`
}

func (u *userService) ensureClientConnected(instanceId string) (*whatsmeow.Client, error) {
	client := u.whatsmeowService.GetClient(instanceId)
	u.loggerWrapper.GetLogger(instanceId).LogInfo("[%s] Checking client connection status - Client exists: %v", instanceId, client != nil)

	if client == nil {
		u.loggerWrapper.GetLogger(instanceId).LogInfo("[%s] No client found, attempting to start new instance", instanceId)
		err := u.whatsmeowService.StartInstance(instanceId)
		if err != nil {
			u.loggerWrapper.GetLogger(instanceId).LogError("[%s] Failed to start instance: %v", instanceId, err)
			return nil, errors.New("no active session found")
		}

		time.Sleep(2 * time.Second)
		client = u.whatsmeowService.GetClient(instanceId)
		if client == nil || !client.IsConnected() {
			return nil, errors.New("no active session found")
		}
	} else if !client.IsConnected() {
		return nil, errors.New("client disconnected")
	}

	if !client.IsLoggedIn() {
		return nil, errors.New("client is not logged in to WhatsApp")
	}

	return client, nil
}

func (u *userService) GetUser(data *CheckUserStruct, instance *instance_model.Instance) (*UserCollection, error) {
	client, err := u.ensureClientConnected(instance.Id)
	if err != nil {
		return nil, err
	}

	var jids []types.JID
	for _, arg := range data.Number {
		jid, ok := utils.ParseRecipientJID(arg)
		if !ok {
			return nil, errors.New("invalid phone number")
		}
		jids = append(jids, jid)
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	resp, err := client.GetUserInfo(ctx, jids)
	if err != nil {
		return nil, err
	}

	uc := new(UserCollection)
	uc.Users = make(map[types.JID]UserInfo)

	for jid, whatsmeowInfo := range resp {
		var lidStr *string
		if !whatsmeowInfo.LID.IsEmpty() {
			lidString := whatsmeowInfo.LID.ToNonAD().String()
			lidStr = &lidString
		} else if jid.Server == types.DefaultUserServer && client.Store != nil && client.Store.LIDs != nil {
			if lid, lidErr := client.Store.LIDs.GetLIDForPN(ctx, jid); lidErr == nil && !lid.IsEmpty() {
				lidString := lid.ToNonAD().String()
				lidStr = &lidString
			}
		}

		info := UserInfo{
			VerifiedName: whatsmeowInfo.VerifiedName,
			Status:       whatsmeowInfo.Status,
			PictureID:    whatsmeowInfo.PictureID,
			Devices:      whatsmeowInfo.Devices,
			LID:          lidStr,
		}
		uc.Users[jid] = info
	}

	return uc, nil
}

func (u *userService) CheckUser(data *CheckUserStruct, instance *instance_model.Instance) (*CheckUserCollection, error) {
	client, err := u.ensureClientConnected(instance.Id)
	if err != nil {
		return nil, err
	}

	// Default to false (preserve original digits such as BR 9th digit first)
	formatJid := false
	if data.FormatJid != nil {
		formatJid = *data.FormatJid
	}

	uc, shouldRetry, err := u.performCheckUser(client, data.Number, formatJid, instance.Id)
	if err != nil {
		return nil, err
	}
	if !shouldRetry {
		return uc, nil
	}

	// Bidirectional retry: if formatJid=false missed any BR/MX/AR numbers, retry with formatJid=true (and vice-versa when FormatJid wasn't forced)
	altFormat := !formatJid
	u.loggerWrapper.GetLogger(instance.Id).LogInfo("[%s] Some users not found with formatJid=%v, retrying with formatJid=%v", instance.Id, formatJid, altFormat)
	ucRetry, _, retryErr := u.performCheckUser(client, data.Number, altFormat, instance.Id)
	if retryErr != nil {
		return uc, nil
	}

	return u.mergeCheckUserResults(uc, ucRetry), nil
}

// performCheckUser executes the actual user check with specified formatJid,
// properly handling whatsmeow's LID-addressed IsOnWhatsApp response (item.JID=@lid, item.PhoneNumber=@s.whatsapp.net).
func (u *userService) performCheckUser(client *whatsmeow.Client, numbers []string, formatJid bool, instanceId string) (*CheckUserCollection, bool, error) {
	phoneNumbers, err := utils.PrepareNumbersForWhatsAppCheck(numbers, &formatJid)
	if err != nil {
		u.loggerWrapper.GetLogger(instanceId).LogWarn("[%s] Failed to prepare numbers for WhatsApp check: %v", instanceId, err)
		return nil, false, err
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	resp, err := client.IsOnWhatsApp(ctx, phoneNumbers)
	if err != nil {
		u.loggerWrapper.GetLogger(instanceId).LogError("[%s] Failed to check users on WhatsApp: %v", instanceId, err)
		return nil, false, err
	}

	uc := new(CheckUserCollection)
	shouldRetry := false

	for idx, item := range resp {
		origQuery := item.Query
		if idx < len(numbers) && strings.TrimSpace(numbers[idx]) != "" {
			origQuery = numbers[idx]
		}

		var pnJID types.JID
		var lidJID types.JID

		if item.PhoneNumber.Server == types.DefaultUserServer && !item.PhoneNumber.IsEmpty() {
			pnJID = utils.CanonicalJID(item.PhoneNumber)
		}
		if item.JID.Server == types.HiddenUserServer && !item.JID.IsEmpty() {
			lidJID = utils.CanonicalJID(item.JID)
		} else if item.JID.Server == types.DefaultUserServer && !item.JID.IsEmpty() && pnJID.IsEmpty() {
			pnJID = utils.CanonicalJID(item.JID)
		}

		if pnJID.IsEmpty() && !lidJID.IsEmpty() && client.Store != nil && client.Store.LIDs != nil {
			if resolvedPN, lidErr := client.Store.LIDs.GetPNForLID(ctx, lidJID); lidErr == nil && !resolvedPN.IsEmpty() {
				pnJID = utils.CanonicalJID(resolvedPN)
			}
		}
		if lidJID.IsEmpty() && !pnJID.IsEmpty() && client.Store != nil && client.Store.LIDs != nil {
			if resolvedLID, lidErr := client.Store.LIDs.GetLIDForPN(ctx, pnJID); lidErr == nil && !resolvedLID.IsEmpty() {
				lidJID = utils.CanonicalJID(resolvedLID)
			}
		}

		var lidStr *string
		if !lidJID.IsEmpty() {
			s := lidJID.String()
			lidStr = &s
		}

		resolvedJIDStr := ""
		if !pnJID.IsEmpty() {
			resolvedJIDStr = pnJID.String()
		} else if !item.JID.IsEmpty() {
			resolvedJIDStr = utils.CanonicalJID(item.JID).String()
		}

		remoteJID := item.Query
		if item.IsIn && resolvedJIDStr != "" {
			remoteJID = resolvedJIDStr
		} else if !item.IsIn {
			shouldRetry = true
		}

		verifiedName := ""
		if item.VerifiedName != nil && item.VerifiedName.Details != nil {
			verifiedName = item.VerifiedName.Details.GetVerifiedName()
		}

		uc.Users = append(uc.Users, User{
			Query:        origQuery,
			IsInWhatsapp: item.IsIn,
			JID:          resolvedJIDStr,
			RemoteJID:    remoteJID,
			LID:          lidStr,
			VerifiedName: verifiedName,
		})
	}

	return uc, shouldRetry, nil
}

// mergeCheckUserResults merges results from two CheckUser attempts
// Priority: if a user is found in retry (formatJid=false), use that result
func (u *userService) mergeCheckUserResults(original, retry *CheckUserCollection) *CheckUserCollection {
	if retry == nil {
		return original
	}

	// Create a map of retry results by original query for quick lookup
	retryMap := make(map[string]User)
	for _, user := range retry.Users {
		retryMap[user.Query] = user
	}

	// Merge results
	merged := &CheckUserCollection{}
	for _, originalUser := range original.Users {
		if retryUser, exists := retryMap[originalUser.Query]; exists && retryUser.IsInWhatsapp && !originalUser.IsInWhatsapp {
			// Use retry result if it found the user and original didn't
			merged.Users = append(merged.Users, retryUser)
		} else {
			// Use original result
			merged.Users = append(merged.Users, originalUser)
		}
	}

	return merged
}

func (u *userService) GetAvatar(data *GetAvatarStruct, instance *instance_model.Instance) (*types.ProfilePictureInfo, error) {
	client, err := u.ensureClientConnected(instance.Id)
	if err != nil {
		return nil, err
	}

	// 🔒 FIX: Verificar se o cliente está conectado antes de fazer a requisição
	if !client.IsConnected() {
		return nil, errors.New("client is not connected to WhatsApp")
	}

	// 🔒 FIX: Verificar se o cliente está autenticado
	if !client.IsLoggedIn() {
		return nil, errors.New("client is not logged in to WhatsApp")
	}

	jid, ok := utils.ParseRecipientJID(data.Number)
	if !ok {
		return nil, errors.New("invalid phone number")
	}

	u.loggerWrapper.GetLogger(instance.Id).LogInfo("[%s] Requesting avatar for JID: %s, Preview: %v", instance.Id, jid, data.Preview)

	var pic *types.ProfilePictureInfo

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	u.loggerWrapper.GetLogger(instance.Id).LogInfo("[%s] Starting GetProfilePictureInfo request...", instance.Id)
	pic, err = client.GetProfilePictureInfo(ctx, jid, &whatsmeow.GetProfilePictureParams{
		Preview:     data.Preview,
		IsCommunity: data.IsCommunity,
	})
	if err != nil {
		u.loggerWrapper.GetLogger(instance.Id).LogError("[%s] GetProfilePictureInfo failed: %v", instance.Id, err)
		return nil, err
	}

	if pic == nil {
		return nil, errors.New("no profile picture found")
	}

	u.loggerWrapper.GetLogger(instance.Id).LogInfo("[%s] Got avatar %s", instance.Id, pic.URL)

	return pic, nil
}

func (u *userService) GetContacts(instance *instance_model.Instance) ([]ContactInfo, error) {
	client, err := u.ensureClientConnected(instance.Id)
	if err != nil {
		return nil, err
	}

	contacts, err := client.Store.Contacts.GetAllContacts(context.Background())
	if err != nil {
		return nil, err
	}

	var contactsArray []ContactInfo

	for jid, contact := range contacts {
		contactsArray = append(contactsArray, ContactInfo{
			Jid:          jid.String(),
			Found:        contact.Found,
			FirstName:    contact.FirstName,
			FullName:     contact.FullName,
			PushName:     contact.PushName,
			BusinessName: contact.BusinessName,
		})
	}

	return contactsArray, nil

}

func (u *userService) GetPrivacy(instance *instance_model.Instance) (types.PrivacySettings, error) {
	client, err := u.ensureClientConnected(instance.Id)
	if err != nil {
		return types.PrivacySettings{}, err
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	privacyPtr, err := client.TryFetchPrivacySettings(ctx, false)
	if err != nil {
		return types.PrivacySettings{}, err
	}
	if privacyPtr == nil {
		return client.GetPrivacySettings(ctx), nil
	}

	return *privacyPtr, nil
}

func (u *userService) SetPrivacy(data *PrivacyStruct, instance *instance_model.Instance) (*types.PrivacySettings, error) {
	client, err := u.ensureClientConnected(instance.Id)
	if err != nil {
		return nil, err
	}

	ctx, cancel := context.WithTimeout(context.Background(), 45*time.Second)
	defer cancel()

	privacySettings := []struct {
		name  types.PrivacySettingType
		value types.PrivacySetting
	}{
		{types.PrivacySettingTypeGroupAdd, data.GroupAdd},
		{types.PrivacySettingTypeLastSeen, data.LastSeen},
		{types.PrivacySettingTypeStatus, data.Status},
		{types.PrivacySettingTypeProfile, data.Profile},
		{types.PrivacySettingTypeReadReceipts, data.ReadReceipts},
		{types.PrivacySettingTypeCallAdd, data.CallAdd},
		{types.PrivacySettingTypeOnline, data.Online},
	}

	var latest types.PrivacySettings
	for _, setting := range privacySettings {
		if setting.value == "" {
			continue
		}
		updated, err := client.SetPrivacySetting(ctx, setting.name, setting.value)
		if err != nil {
			return nil, err
		}
		latest = updated
	}

	if latest == (types.PrivacySettings{}) {
		latest = client.GetPrivacySettings(ctx)
	}

	return &latest, nil
}

func (u *userService) BlockContact(data *BlockStruct, instance *instance_model.Instance) (*types.Blocklist, error) {
	client, err := u.ensureClientConnected(instance.Id)
	if err != nil {
		return nil, err
	}

	jid, ok := utils.ParseRecipientJID(data.Number)
	if !ok {
		return nil, errors.New("invalid phone number")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	resp, err := client.UpdateBlocklist(ctx, jid, events.BlocklistChangeActionBlock, "")
	if err != nil {
		return nil, err
	}

	return resp, nil
}

func (u *userService) UnlockContact(data *BlockStruct, instance *instance_model.Instance) (*types.Blocklist, error) {
	client, err := u.ensureClientConnected(instance.Id)
	if err != nil {
		return nil, err
	}

	jid, ok := utils.ParseRecipientJID(data.Number)
	if !ok {
		return nil, errors.New("invalid phone number")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	resp, err := client.UpdateBlocklist(ctx, jid, events.BlocklistChangeActionUnblock, "")
	if err != nil {
		return nil, err
	}

	return resp, nil
}

func (u *userService) GetBlockList(instance *instance_model.Instance) (*types.Blocklist, error) {
	client, err := u.ensureClientConnected(instance.Id)
	if err != nil {
		return nil, err
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	resp, err := client.GetBlocklist(ctx, "")
	if err != nil {
		return nil, err
	}

	return resp, nil
}

func decodeAndNormalizeJPEG(raw []byte) ([]byte, error) {
	if len(raw) == 0 {
		return nil, errors.New("empty image payload")
	}
	contentType := http.DetectContentType(raw)
	if contentType == "image/jpeg" {
		return raw, nil
	}
	var img image.Image
	var err error
	if contentType == "image/webp" {
		img, err = webp.Decode(bytes.NewReader(raw))
	} else {
		img, _, err = image.Decode(bytes.NewReader(raw))
	}
	if err != nil {
		return nil, fmt.Errorf("unsupported or corrupted image (%s): %w", contentType, err)
	}
	var out bytes.Buffer
	if err := jpeg.Encode(&out, img, &jpeg.Options{Quality: 90}); err != nil {
		return nil, fmt.Errorf("failed to convert image to JPEG: %w", err)
	}
	return out.Bytes(), nil
}

func (u *userService) SetProfilePicture(data *SetProfilePictureStruct, instance *instance_model.Instance) (bool, error) {
	client, err := u.ensureClientConnected(instance.Id)
	if err != nil {
		return false, err
	}

	if client.Store == nil || client.Store.ID == nil {
		return false, errors.New("client has no active WhatsApp session")
	}

	myJID := client.Store.ID.ToNonAD()
	imgInput := strings.TrimSpace(data.Image)
	if imgInput == "" {
		return false, errors.New("image is required")
	}

	var filedata []byte
	if strings.HasPrefix(imgInput, "http://") || strings.HasPrefix(imgInput, "https://") {
		fetchCtx, fetchCancel := context.WithTimeout(context.Background(), 30*time.Second)
		defer fetchCancel()

		req, err := http.NewRequestWithContext(fetchCtx, http.MethodGet, imgInput, nil)
		if err != nil {
			return false, fmt.Errorf("invalid image URL: %v", err)
		}

		clientHTTP := &http.Client{Timeout: 30 * time.Second}
		resp, err := clientHTTP.Do(req)
		if err != nil {
			return false, fmt.Errorf("failed to fetch image from URL: %v", err)
		}
		defer resp.Body.Close()

		if resp.StatusCode < 200 || resp.StatusCode >= 300 {
			return false, fmt.Errorf("failed to fetch image: HTTP %d", resp.StatusCode)
		}

		filedata, err = io.ReadAll(io.LimitReader(resp.Body, 15*1024*1024))
		if err != nil {
			return false, fmt.Errorf("failed to read image data: %v", err)
		}
	} else {
		rawB64 := imgInput
		if idx := strings.Index(rawB64, ";base64,"); idx != -1 {
			rawB64 = rawB64[idx+len(";base64,"):]
		}
		filedata, err = base64.StdEncoding.DecodeString(rawB64)
		if err != nil {
			return false, fmt.Errorf("invalid image URL or base64 payload: %v", err)
		}
	}

	jpegBytes, err := decodeAndNormalizeJPEG(filedata)
	if err != nil {
		return false, err
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	_, err = client.SetGroupPhoto(ctx, myJID, jpegBytes)
	if err != nil {
		return false, err
	}

	return true, nil
}

func (u *userService) SetProfileName(data *SetProfileNameStruct, instance *instance_model.Instance) (bool, error) {
	client, err := u.ensureClientConnected(instance.Id)
	if err != nil {
		return false, err
	}

	if data.Name == "" {
		return false, errors.New("name is required")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	err = client.SendAppState(ctx, appstate.BuildSettingPushName(data.Name))
	if err != nil {
		return false, err
	}

	if client.Store != nil {
		client.Store.PushName = data.Name
		_ = client.Store.Save(ctx)
	}

	return true, nil
}

func (u *userService) SetProfileStatus(data *SetProfileStatusStruct, instance *instance_model.Instance) (bool, error) {
	client, err := u.ensureClientConnected(instance.Id)
	if err != nil {
		return false, err
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	err = client.SetStatusMessage(ctx, types.SetStatusInput{
		Text: &data.Status,
	})
	if err != nil {
		return false, err
	}

	return true, nil
}

func NewUserService(
	clientPointer map[string]*whatsmeow.Client,
	whatsmeowService whatsmeow_service.WhatsmeowService,
	loggerWrapper *logger_wrapper.LoggerManager,
) UserService {
	return &userService{
		clientPointer:    clientPointer,
		whatsmeowService: whatsmeowService,
		loggerWrapper:    loggerWrapper,
	}
}
