package newsletter_service

import (
	"context"
	"errors"
	"strings"
	"time"

	instance_model "github.com/evolution-foundation/evolution-go/pkg/instance/model"
	logger_wrapper "github.com/evolution-foundation/evolution-go/pkg/logger"
	"github.com/evolution-foundation/evolution-go/pkg/utils"
	whatsmeow_service "github.com/evolution-foundation/evolution-go/pkg/whatsmeow/service"
	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/types"
)

type NewsletterService interface {
	CreateNewsletter(data *CreateNewsletterStruct, instance *instance_model.Instance) (*types.NewsletterMetadata, error)
	ListNewsletter(instance *instance_model.Instance) ([]*types.NewsletterMetadata, error)
	GetNewsletter(data *GetNewsletterStruct, instance *instance_model.Instance) (*types.NewsletterMetadata, error)
	GetNewsletterInvite(data *GetNewsletterInviteStruct, instance *instance_model.Instance) (*types.NewsletterMetadata, error)
	SubscribeNewsletter(data *GetNewsletterStruct, instance *instance_model.Instance) error
	GetNewsletterMessages(data *GetNewsletterMessagesStruct, instance *instance_model.Instance) ([]*types.NewsletterMessage, error)
}

type newsletterService struct {
	clientPointer    map[string]*whatsmeow.Client
	whatsmeowService whatsmeow_service.WhatsmeowService
	loggerWrapper    *logger_wrapper.LoggerManager
}

type CreateNewsletterStruct struct {
	Name        string `json:"name"`
	Description string `json:"description"`
}

type GetNewsletterStruct struct {
	JID types.JID `json:"jid"`
}

type GetNewsletterInviteStruct struct {
	Key string `json:"key"`
}

type GetNewsletterMessagesStruct struct {
	JID      types.JID `json:"jid"`
	Count    int       `json:"count"`
	BeforeID int       `json:"before_id"`
}

func normalizeNewsletterJID(jid types.JID) (types.JID, error) {
	if jid.User == "" && jid.Server != "" && jid.Server != types.NewsletterServer {
		jid = types.NewJID(strings.TrimPrefix(strings.TrimSpace(jid.Server), "+"), types.NewsletterServer)
	} else if jid.Server == "" && jid.User != "" {
		jid.Server = types.NewsletterServer
	}
	jid = utils.CanonicalJID(jid)
	if jid.User == "" || jid.Server != types.NewsletterServer {
		return types.EmptyJID, errors.New("invalid newsletter jid")
	}
	return jid, nil
}

func (n *newsletterService) ensureClientConnected(instanceId string) (*whatsmeow.Client, error) {
	client := n.whatsmeowService.GetClient(instanceId)
	n.loggerWrapper.GetLogger(instanceId).LogInfo("[%s] Checking client connection status - Client exists: %v", instanceId, client != nil)

	if client == nil {
		n.loggerWrapper.GetLogger(instanceId).LogInfo("[%s] No client found, attempting to start new instance", instanceId)
		err := n.whatsmeowService.StartInstance(instanceId)
		if err != nil {
			n.loggerWrapper.GetLogger(instanceId).LogError("[%s] Failed to start instance: %v", instanceId, err)
			return nil, errors.New("no active session found")
		}

		n.loggerWrapper.GetLogger(instanceId).LogInfo("[%s] Instance started, waiting 2 seconds...", instanceId)
		time.Sleep(2 * time.Second)

		client = n.whatsmeowService.GetClient(instanceId)
		n.loggerWrapper.GetLogger(instanceId).LogInfo("[%s] Checking new client - Exists: %v, Connected: %v",
			instanceId,
			client != nil,
			client != nil && client.IsConnected())

		if client == nil || !client.IsConnected() {
			n.loggerWrapper.GetLogger(instanceId).LogError("[%s] New client validation failed - Exists: %v, Connected: %v",
				instanceId,
				client != nil,
				client != nil && client.IsConnected())
			return nil, errors.New("no active session found")
		}
	} else if !client.IsConnected() {
		n.loggerWrapper.GetLogger(instanceId).LogError("[%s] Existing client is disconnected - Connected status: %v",
			instanceId,
			client.IsConnected())
		return nil, errors.New("client disconnected")
	}

	if !client.IsLoggedIn() {
		n.loggerWrapper.GetLogger(instanceId).LogError("[%s] Client is connected but not logged in", instanceId)
		return nil, errors.New("client is not logged in")
	}

	n.loggerWrapper.GetLogger(instanceId).LogInfo("[%s] Client successfully validated - Connected: %v", instanceId, client.IsConnected())
	return client, nil
}

