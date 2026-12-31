package websocket_producer

import (
	"encoding/json"
	"net/http"
	"strings"
	"sync"
	"time"

	logger_wrapper "github.com/evolution-foundation/evolution-go/pkg/logger"
	"github.com/gomessguii/logger"
	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin: func(r *http.Request) bool {
		logger.LogInfo("Verificando origem da conexão WebSocket")
		return true
	},
}

const (
	// writeWait é o tempo máximo de uma escrita antes de considerar a conexão travada
	writeWait = 10 * time.Second
	// sendBufferSize é quantos eventos uma conexão lenta pode acumular antes de ser derrubada
	sendBufferSize = 256
)

// wsClient isola cada conexão: só a writeLoop escreve nela. Assim, uma aba travada
// nunca segura o Produce e, com ele, os webhooks de todas as instâncias.
type wsClient struct {
	conn      *websocket.Conn
	send      chan []byte
	done      chan struct{}
	closeOnce sync.Once
}

func newWsClient(conn *websocket.Conn) *wsClient {
	c := &wsClient{
		conn: conn,
		send: make(chan []byte, sendBufferSize),
		done: make(chan struct{}),
	}
	go c.writeLoop()
	return c
}

func (c *wsClient) writeLoop() {
	defer c.close()
	for {
		select {
		case <-c.done:
			return
		case message := <-c.send:
			_ = c.conn.SetWriteDeadline(time.Now().Add(writeWait))
			if err := c.conn.WriteMessage(websocket.TextMessage, message); err != nil {
				logger.LogError("Erro ao enviar mensagem websocket, encerrando conexão: %v", err)
				return
			}
		}
	}
}

// enqueue nunca bloqueia: se a fila da conexão encheu, a conexão é encerrada e retorna false.
func (c *wsClient) enqueue(message []byte) bool {
	select {
	case c.send <- message:
		return true
	default:
		c.close()
		return false
	}
}

// close é idempotente. Fechar a conexão faz a leitura em ServeWs falhar, e é ela
// quem remove o cliente do producer.
func (c *wsClient) close() {
	c.closeOnce.Do(func() {
		close(c.done)
		_ = c.conn.Close()
	})
}

type websocketProducer struct {
	clients       map[string]*wsClient // conexões específicas por instância
	broadcast     []*wsClient          // conexões que recebem todos os eventos
	clientsMux    sync.RWMutex
	loggerWrapper *logger_wrapper.LoggerManager
}

func NewWebsocketProducer(loggerWrapper *logger_wrapper.LoggerManager) *websocketProducer {
	return &websocketProducer{
		clients:       make(map[string]*wsClient),
		broadcast:     make([]*wsClient, 0),
		clientsMux:    sync.RWMutex{},
		loggerWrapper: loggerWrapper,
	}
}

// ServeWs lida com as requisições de upgrade para websocket
func ServeWs(w http.ResponseWriter, r *http.Request, instanceId string, producer *websocketProducer) {
	logger.LogInfo("Iniciando upgrade da conexão WebSocket")
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		logger.LogError("Erro ao fazer upgrade da conexão websocket: %v", err)
		return
	}

	logger.LogInfo("Conexão WebSocket estabelecida com sucesso")

	client := newWsClient(conn)
	if instanceId == "" {
		producer.AddBroadcastClient(client)
	} else {
		producer.AddClient(instanceId, client)
	}

	// Goroutine para limpar conexão quando fechada
	go func() {
		for {
			_, _, err := conn.ReadMessage()
			if err != nil {
				if instanceId == "" {
					producer.RemoveBroadcastClient(client)
				} else {
					producer.RemoveClient(instanceId, client)
				}
				client.close()
				break
			}
		}
	}()
}

func (p *websocketProducer) AddBroadcastClient(client *wsClient) {
	p.clientsMux.Lock()
	defer p.clientsMux.Unlock()
	p.broadcast = append(p.broadcast, client)
	logger.LogInfo("Cliente broadcast websocket adicionado")
}

func (p *websocketProducer) RemoveBroadcastClient(client *wsClient) {
	p.clientsMux.Lock()
	defer p.clientsMux.Unlock()
	for i, c := range p.broadcast {
		if c == client {
			p.broadcast = append(p.broadcast[:i], p.broadcast[i+1:]...)
			break
		}
	}
	logger.LogInfo("Cliente broadcast websocket removido")
}

func (p *websocketProducer) AddClient(instanceID string, client *wsClient) {
	p.clientsMux.Lock()
	defer p.clientsMux.Unlock()
	p.clients[instanceID] = client
	p.loggerWrapper.GetLogger(instanceID).LogInfo("Cliente websocket adicionado para instância: %s", instanceID)
}

func (p *websocketProducer) RemoveClient(instanceID string, client *wsClient) {
	p.clientsMux.Lock()
	defer p.clientsMux.Unlock()
	// Outra conexão pode ter assumido o lugar desta; nesse caso ela continua registrada
	if p.clients[instanceID] != client {
		return
	}
	delete(p.clients, instanceID)
	p.loggerWrapper.GetLogger(instanceID).LogInfo("Cliente websocket removido para instância: %s", instanceID)
}

// Produce só enfileira o evento nas conexões interessadas; quem escreve é a writeLoop de cada uma.
func (p *websocketProducer) Produce(queueName string, payload []byte, instanceID string, _ string) error {
	p.clientsMux.RLock()
	targets := make([]*wsClient, 0, len(p.broadcast)+1)
	if client, exists := p.clients[instanceID]; exists {
		targets = append(targets, client)
	}
	targets = append(targets, p.broadcast...)
	p.clientsMux.RUnlock()

	if len(targets) == 0 {
		return nil
	}

	message, err := json.Marshal(map[string]interface{}{
		"queue":      strings.ToLower(queueName),
		"instanceId": instanceID,
		"payload":    string(payload),
	})
	if err != nil {
		return err
	}

	for _, client := range targets {
		if !client.enqueue(message) {
			p.loggerWrapper.GetLogger(instanceID).LogWarn("Conexão websocket não acompanhou os eventos e foi encerrada (fila %s)", queueName)
		}
	}

	return nil
}

// CreateGlobalQueues não faz nada para websocket producer
func (p *websocketProducer) CreateGlobalQueues() error {
	return nil
}
