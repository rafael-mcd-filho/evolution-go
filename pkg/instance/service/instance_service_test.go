package instance_service

import (
	"context"
	"encoding/json"
	"os"
	"reflect"
	"testing"

	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/store"
	"go.mau.fi/whatsmeow/types"

	"github.com/evolution-foundation/evolution-go/pkg/config"
	instance_model "github.com/evolution-foundation/evolution-go/pkg/instance/model"
	instance_repository "github.com/evolution-foundation/evolution-go/pkg/instance/repository"
	logger_wrapper "github.com/evolution-foundation/evolution-go/pkg/logger"
	"github.com/evolution-foundation/evolution-go/pkg/passkey/ceremony"
	whatsmeow_service "github.com/evolution-foundation/evolution-go/pkg/whatsmeow/service"
)

const testInstanceID = "instance-1"

type fakeRepository struct {
	instance_repository.InstanceRepository
	instance *instance_model.Instance
}

func (r *fakeRepository) GetInstanceByID(string) (*instance_model.Instance, error) {
	return r.instance, nil
}
func (r *fakeRepository) UpdateConnected(string, bool, string) error { return nil }
func (r *fakeRepository) UpdateQrcode(string, string) error          { return nil }
func (r *fakeRepository) UpdateJid(string, string) error             { return nil }
func (r *fakeRepository) Delete(string) error                        { return nil }

// fakeWhatsmeow records the calls that matter for the end of a session, in order.
type fakeWhatsmeow struct {
	whatsmeow_service.WhatsmeowService
	client *whatsmeow.Client
	calls  []string
}

func (f *fakeWhatsmeow) GetClient(string) *whatsmeow.Client                  { return f.client }
func (f *fakeWhatsmeow) PasskeyCeremonyStore() *ceremony.Store               { return nil }
func (f *fakeWhatsmeow) EmitLoggedOut(*instance_model.Instance)              { f.calls = append(f.calls, "emit") }
func (f *fakeWhatsmeow) CloseKillChannel(string)                             { f.calls = append(f.calls, "kill") }
func (f *fakeWhatsmeow) DeleteDeviceFromStore(context.Context, string) error { return nil }
func (f *fakeWhatsmeow) ClearInstanceCache(string, string) error {
	f.calls = append(f.calls, "clear")
	return nil
}

func newTestInstances(t *testing.T, client *whatsmeow.Client, jid string) (instances, *fakeWhatsmeow, *instance_model.Instance) {
	t.Helper()
	logDir, err := os.MkdirTemp("", "evogo-instance-*")
	if err != nil {
		t.Fatal(err)
	}
	logs := logger_wrapper.NewLoggerManager(&config.Config{LogDirectory: logDir})
	t.Cleanup(func() {
		_ = logs.GetLogger(testInstanceID).Close()
		_ = os.RemoveAll(logDir)
	})
	instance := &instance_model.Instance{Id: testInstanceID, Jid: jid}
	service := &fakeWhatsmeow{client: client}
	return instances{
		instanceRepository: &fakeRepository{instance: instance},
		whatsmeowService:   service,
		loggerWrapper:      logs,
	}, service, instance
}

func pairedClient() *whatsmeow.Client {
	jid := types.NewJID("5511999999999", types.DefaultUserServer)
	return whatsmeow.NewClient(&store.Device{ID: &jid}, nil)
}

func TestEndingSessionThroughAPIEmitsLoggedOut(t *testing.T) {
	const jid = "5511999999999@s.whatsapp.net"
	disconnect := func(i instances, instance *instance_model.Instance) error {
		_, err := i.Disconnect(instance)
		return err
	}
	logout := func(i instances, instance *instance_model.Instance) error {
		_, err := i.Logout(instance)
		return err
	}
	remove := func(i instances, instance *instance_model.Instance) error { return i.Delete(instance.Id) }

	// The event has to leave before the session is cleaned from memory.
	tests := []struct {
		name   string
		client *whatsmeow.Client
		jid    string
		run    func(instances, *instance_model.Instance) error
		want   []string
	}{
		{"disconnect paired", pairedClient(), jid, disconnect, []string{"emit", "kill"}},
		{"disconnect with QR on screen", whatsmeow.NewClient(&store.Device{}, nil), "", disconnect, []string{"kill"}},
		{"disconnect already stopped", nil, jid, disconnect, []string{"kill"}},
		{"logout offline", nil, jid, logout, []string{"emit", "clear"}},
		{"logout never paired", nil, "", logout, []string{"clear"}},
		{"delete paired", nil, jid, remove, []string{"emit", "clear"}},
		{"delete never paired", nil, "", remove, []string{"clear"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			i, service, instance := newTestInstances(t, tt.client, tt.jid)
			if err := tt.run(i, instance); err != nil {
				t.Fatal(err)
			}
			if !reflect.DeepEqual(service.calls, tt.want) {
				t.Fatalf("calls = %v, want %v", service.calls, tt.want)
			}
		})
	}
}

func TestStatusKeepsOfficialFieldNames(t *testing.T) {
	i, _, instance := newTestInstances(t, nil, "")
	status, err := i.Status(instance)
	if err != nil {
		t.Fatal(err)
	}
	raw, err := json.Marshal(status)
	if err != nil {
		t.Fatal(err)
	}
	var fields map[string]interface{}
	if err := json.Unmarshal(raw, &fields); err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"Connected", "LoggedIn", "Name"} {
		if _, ok := fields[name]; !ok {
			t.Errorf("field %q is missing from %s", name, raw)
		}
	}
}
