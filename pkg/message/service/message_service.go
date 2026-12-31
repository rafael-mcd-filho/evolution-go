package message_service

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	instance_model "github.com/evolution-foundation/evolution-go/pkg/instance/model"
	logger_wrapper "github.com/evolution-foundation/evolution-go/pkg/logger"
	message_model "github.com/evolution-foundation/evolution-go/pkg/message/model"
	message_repository "github.com/evolution-foundation/evolution-go/pkg/message/repository"
	"github.com/evolution-foundation/evolution-go/pkg/utils"
	whatsmeow_service "github.com/evolution-foundation/evolution-go/pkg/whatsmeow/service"
	"github.com/vincent-petithory/dataurl"
	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/proto/waCommon"
	"go.mau.fi/whatsmeow/proto/waE2E"
	"go.mau.fi/whatsmeow/types"
	"google.golang.org/protobuf/proto"
)

type MessageService interface {
	React(data *ReactStruct, instance *instance_model.Instance) (*MessageSendStruct, error)
	ChatPresence(data *ChatPresenceStruct, instance *instance_model.Instance) (string, error)
	MarkRead(data *MarkReadStruct, instance *instance_model.Instance) (string, error)
	MarkPlayed(data *MarkPlayedStruct, instance *instance_model.Instance) (string, error)
	DownloadMedia(data *DownloadMediaStruct, instance *instance_model.Instance, request *http.Request) (*dataurl.DataURL, string, error)
	GetMessageStatus(data *MessageStatusStruct, instance *instance_model.Instance) (*message_model.Message, string, error)
	DeleteMessageEveryone(data *MessageStruct, instance *instance_model.Instance) (string, string, error)
	EditMessage(data *EditMessageStruct, instance *instance_model.Instance) (string, string, error)
}

type messageService struct {
	clientPointer     map[string]*whatsmeow.Client
	messageRepository message_repository.MessageRepository
	whatsmeowService  whatsmeow_service.WhatsmeowService
	loggerWrapper     *logger_wrapper.LoggerManager
}

type ReactStruct struct {
	Number      string `json:"number"`
	Reaction    string `json:"reaction"`
	Id          string `json:"id"`
	FromMe      bool   `json:"fromMe"`
	Participant string `json:"participant,omitempty"`
}

type ChatPresenceStruct struct {
	Number  string `json:"number"`
	State   string `json:"state"`
	IsAudio bool   `json:"isAudio"`
	// Delay, in milliseconds, keeps the "composing"/"recording" indicator alive
	// for the given duration (re-sending it periodically) and then sends "paused".
	// Only applies when State is "composing". 0 = single fire (legacy behaviour).
	Delay int `json:"delay"`
}

type MarkReadStruct struct {
	Id          []string `json:"id"`
	Number      string   `json:"number"`
	Sender      string   `json:"sender,omitempty"`
	Participant string   `json:"participant,omitempty"`
}

type MarkPlayedStruct struct {
	Id          []string `json:"id"`
	Number      string   `json:"number"`
	Sender      string   `json:"sender,omitempty"`
	Participant string   `json:"participant,omitempty"`
}

type DownloadMediaStruct struct {
	Message *waE2E.Message `json:"message"`
}

type MessageStatusStruct struct {
	Id string `json:"id"`
}

type MessageStruct struct {
	Chat        string `json:"chat"`
	Number      string `json:"number,omitempty"`
	MessageID   string `json:"messageId"`
	Sender      string `json:"sender,omitempty"`
	Participant string `json:"participant,omitempty"`
}

type EditMessageStruct struct {
	Chat      string `json:"chat"`
	Number    string `json:"number,omitempty"`
	Message   string `json:"message"`
	MessageID string `json:"messageId"`
}

type MessageSendStruct struct {
	Info               types.MessageInfo
	Message            *waE2E.Message
	MessageContextInfo *waE2E.ContextInfo
}

