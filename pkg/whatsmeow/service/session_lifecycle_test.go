package whatsmeow_service

import (
	"encoding/json"
	"os"
	"reflect"
	"sync"
	"testing"
	"time"

	"github.com/patrickmn/go-cache"
	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/store"
	"go.mau.fi/whatsmeow/types/events"

	"github.com/evolution-foundation/evolution-go/pkg/config"
	instance_model "github.com/evolution-foundation/evolution-go/pkg/instance/model"
	instance_repository "github.com/evolution-foundation/evolution-go/pkg/instance/repository"
	logger_wrapper "github.com/evolution-foundation/evolution-go/pkg/logger"
)

const testInstanceID = "instance-1"

type fakeInstanceRepository struct {
	instance_repository.InstanceRepository
	mu      sync.Mutex
	qrcodes []string
}

func (r *fakeInstanceRepository) UpdateQrcode(_ string, qr string) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.qrcodes = append(r.qrcodes, qr)
	return nil
}

func (r *fakeInstanceRepository) UpdateConnected(string, bool, string) error { return nil }

func (r *fakeInstanceRepository) GetInstanceByID(id string) (*instance_model.Instance, error) {
	return &instance_model.Instance{Id: id, Token: "token-1"}, nil
}

func (r *fakeInstanceRepository) qrcodeWrites() int {
	r.mu.Lock()
	defer r.mu.Unlock()
	return len(r.qrcodes)
}

type fakeProducer struct {
	payloads chan []byte
}

func (p *fakeProducer) Produce(_ string, payload []byte, _ string, _ string) error {
	p.payloads <- payload
	return nil
}

func (p *fakeProducer) CreateGlobalQueues() error { return nil }

func newLifecycleService(t *testing.T) (*whatsmeowService, *fakeInstanceRepository, *fakeProducer) {
	t.Helper()

	// Not t.TempDir: events are delivered in goroutines that may still hold the log
	// file when the test ends, and that would fail the cleanup on Windows.
	logDir, err := os.MkdirTemp("", "evogo-lifecycle-*")
	if err != nil {
		t.Fatal(err)
	}
	cfg := &config.Config{LogType: "json", LogDirectory: logDir}
	logs := logger_wrapper.NewLoggerManager(cfg)
	t.Cleanup(func() {
		_ = logs.GetLogger(testInstanceID).Close()
		_ = os.RemoveAll(logDir)
	})

	repository := &fakeInstanceRepository{}
	webhook := &fakeProducer{payloads: make(chan []byte, 16)}
	return &whatsmeowService{
		mu:                 &sync.RWMutex{},
		instanceRepository: repository,
		config:             cfg,
		killChannel:        make(map[string](chan bool)),
		userInfoCache:      cache.New(time.Minute, time.Minute),
		clientPointer:      make(map[string]*whatsmeow.Client),
		myClientPointer:    make(map[string]*MyClient),
		webhookProducer:    webhook,
		loggerWrapper:      logs,
	}, repository, webhook
}

// startSession registers a session the way StartInstance + StartClient do.
func startSession(w *whatsmeowService, events string) *MyClient {
	killChan := w.InitKillChannel(testInstanceID)
	client := whatsmeow.NewClient(&store.Device{}, nil)
	w.SetClient(testInstanceID, client)
	mycli := &MyClient{
		service:  w,
		WAClient: client,
		userID:   testInstanceID,
		token:    "token-1",
		Instance: &instance_model.Instance{
			Id: testInstanceID, Name: "loja", Token: "token-1", Events: events, Webhook: "http://webhook.test",
		},
		killChan:           killChan,
		instanceRepository: w.instanceRepository,
		userInfoCache:      w.userInfoCache,
		config:             w.config,
		loggerWrapper:      w.loggerWrapper,
	}
	w.setMyClient(testInstanceID, mycli)
	return mycli
}

func setQRTTL(t *testing.T, ttl time.Duration) {
	t.Helper()
	first, next := qrFirstCodeTTL, qrNextCodeTTL
	qrFirstCodeTTL, qrNextCodeTTL = ttl, ttl
	t.Cleanup(func() { qrFirstCodeTTL, qrNextCodeTTL = first, next })
}

func isClosed(ch chan bool) bool {
	select {
	case <-ch:
		return true
	default:
		return false
	}
}

func waitFor(t *testing.T, what string, condition func() bool) {
	t.Helper()
	deadline := time.Now().Add(5 * time.Second)
	for !condition() {
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %s", what)
		}
		time.Sleep(5 * time.Millisecond)
	}
}

func receiveEvent(t *testing.T, producer *fakeProducer) map[string]interface{} {
	t.Helper()
	select {
	case payload := <-producer.payloads:
		var event map[string]interface{}
		if err := json.Unmarshal(payload, &event); err != nil {
			t.Fatal(err)
		}
		return event
	case <-time.After(5 * time.Second):
		t.Fatal("no event reached the webhook")
		return nil
	}
}

func expectNoEvent(t *testing.T, producer *fakeProducer) {
	t.Helper()
	select {
	case payload := <-producer.payloads:
		t.Fatalf("unexpected extra event: %s", payload)
	case <-time.After(200 * time.Millisecond):
	}
}

// Restarting an instance with a QR code on screen must not leave behind a routine that
// overwrites the new QR code or kills the new connection when the old codes run out.
func TestOldQRRoutineLeavesNewSessionAlone(t *testing.T) {
	const ttl = 100 * time.Millisecond
	setQRTTL(t, ttl)
	w, repository, _ := newLifecycleService(t)

	old := startSession(w, "")
	old.handleQRCodes([]string{"old-1", "old-2"})
	waitFor(t, "the first QR code", func() bool { return repository.qrcodeWrites() == 1 })

	fresh := startSession(w, "")
	time.Sleep(5 * ttl)

	if isClosed(fresh.killChan) {
		t.Fatal("the old QR routine killed the new session")
	}
	if w.GetKillChannel(testInstanceID) != fresh.killChan {
		t.Fatal("the new session lost its kill channel")
	}
	if n := repository.qrcodeWrites(); n != 1 {
		t.Fatalf("the old QR routine wrote %d QR codes after being replaced", n-1)
	}
}

