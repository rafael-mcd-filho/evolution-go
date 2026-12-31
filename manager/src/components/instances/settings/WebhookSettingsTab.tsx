import React from "react";
import { Webhook, Save } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { WEBHOOK_EVENTS } from "@/hooks/useInstanceSettings";

export interface WebhookSettingsTabProps {
  webhookUrl: string;
  setWebhookUrl: (val: string) => void;
  selectedEvents: string[];
  onEventToggle: (evt: string) => void;
  rabbitmqEnable: string;
  setRabbitmqEnable: (val: string) => void;
  websocketEnable: string;
  setWebsocketEnable: (val: string) => void;
  natsEnable: string;
  setNatsEnable: (val: string) => void;
  savingWebhook: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

export function WebhookSettingsTab({
  webhookUrl,
  setWebhookUrl,
  selectedEvents,
  onEventToggle,
  rabbitmqEnable,
  setRabbitmqEnable,
  websocketEnable,
  setWebsocketEnable,
  natsEnable,
  setNatsEnable,
  savingWebhook,
  onSubmit,
}: WebhookSettingsTabProps) {
  return (
    <form onSubmit={onSubmit}>
      <div className="painel-settings-card">
        <div className="painel-settings-header">
          <div className="painel-settings-title">
            <Webhook className="h-4 w-4 text-primary" />
            <span>Configurações de Webhook & Notificações</span>
          </div>
        </div>
        <div className="painel-settings-body">
          <div>
            <label
              htmlFor="webhookUrl"
              className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2"
            >
              URL de Destino do Webhook
            </label>
            <input
              id="webhookUrl"
              type="url"
              placeholder="https://seu-sistema.com/api/webhook"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              className="w-full rounded-xl border border-border bg-surface-deep px-4 py-2.5 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono h-11"
            />
            <p className="mt-1.5 text-xs text-muted-foreground">
              Endpoint HTTP POST que receberá payloads JSON com mensagens e status em tempo real.
            </p>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              Eventos Inscritos
            </label>
            <div className="space-y-3 rounded-xl border border-border bg-surface-deep p-4 max-h-64 overflow-y-auto">
              <div className="p-3 rounded-xl bg-primary/10 border border-primary/20">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedEvents.includes("ALL")}
                    onChange={() => onEventToggle("ALL")}
                    className="rounded border-border w-4 h-4 cursor-pointer"
                  />
                  <span className="text-xs font-semibold text-primary">
                    ALL (Assinar todos os eventos disponíveis no cluster)
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                {WEBHOOK_EVENTS.filter((e) => e !== "ALL").map((evt) => {
                  const isChecked =
                    selectedEvents.includes(evt) || selectedEvents.includes("ALL");
                  return (
                    <label
                      key={evt}
                      className="flex items-center gap-2 text-xs cursor-pointer hover:bg-surface-soft p-2 rounded-lg transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => onEventToggle(evt)}
                        disabled={selectedEvents.includes("ALL")}
                        className="rounded border-border cursor-pointer"
                      />
                      <span
                        className={
                          selectedEvents.includes("ALL")
                            ? "text-muted-foreground/60 font-mono text-[11px]"
                            : "text-foreground font-mono font-medium text-[11px]"
                        }
                      >
                        {evt}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
            <div>
              <label
                htmlFor="rabbitmqEnable"
                className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5"
              >
                RabbitMQ
              </label>
              <select
                id="rabbitmqEnable"
                value={rabbitmqEnable}
                onChange={(e) => setRabbitmqEnable(e.target.value)}
                className="w-full rounded-xl border border-border bg-surface-deep px-3.5 py-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer h-11"
              >
                <option value="">Padrão da Engine</option>
                <option value="enabled">Habilitado</option>
                <option value="disabled">Desabilitado</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="websocketEnable"
                className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5"
              >
                WebSocket
              </label>
              <select
                id="websocketEnable"
                value={websocketEnable}
                onChange={(e) => setWebsocketEnable(e.target.value)}
                className="w-full rounded-xl border border-border bg-surface-deep px-3.5 py-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer h-11"
              >
                <option value="">Padrão da Engine</option>
                <option value="enabled">Habilitado</option>
                <option value="disabled">Desabilitado</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="natsEnable"
                className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5"
              >
                NATS
              </label>
              <select
                id="natsEnable"
                value={natsEnable}
                onChange={(e) => setNatsEnable(e.target.value)}
                className="w-full rounded-xl border border-border bg-surface-deep px-3.5 py-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer h-11"
              >
                <option value="">Padrão da Engine</option>
                <option value="enabled">Habilitado</option>
                <option value="disabled">Desabilitado</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end pt-4 border-t border-border">
            <Button
              type="submit"
              disabled={savingWebhook}
              className="gap-2 bg-primary hover:bg-primary/90 text-white text-xs sm:text-sm font-semibold cursor-pointer shadow-sm h-11 px-6 rounded-xl"
            >
              <Save className="h-4 w-4" />
              {savingWebhook ? "Salvando..." : "Salvar Configurações de Webhook"}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}