func (n *newsletterService) CreateNewsletter(data *CreateNewsletterStruct, instance *instance_model.Instance) (*types.NewsletterMetadata, error) {
	client, err := n.ensureClientConnected(instance.Id)
	if err != nil {
		return nil, err
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	newsletter, err := client.CreateNewsletter(ctx, whatsmeow.CreateNewsletterParams{
		Name:        data.Name,
		Description: data.Description,
	})
	if err != nil {
		n.loggerWrapper.GetLogger(instance.Id).LogError("[%s] error create newsletter: %v", instance.Id, err)
		return nil, err
	}

	return newsletter, nil
}

func (n *newsletterService) ListNewsletter(instance *instance_model.Instance) ([]*types.NewsletterMetadata, error) {
	client, err := n.ensureClientConnected(instance.Id)
	if err != nil {
		return nil, err
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	newsletters, err := client.GetSubscribedNewsletters(ctx)
	if err != nil {
		n.loggerWrapper.GetLogger(instance.Id).LogError("[%s] error list newsletters: %v", instance.Id, err)
		return nil, err
	}

	fullNewsletters := make([]*types.NewsletterMetadata, 0, len(newsletters))
	for _, newsletter := range newsletters {
		if newsletter == nil {
			continue
		}
		if newsletter.ThreadMeta.Name.Text != "" || newsletter.ThreadMeta.SubscriberCount > 0 {
			fullNewsletters = append(fullNewsletters, newsletter)
			continue
		}
		infoCtx, infoCancel := context.WithTimeout(context.Background(), 15*time.Second)
		fullInfo, err := client.GetNewsletterInfo(infoCtx, newsletter.ID)
		infoCancel()
		if err != nil {
			n.loggerWrapper.GetLogger(instance.Id).LogWarn("[%s] error getting full info for newsletter %s: %v", instance.Id, newsletter.ID.String(), err)
			fullNewsletters = append(fullNewsletters, newsletter)
			continue
		}
		fullNewsletters = append(fullNewsletters, fullInfo)
	}

	return fullNewsletters, nil
}

func (n *newsletterService) GetNewsletter(data *GetNewsletterStruct, instance *instance_model.Instance) (*types.NewsletterMetadata, error) {
	client, err := n.ensureClientConnected(instance.Id)
	if err != nil {
		return nil, err
	}

	jid, err := normalizeNewsletterJID(data.JID)
	if err != nil {
		return nil, err
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	newsletter, err := client.GetNewsletterInfo(ctx, jid)
	if err != nil {
		n.loggerWrapper.GetLogger(instance.Id).LogError("[%s] error get newsletter: %v", instance.Id, err)
		return nil, err
	}

	return newsletter, nil
}

func (n *newsletterService) GetNewsletterInvite(data *GetNewsletterInviteStruct, instance *instance_model.Instance) (*types.NewsletterMetadata, error) {
	client, err := n.ensureClientConnected(instance.Id)
	if err != nil {
		return nil, err
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	newsletter, err := client.GetNewsletterInfoWithInvite(ctx, strings.TrimSpace(data.Key))
	if err != nil {
		n.loggerWrapper.GetLogger(instance.Id).LogError("[%s] error get newsletter invite: %v", instance.Id, err)
		return nil, err
	}

	return newsletter, nil
}

func (n *newsletterService) SubscribeNewsletter(data *GetNewsletterStruct, instance *instance_model.Instance) error {
	client, err := n.ensureClientConnected(instance.Id)
	if err != nil {
		return err
	}

	jid, err := normalizeNewsletterJID(data.JID)
	if err != nil {
		return err
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	err = client.FollowNewsletter(ctx, jid)
	if err != nil {
		n.loggerWrapper.GetLogger(instance.Id).LogError("[%s] error following newsletter: %v", instance.Id, err)
		return err
	}

	return nil
}

func (n *newsletterService) GetNewsletterMessages(data *GetNewsletterMessagesStruct, instance *instance_model.Instance) ([]*types.NewsletterMessage, error) {
	client, err := n.ensureClientConnected(instance.Id)
	if err != nil {
		return nil, err
	}

	jid, err := normalizeNewsletterJID(data.JID)
	if err != nil {
		return nil, err
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	messages, err := client.GetNewsletterMessages(ctx, jid,
		&whatsmeow.GetNewsletterMessagesParams{
			Count: data.Count, Before: types.MessageServerID(data.BeforeID),
		})
	if err != nil {
		n.loggerWrapper.GetLogger(instance.Id).LogError("[%s] error get newsletter messages: %v", instance.Id, err)
		return nil, err
	}

	return messages, nil
}

func NewNewsletterService(
	clientPointer map[string]*whatsmeow.Client,
	whatsmeowService whatsmeow_service.WhatsmeowService,
	loggerWrapper *logger_wrapper.LoggerManager,
) NewsletterService {
	return &newsletterService{
		clientPointer:    clientPointer,
		whatsmeowService: whatsmeowService,
		loggerWrapper:    loggerWrapper,
	}
}