// Two starts in a row can share one kill channel, so the client also has to match.
func TestTeardownIgnoresReplacedClient(t *testing.T) {
	w, repository, _ := newLifecycleService(t)
	old := startSession(w, "")
	w.SetClient(testInstanceID, whatsmeow.NewClient(&store.Device{}, nil))

	old.teardownQR("", false)

	if isClosed(old.killChan) {
		t.Fatal("a replaced client closed the kill channel")
	}
	if n := repository.qrcodeWrites(); n != 0 {
		t.Fatalf("a replaced client wrote the QR code %d times", n)
	}
}

func TestQRTimeoutStillEndsCurrentSession(t *testing.T) {
	setQRTTL(t, 10*time.Millisecond)
	w, _, webhook := newLifecycleService(t)
	current := startSession(w, "QRCODE")

	current.handleQRCodes([]string{"only"})

	waitFor(t, "the QR timeout to end the session", func() bool { return isClosed(current.killChan) })
	got := map[interface{}]bool{receiveEvent(t, webhook)["event"]: true, receiveEvent(t, webhook)["event"]: true}
	if !got["QRCode"] || !got["QRTimeout"] {
		t.Fatalf("expected QRCode and QRTimeout, got %v", got)
	}
}

func TestEmitLoggedOutSendsOfficialPayloadOnce(t *testing.T) {
	w, _, webhook := newLifecycleService(t)
	session := startSession(w, "CONNECTION")

	w.EmitLoggedOut(session.Instance)

	want := map[string]interface{}{
		"event":         "LoggedOut",
		"data":          map[string]interface{}{"reason": "Logged out"},
		"instanceToken": "token-1",
		"instanceId":    testInstanceID,
		"instanceName":  "loja",
	}
	if got := receiveEvent(t, webhook); !reflect.DeepEqual(got, want) {
		t.Fatalf("payload = %v, want %v", got, want)
	}

	// WhatsApp may also report the logout made through the API.
	session.myEventHandler(&events.LoggedOut{})
	expectNoEvent(t, webhook)
}

func TestLogoutFromPhoneIsSentOnceAndEndsSession(t *testing.T) {
	w, _, webhook := newLifecycleService(t)
	session := startSession(w, "CONNECTION")

	session.myEventHandler(&events.LoggedOut{})

	if event := receiveEvent(t, webhook)["event"]; event != "LoggedOut" {
		t.Fatalf("event = %v, want LoggedOut", event)
	}
	expectNoEvent(t, webhook)
	if !isClosed(session.killChan) {
		t.Fatal("the session kept running after the logout")
	}
}

// reconnectRecorder is the real service, except that it only records reconnections.
type reconnectRecorder struct {
	WhatsmeowService
	reconnected chan string
}

func (r *reconnectRecorder) ReconnectClient(instanceId string) error {
	r.reconnected <- instanceId
	return nil
}

// When another client takes the connection over, the instance takes it back after a
// back-off, unless it was disconnected or restarted in the meantime.
func TestStreamReplacedReconnectsOnlyLiveSession(t *testing.T) {
	const backoff = 50 * time.Millisecond
	previous := streamReplacedBackoff
	streamReplacedBackoff = backoff
	t.Cleanup(func() { streamReplacedBackoff = previous })

	tests := []struct {
		name          string
		duringBackoff func(w *whatsmeowService)
		want          int
	}{
		{"left alone", func(*whatsmeowService) {}, 1},
		{"disconnected", func(w *whatsmeowService) { w.CloseKillChannel(testInstanceID) }, 0},
		{"restarted", func(w *whatsmeowService) { startSession(w, "") }, 0},
		{"replaced sharing the kill channel", func(w *whatsmeowService) {
			w.SetClient(testInstanceID, whatsmeow.NewClient(&store.Device{}, nil))
		}, 0},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			w, _, _ := newLifecycleService(t)
			session := startSession(w, "")
			recorder := &reconnectRecorder{WhatsmeowService: w, reconnected: make(chan string, 4)}
			session.service = recorder

			session.myEventHandler(&events.StreamReplaced{})
			tt.duringBackoff(w)
			time.Sleep(6 * backoff)

			if got := len(recorder.reconnected); got != tt.want {
				t.Fatalf("reconnected %d times, want %d", got, tt.want)
			}
		})
	}
}

// ReconnectClient pauses before starting again; a disconnect in that pause must win.
func TestReconnectIsCancelledByDisconnect(t *testing.T) {
	w, _, _ := newLifecycleService(t)
	old := startSession(w, "")

	result := make(chan error, 1)
	go func() { result <- w.ReconnectClient(testInstanceID) }()
	waitFor(t, "the reconnection to reach its pause", func() bool {
		ch := w.GetKillChannel(testInstanceID)
		return ch != nil && ch != old.killChan
	})
	w.CloseKillChannel(testInstanceID)

	select {
	case err := <-result:
		if err != nil {
			t.Fatal(err)
		}
	case <-time.After(time.Second):
		t.Fatal("the reconnection ignored the disconnect")
	}
	if w.GetClient(testInstanceID) != nil || w.GetKillChannel(testInstanceID) != nil {
		t.Fatal("the instance was started again after being disconnected")
	}
}
