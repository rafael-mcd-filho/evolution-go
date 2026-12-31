import React, { useState } from "react";
import { Settings2, Check, Copy, Eye, EyeOff } from "lucide-react";
import type { InstanceDTO } from "@/types/InstanceDTO";

export interface GeneralSettingsTabProps {
  instance: InstanceDTO;
}

export function GeneralSettingsTab({ instance }: GeneralSettingsTabProps) {
  const [showToken, setShowToken] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);

  const handleCopyToken = () => {
    if (!instance?.apikey) return;
    navigator.clipboard.writeText(instance.apikey);
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 2000);
  };

  return (
    <div className="painel-settings-card">
      <div className="painel-settings-header">
        <div className="painel-settings-title">
          <Settings2 className="h-4 w-4 text-primary" />
          <span>Identificação & Chaves de Autenticação</span>
        </div>
      </div>
      <div className="painel-settings-body">
        <div className="painel-credentials-grid">
          <div className="painel-credential-box">
            <span className="painel-credential-label">Nome da Instância</span>
            <p className="painel-credential-value font-heading">{instance.name}</p>
          </div>

          <div className="painel-credential-box">
            <span className="painel-credential-label">Token da Instância (apikey)</span>
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-foreground font-mono truncate">
                {showToken
                  ? instance.apikey
                  : "•".repeat(Math.min(instance.apikey?.length || 16, 24))}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyToken}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-soft cursor-pointer transition-colors"
                  title="Copiar Token"
                >
                  {copiedToken ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowToken(!showToken)}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-soft cursor-pointer transition-colors"
                  title={showToken ? "Ocultar" : "Mostrar"}
                >
                  {showToken ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="painel-credential-box">
            <span className="painel-credential-label">Número WhatsApp / JID</span>
            <p className="painel-credential-value font-mono">
              {instance.owner ? `+${instance.owner}` : "Não pareado / Desconectado"}
            </p>
          </div>

          <div className="painel-credential-box">
            <span className="painel-credential-label">Data de Criação</span>
            <p className="painel-credential-value font-mono font-normal">
              {instance.createdAt
                ? new Date(instance.createdAt).toLocaleString("pt-BR")
                : "-"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

