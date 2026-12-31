package websocket_producer

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/gorilla/websocket"

	"github.com/evolution-foundation/evolution-go/pkg/config"
	logger_wrapper "github.com/evolution-foundation/evolution-go/pkg/logger"
)

const testInstanceID = "instance-1"

func newTestServer(t *testing.T) (*websocketProducer, func(instanceID string) *websocket.Conn) {
	t.Helper()

	logDir, err := os.MkdirTemp("", "evogo-websocket-*")
	if err != nil {
		t.Fatal(err)
	}
	logs := logger_wrapper.NewLoggerManager(&config.Config{LogDirectory: logDir})
	producer := NewWebsocketProducer(logs)
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		ServeWs(w, r, r.URL.Query().Get("instanceId"), producer)
	}))
	t.Cleanup(func() {
		server.Close()
		_ = logs.GetLogger(testInstanceID).Close()
		_ = os.RemoveAll(logDir)
	})

	return producer, func(instanceID string) *websocket.Conn {
		t.Helper()
		url := "ws" + strings.TrimPrefix(server.URL, "http") + "/?instanceId=" + instanceID
		conn, _, err := websocket.DefaultDialer.Dial(url, nil)
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _ = conn.Close() })
		return conn
	}
}

func (p *websocketProducer) broadcastCount() int {
	p.clientsMux.RLock()
	defer p.clientsMux.RUnlock()
	return len(p.broadcast)
}

func (p *websocketProducer) instanceClient(instanceID string) *wsClient {
	p.clientsMux.RLock()
	defer p.clientsMux.RUnlock()
	return p.clients[instanceID]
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

// Produce runs right before the webhook is sent, so a panel tab that stopped reading
// must neither block it nor keep events from the healthy tabs.
func TestStuckClientDoesNotBlockProduce(t *testing.T) {
	producer, dial := newTestServer(t)
	dial("") // never reads
	healthy := dial("")
	waitFor(t, "both clients", func() bool { return producer.broadcastCount() == 2 })

	const total = 100
	received := make(chan int, 1)
	go func() {
		count := 0
		_ = healthy.SetReadDeadline(time.Now().Add(20 * time.Second))
		for count < total {
			if _, _, err := healthy.ReadMessage(); err != nil {
				break
			}
			count++
		}
		received <- count
	}()

	payload := bytes.Repeat([]byte("x"), 256*1024) // enough to fill the socket buffers
	start := time.Now()
	for i := 0; i < total; i++ {
		if err := producer.Produce("Queue", payload, testInstanceID, ""); err != nil {
			t.Fatal(err)
		}
	}
	if elapsed := time.Since(start); elapsed > writeWait/2 {
		t.Fatalf("Produce was held by the stuck client for %s", elapsed)
	}
	if count := <-received; count != total {
		t.Fatalf("the healthy client got %d of %d events", count, total)
	}
}

func TestClientThatFallsBehindIsDropped(t *testing.T) {
	producer, dial := newTestServer(t)
	dial("") // never reads
	waitFor(t, "the client", func() bool { return producer.broadcastCount() == 1 })

	payload := bytes.Repeat([]byte("x"), 256*1024)
	for i := 0; i < 2*sendBufferSize; i++ {
		if err := producer.Produce("queue", payload, testInstanceID, ""); err != nil {
			t.Fatal(err)
		}
	}
	waitFor(t, "the stuck client to be dropped", func() bool { return producer.broadcastCount() == 0 })
}

// Reconnecting before the old connection closes must not unregister the new one.
func TestOldConnectionDoesNotUnregisterNewOne(t *testing.T) {
	producer, dial := newTestServer(t)

	first := dial(testInstanceID)
	waitFor(t, "the first client", func() bool { return producer.instanceClient(testInstanceID) != nil })
	firstClient := producer.instanceClient(testInstanceID)

	second := dial(testInstanceID)
	waitFor(t, "the second client", func() bool { return producer.instanceClient(testInstanceID) != firstClient })

	_ = first.Close()
	select {
	case <-firstClient.done:
	case <-time.After(5 * time.Second):
		t.Fatal("the first connection was not cleaned up")
	}

	if err := producer.Produce("Queue", []byte(`{"a":1}`), testInstanceID, ""); err != nil {
		t.Fatal(err)
	}
	_ = second.SetReadDeadline(time.Now().Add(5 * time.Second))
	var got map[string]string
	if err := second.ReadJSON(&got); err != nil {
		t.Fatalf("the new connection stopped receiving events: %v", err)
	}
	if got["queue"] != "queue" || got["instanceId"] != testInstanceID || got["payload"] != `{"a":1}` {
		t.Fatalf("unexpected message: %v", got)
	}
}