func (m *messageService) ensureClientConnected(instanceId string) (*whatsmeow.Client, error) {
	client := m.whatsmeowService.GetClient(instanceId)
	m.loggerWrapper.GetLogger(instanceId).LogInfo("[%s] Checking client connection status - Client exists: %v", instanceId, client != nil)

	if client == nil {
		m.loggerWrapper.GetLogger(instanceId).LogInfo("[%s] No client found, attempting to start new instance", instanceId)
		err := m.whatsmeowService.StartInstance(instanceId)
		if err != nil {
			m.loggerWrapper.GetLogger(instanceId).LogError("[%s] Failed to start instance: %v", instanceId, err)
			return nil, errors.New("no active session found")
		}

		time.Sleep(2 * time.Second)
		client = m.whatsmeowService.GetClient(instanceId)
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

func (m *messageService) React(data *ReactStruct, instance *instance_model.Instance) (*MessageSendStruct, error) {
	client, err := m.ensureClientConnected(instance.Id)
	if err != nil {
		return nil, err
	}

	recipient, ok := utils.ParseRecipientJID(data.Number)
	if !ok {
		m.loggerWrapper.GetLogger(instance.Id).LogError("[%s] Error validating message fields", instance.Id)
		return nil, errors.New("invalid phone number")
	}

	if data.Id == "" {
		m.loggerWrapper.GetLogger(instance.Id).LogError("[%s] Missing Id in Payload", instance.Id)
		return nil, errors.New("missing id in payload")
	}
	msgId := data.Id

	fromMe := data.FromMe
	reaction := data.Reaction
	if reaction == "remove" {
		reaction = ""
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	ownJID := client.Store.GetJID()

	// Newsletter channels require NewsletterSendReaction instead of regular E2E SendMessage.
	if recipient.Server == types.NewsletterServer {
		srvID, parseErr := strconv.Atoi(msgId)
		if parseErr != nil {
			return nil, fmt.Errorf("newsletter reaction requires numeric server message id: %w", parseErr)
		}
		reactMsgID := client.GenerateMessageID()
		if err := client.NewsletterSendReaction(ctx, recipient, types.MessageServerID(srvID), reaction, reactMsgID); err != nil {
			return nil, err
		}
		return &MessageSendStruct{
			Info: types.MessageInfo{
				MessageSource: types.MessageSource{
					Chat:     recipient,
					Sender:   ownJID,
					IsFromMe: true,
					IsGroup:  false,
				},
				ID:        reactMsgID,
				Timestamp: time.Now(),
				ServerID:  types.MessageServerID(srvID),
				Type:      "ReactionMessage",
			},
			Message: &waE2E.Message{
				ReactionMessage: &waE2E.ReactionMessage{
					Text:              proto.String(reaction),
					SenderTimestampMS: proto.Int64(time.Now().UnixMilli()),
				},
			},
		}, nil
	}

	var msg *waE2E.Message
	if fromMe {
		msg = client.BuildReaction(recipient, types.EmptyJID, msgId, reaction)
	} else {
		senderJID := types.EmptyJID
		if data.Participant != "" {
			if pJID, pOk := utils.ParseRecipientJID(data.Participant); pOk {
				senderJID = pJID
			}
		} else if recipient.Server != types.GroupServer {
			senderJID = recipient
		}
		if !senderJID.IsEmpty() {
			msg = client.BuildReaction(recipient, senderJID, msgId, reaction)
		} else {
			msg = &waE2E.Message{
				ReactionMessage: &waE2E.ReactionMessage{
					Key: &waCommon.MessageKey{
						RemoteJID: proto.String(recipient.String()),
						FromMe:    proto.Bool(false),
						ID:        proto.String(msgId),
					},
					Text:              proto.String(reaction),
					SenderTimestampMS: proto.Int64(time.Now().UnixMilli()),
				},
			}
		}
	}

	response, err := client.SendMessage(ctx, recipient, msg)
	if err != nil {
		return nil, err
	}

	isGroup := recipient.Server == types.GroupServer
	messageInfo := types.MessageInfo{
		MessageSource: types.MessageSource{
			Chat:     recipient,
			Sender:   ownJID,
			IsFromMe: true,
			IsGroup:  isGroup,
		},
		ID:        response.ID,
		Timestamp: time.Now(),
		ServerID:  response.ServerID,
		Type:      "ReactionMessage",
	}

	return &MessageSendStruct{
		Info:    messageInfo,
		Message: msg,
	}, nil
}

func (m *messageService) ChatPresence(data *ChatPresenceStruct, instance *instance_model.Instance) (string, error) {
	client, err := m.ensureClientConnected(instance.Id)
	if err != nil {
		return "", err
	}

	recipient, ok := utils.ParseRecipientJID(data.Number)
	if !ok {
		m.loggerWrapper.GetLogger(instance.Id).LogError("[%s] Error validating message fields", instance.Id)
		return "", errors.New("invalid phone number")
	}

	if recipient.Server == types.NewsletterServer || recipient.Server == types.BroadcastServer {
		return time.Now().UTC().Format(time.RFC3339), nil
	}

	stateStr := strings.ToLower(strings.TrimSpace(data.State))
	mediaType := types.ChatPresenceMediaText
	if data.IsAudio {
		mediaType = types.ChatPresenceMediaAudio
	}

	var state types.ChatPresence
	switch stateStr {
	case "recording":
		state = types.ChatPresenceComposing
		mediaType = types.ChatPresenceMediaAudio
	case "composing", "typing":
		state = types.ChatPresenceComposing
	case "paused", "available", "stop":
		state = types.ChatPresencePaused
	default:
		state = types.ChatPresence(stateStr)
	}

	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()

	if presErr := client.SendPresence(ctx, types.PresenceAvailable); presErr != nil {
		m.loggerWrapper.GetLogger(instance.Id).LogWarn("[%s] SendPresence(available) before chatstate failed (non-fatal): %v", instance.Id, presErr)
	}

	err = client.SendChatPresence(ctx, recipient, state, mediaType)
	if err != nil {
		return "", err
	}

	if data.Delay > 0 && state == types.ChatPresenceComposing {
		const keepAliveInterval = 5 * time.Second
		const maxDelay = 60 * time.Second

		remaining := time.Duration(data.Delay) * time.Millisecond
		if remaining > maxDelay {
			remaining = maxDelay
		}

		for remaining > 0 {
			sleep := keepAliveInterval
			if remaining < sleep {
				sleep = remaining
			}
			time.Sleep(sleep)
			remaining -= sleep

			liveClient := m.whatsmeowService.GetClient(instance.Id)
			if liveClient == nil || !liveClient.IsConnected() {
				break
			}

			if remaining > 0 {
				pCtx, pCancel := context.WithTimeout(context.Background(), 10*time.Second)
				if refreshErr := liveClient.SendChatPresence(pCtx, recipient, state, mediaType); refreshErr != nil {
					m.loggerWrapper.GetLogger(instance.Id).LogWarn("[%s] Refresh chatstate failed (non-fatal): %v", instance.Id, refreshErr)
				}
				pCancel()
			}
		}

		if liveClient := m.whatsmeowService.GetClient(instance.Id); liveClient != nil && liveClient.IsConnected() {
			pCtx, pCancel := context.WithTimeout(context.Background(), 10*time.Second)
			if pausedErr := liveClient.SendChatPresence(pCtx, recipient, types.ChatPresencePaused, mediaType); pausedErr != nil {
				m.loggerWrapper.GetLogger(instance.Id).LogWarn("[%s] SendChatPresence(paused) failed (non-fatal): %v", instance.Id, pausedErr)
			}
			pCancel()
		}
	}

	m.loggerWrapper.GetLogger(instance.Id).LogInfo("Presence (%s) sent to %s", data.State, data.Number)

	return time.Now().UTC().Format(time.RFC3339), nil
}

func resolveReceiptSender(chatJID types.JID, senderRaw, participantRaw string) types.JID {
	raw := strings.TrimSpace(senderRaw)
	if raw == "" {
		raw = strings.TrimSpace(participantRaw)
	}
	if raw != "" {
		if parsed, ok := utils.ParseRecipientJID(raw); ok {
			return parsed
		}
	}
	if chatJID.Server == types.GroupServer {
		return types.EmptyJID
	}
	return chatJID
}

func (m *messageService) MarkRead(data *MarkReadStruct, instance *instance_model.Instance) (string, error) {
	client, err := m.ensureClientConnected(instance.Id)
	if err != nil {
		return "", err
	}

	jid, ok := utils.ParseRecipientJID(data.Number)
	if !ok {
		m.loggerWrapper.GetLogger(instance.Id).LogError("[%s] Error validating message fields", instance.Id)
		return "", errors.New("invalid phone number")
	}

	senderJID := resolveReceiptSender(jid, data.Sender, data.Participant)

	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()

	err = client.MarkRead(ctx, data.Id, time.Now(), jid, senderJID)
	if err != nil {
		m.loggerWrapper.GetLogger(instance.Id).LogError("[%s] error marking message as read: %v", instance.Id, err)
		return "", errors.New("error marking message as read")
	}

	return time.Now().UTC().Format(time.RFC3339), nil
}

func (m *messageService) MarkPlayed(data *MarkPlayedStruct, instance *instance_model.Instance) (string, error) {
	client, err := m.ensureClientConnected(instance.Id)
	if err != nil {
		return "", err
	}

	jid, ok := utils.ParseRecipientJID(data.Number)
	if !ok {
		m.loggerWrapper.GetLogger(instance.Id).LogError("[%s] Error validating message fields", instance.Id)
		return "", errors.New("invalid phone number")
	}

	senderJID := resolveReceiptSender(jid, data.Sender, data.Participant)

	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()

	err = client.MarkRead(ctx, data.Id, time.Now(), jid, senderJID, types.ReceiptTypePlayed)
	if err != nil {
		m.loggerWrapper.GetLogger(instance.Id).LogError("[%s] error marking message as played: %v", instance.Id, err)
		return "", errors.New("error marking message as played")
	}

	return time.Now().UTC().Format(time.RFC3339), nil
}

func (m *messageService) DownloadMedia(data *DownloadMediaStruct, instance *instance_model.Instance, request *http.Request) (*dataurl.DataURL, string, error) {
	client, err := m.ensureClientConnected(instance.Id)
	if err != nil {
		return nil, "", err
	}

	if data == nil || data.Message == nil {
		return nil, "", errors.New("message payload is required")
	}

	msg := utils.UnwrapMessage(data.Message)

	mimetype := ""
	var mediaData []byte

	img := msg.GetImageMessage()
	audio := msg.GetAudioMessage()
	document := msg.GetDocumentMessage()
	video := msg.GetVideoMessage()
	if video == nil {
		video = msg.GetPtvMessage()
	}
	sticker := msg.GetStickerMessage()

	if img == nil && audio == nil && document == nil && video == nil && sticker == nil {
		return nil, "", errors.New("invalid media type")
	}

	baseCtx := context.Background()
	if request != nil && request.Context() != nil {
		baseCtx = request.Context()
	}
	dlCtx, cancel := context.WithTimeout(baseCtx, 2*time.Minute)
	defer cancel()

	if img != nil {
		mediaData, err = client.Download(dlCtx, img)
		if err != nil {
			m.loggerWrapper.GetLogger(instance.Id).LogError("[%s] Failed to download image: %v", instance.Id, err)
			return nil, "", fmt.Errorf("failed to download image: %w", err)
		}
		mimetype = img.GetMimetype()
	} else if audio != nil {
		mediaData, err = client.Download(dlCtx, audio)
		if err != nil {
			m.loggerWrapper.GetLogger(instance.Id).LogError("[%s] Failed to download audio: %v", instance.Id, err)
			return nil, "", fmt.Errorf("failed to download audio: %w", err)
		}
		mimetype = audio.GetMimetype()
	} else if document != nil {
		mediaData, err = client.Download(dlCtx, document)
		if err != nil {
			m.loggerWrapper.GetLogger(instance.Id).LogError("[%s] Failed to download document: %v", instance.Id, err)
			return nil, "", fmt.Errorf("failed to download document: %w", err)
		}
		mimetype = document.GetMimetype()
	} else if video != nil {
		mediaData, err = client.Download(dlCtx, video)
		if err != nil {
			m.loggerWrapper.GetLogger(instance.Id).LogError("[%s] Failed to download video: %v", instance.Id, err)
			return nil, "", fmt.Errorf("failed to download video: %w", err)
		}
		mimetype = video.GetMimetype()
	} else if sticker != nil {
		mediaData, err = client.Download(dlCtx, sticker)
		if err != nil {
			m.loggerWrapper.GetLogger(instance.Id).LogError("[%s] Failed to download sticker: %v", instance.Id, err)
			return nil, "", fmt.Errorf("failed to download sticker: %w", err)
		}
		mimetype = sticker.GetMimetype()
	}

	dataURL := dataurl.New(mediaData, mimetype)

	return dataURL, time.Now().UTC().Format(time.RFC3339), nil
}

func (m *messageService) GetMessageStatus(data *MessageStatusStruct, instance *instance_model.Instance) (*message_model.Message, string, error) {
	result, err := m.messageRepository.GetMessageByID(data.Id)
	if err != nil {
		return nil, "", err
	}

	return result, time.Now().UTC().Format(time.RFC3339), nil
}

func (m *messageService) DeleteMessageEveryone(data *MessageStruct, instance *instance_model.Instance) (string, string, error) {
	client, err := m.ensureClientConnected(instance.Id)
	if err != nil {
		return "", "", err
	}

	chatInput := data.Chat
	if chatInput == "" {
		chatInput = data.Number
	}
	recipient, ok := utils.ParseRecipientJID(chatInput)
	if !ok {
		m.loggerWrapper.GetLogger(instance.Id).LogError("[%s] Error validating message fields", instance.Id)
		return "", "", errors.New("invalid phone number")
	}

	// BuildRevoke: empty sender means revoking our own message; non-empty sender
	// (when different from own JID/LID) performs an admin revoke in a group.
	sender := types.EmptyJID
	rawSender := strings.TrimSpace(data.Sender)
	if rawSender == "" {
		rawSender = strings.TrimSpace(data.Participant)
	}
	if rawSender != "" {
		if parsedSender, sOk := utils.ParseRecipientJID(rawSender); sOk {
			sender = parsedSender
		}
	}

	m.loggerWrapper.GetLogger(instance.Id).LogInfo("Revoking message %s from %s (sender=%s)", data.MessageID, recipient, sender)

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	resp, err := client.SendMessage(
		ctx,
		recipient,
		client.BuildRevoke(recipient, sender, data.MessageID))
	if err != nil {
		m.loggerWrapper.GetLogger(instance.Id).LogError("[%s] error revoking message: %v", instance.Id, err)
		return "", "", err
	}

	timestamp := resp.Timestamp.UTC().Format(time.RFC3339)
	if resp.Timestamp.IsZero() {
		timestamp = time.Now().UTC().Format(time.RFC3339)
	}

	return resp.ID, timestamp, nil
}

func (m *messageService) EditMessage(data *EditMessageStruct, instance *instance_model.Instance) (string, string, error) {
	client, err := m.ensureClientConnected(instance.Id)
	if err != nil {
		return "", "", err
	}

	chatInput := data.Chat
	if chatInput == "" {
		chatInput = data.Number
	}
	recipient, ok := utils.ParseRecipientJID(chatInput)
	if !ok {
		m.loggerWrapper.GetLogger(instance.Id).LogError("[%s] Error validating message fields", instance.Id)
		return "", "", errors.New("invalid phone number")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	resp, err := client.SendMessage(
		ctx,
		recipient,
		client.BuildEdit(
			recipient,
			data.MessageID,
			&waE2E.Message{
				ExtendedTextMessage: &waE2E.ExtendedTextMessage{
					Text: &data.Message,
				},
			}))
	if err != nil {
		m.loggerWrapper.GetLogger(instance.Id).LogError("[%s] error editing message: %v", instance.Id, err)
		return "", "", err
	}

	timestamp := resp.Timestamp.UTC().Format(time.RFC3339)
	if resp.Timestamp.IsZero() {
		timestamp = time.Now().UTC().Format(time.RFC3339)
	}

	return resp.ID, timestamp, nil
}

func NewMessageService(
	clientPointer map[string]*whatsmeow.Client,
	messageRepository message_repository.MessageRepository,
	whatsmeowService whatsmeow_service.WhatsmeowService,
	loggerWrapper *logger_wrapper.LoggerManager,
) MessageService {
	return &messageService{
		clientPointer:     clientPointer,
		messageRepository: messageRepository,
		whatsmeowService:  whatsmeowService,
		loggerWrapper:     loggerWrapper,
	}
}
