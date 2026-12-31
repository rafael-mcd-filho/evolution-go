import React from "react";
import { Sliders, Save } from "lucide-react";
import { Button } from "@/components/ui/Button";

export interface BehaviorSettingsTabProps {
  alwaysOnline: boolean;
  setAlwaysOnline: (val: boolean) => void;
  rejectCall: boolean;
  setRejectCall: (val: boolean) => void;
  msgRejectCall: string;
  setMsgRejectCall: (val: string) => void;
  readMessages: boolean;
  setReadMessages: (val: boolean) => void;
  ignoreGroups: boolean;
  setIgnoreGroups: (val: boolean) => void;
  ignoreStatus: boolean;
  setIgnoreStatus: (val: boolean) => void;
  savingAdvanced: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

export function BehaviorSettingsTab({
  alwaysOnline,
  setAlwaysOnline,
  rejectCall,
  setRejectCall,
  msgRejectCall,
  setMsgRejectCall,
  readMessages,
  setReadMessages,
  ignoreGroups,
  setIgnoreGroups,
  ignoreStatus,
  setIgnoreStatus,
  savingAdvanced,
  onSubmit,
}: BehaviorSettingsTabProps) {
  return (
    <form onSubmit={onSubmit}>
      <div className="painel-settings-card">
        <div className="painel-settings-header">
          <div className="painel-settings-title">
            <Sliders className="h-4 w-4 text-primary" />
            <span>Comportamento & Automação do WhatsApp</span>
          </div>
        </div>
        <div className="painel-settings-body">
          <div className="painel-setting-row">
            <div className="pr-4">
              <label
                htmlFor="alwaysOnline"
                className="text-xs sm:text-sm font-semibold text-foreground cursor-pointer block mb-0.5"
              >
                Always Online
              </label>
              <p className="text-xs text-muted-foreground">
                Mantém o status da conta como &quot;Online&quot; continuamente no WhatsApp.
              </p>
            </div>
            <input
              id="alwaysOnline"
              type="checkbox"
              checked={alwaysOnline}
              onChange={(e) => setAlwaysOnline(e.target.checked)}
              className="rounded border-border w-4 h-4 cursor-pointer shrink-0"
            />
          </div>

          <div className="painel-setting-row flex-col items-stretch !gap-3">
            <div className="flex items-center justify-between">
              <div className="pr-4">
                <label
                  htmlFor="rejectCall"
                  className="text-xs sm:text-sm font-semibold text-foreground cursor-pointer block mb-0.5"
                >
                  Rejeição Automática de Chamadas (Reject Call)
                </label>
                <p className="text-xs text-muted-foreground">
                  Rejeita chamadas de voz e vídeo recebidas automaticamente.
                </p>
              </div>
              <input
                id="rejectCall"
                type="checkbox"
                checked={rejectCall}
                onChange={(e) => setRejectCall(e.target.checked)}
                className="rounded border-border w-4 h-4 cursor-pointer shrink-0"
              />
            </div>

            {rejectCall && (
              <div className="pl-4 border-l-2 border-primary space-y-2 pt-2 mt-2">
                <label
                  htmlFor="msgRejectCall"
                  className="block text-xs font-semibold text-muted-foreground"
                >
                  Mensagem de Resposta Automática
                </label>
                <input
                  id="msgRejectCall"
                  type="text"
                  placeholder="ex: Não aceitamos chamadas. Por favor, envie uma mensagem de texto."
                  value={msgRejectCall}
                  onChange={(e) => setMsgRejectCall(e.target.value)}
                  className="w-full rounded-xl border border-border bg-card px-4 py-2.5 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary h-11"
                />
                <p className="text-[11px] text-muted-foreground">
                  Enviada via WhatsApp imediatamente após a rejeição da chamada.
                </p>
              </div>
            )}
          </div>

          <div className="painel-setting-row">
            <div className="pr-4">
              <label
                htmlFor="readMessages"
                className="text-xs sm:text-sm font-semibold text-foreground cursor-pointer block mb-0.5"
              >
                Marcar Mensagens como Lidas (Read Messages)
              </label>
              <p className="text-xs text-muted-foreground">
                Envia confirmação de leitura (dois tiques azuis) automaticamente ao receber mensagens.
              </p>
            </div>
            <input
              id="readMessages"
              type="checkbox"
              checked={readMessages}
              onChange={(e) => setReadMessages(e.target.checked)}
              className="rounded border-border w-4 h-4 cursor-pointer shrink-0"
            />
          </div>

          <div className="painel-setting-row">
            <div className="pr-4">
              <label
                htmlFor="ignoreGroups"
                className="text-xs sm:text-sm font-semibold text-foreground cursor-pointer block mb-0.5"
              >
                Ignorar Mensagens de Grupos (Ignore Groups)
              </label>
              <p className="text-xs text-muted-foreground">
                Ignora eventos e disparos de webhooks originados de grupos do WhatsApp.
              </p>
            </div>
            <input
              id="ignoreGroups"
              type="checkbox"
              checked={ignoreGroups}
              onChange={(e) => setIgnoreGroups(e.target.checked)}
              className="rounded border-border w-4 h-4 cursor-pointer shrink-0"
            />
          </div>

          <div className="painel-setting-row">
            <div className="pr-4">
              <label
                htmlFor="ignoreStatus"
                className="text-xs sm:text-sm font-semibold text-foreground cursor-pointer block mb-0.5"
              >
                Ignorar Status / Stories (Ignore Status)
              </label>
              <p className="text-xs text-muted-foreground">
                Ignora publicações de status/stories de contatos.
              </p>
            </div>
            <input
              id="ignoreStatus"
              type="checkbox"
              checked={ignoreStatus}
              onChange={(e) => setIgnoreStatus(e.target.checked)}
              className="rounded border-border w-4 h-4 cursor-pointer shrink-0"
            />
          </div>

          <div className="flex justify-end pt-4 border-t border-border">
            <Button
              type="submit"
              disabled={savingAdvanced}
              className="gap-2 bg-primary hover:bg-primary/90 text-white text-xs sm:text-sm font-semibold cursor-pointer shadow-sm h-11 px-6 rounded-xl"
            >
              <Save className="h-4 w-4" />
              {savingAdvanced ? "Salvando..." : "Salvar Configurações de Comportamento"}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}

