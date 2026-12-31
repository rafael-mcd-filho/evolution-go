import React, { useState } from "react";
import { QrCode, Power, Trash2, Settings, Copy, Check } from "lucide-react";
import { maskApiKey } from "@/utils/maskApiKey";
import { getInstanceStatus } from "@/utils/instanceStatus";
import { InstanceAvatar } from "@/components/instances/InstanceAvatar";
import type { InstanceDTO } from "@/types/InstanceDTO";

export interface InstanceCardProps {
  instance: InstanceDTO;
  onConnect: (instance: InstanceDTO) => void;
  onDisconnect: (instance: InstanceDTO) => void;
  onSettings?: (instance: InstanceDTO) => void;
  onForceReconnect?: (instance: InstanceDTO) => void;
  onDelete: (instance: InstanceDTO) => void;
  loadingAction?: boolean;
}

function formatPhone(phone?: string): string {
  if (!phone) return "-";
  const withoutJid = phone.split("@")[0].replace(/\D/g, "");
  if (withoutJid.startsWith("55") && (withoutJid.length === 12 || withoutJid.length === 13)) {
    const ddd = withoutJid.slice(2, 4);
    const rest = withoutJid.slice(4);
    if (rest.length === 9) {
      return `+55 (${ddd}) ${rest.slice(0, 5)}-${rest.slice(5)}`;
    }
    return `+55 (${ddd}) ${rest.slice(0, 4)}-${rest.slice(4)}`;
  }
  return withoutJid ? `+${withoutJid}` : "-";
}

export function InstanceCard({
  instance,
  onConnect,
  onDisconnect,
  onSettings,
  onDelete,
  loadingAction,
}: InstanceCardProps) {
  const [copied, setCopied] = useState(false);
  const statusInfo = getInstanceStatus(instance);
  const isConnected = statusInfo.isOnline;

  const handleCopyToken = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!instance.apikey) return;
    navigator.clipboard.writeText(instance.apikey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="painel-card">
      {/* 1. Top Section: Avatar + Name + Status Badge (Tutorial layout) */}
      <div>
        <div className="painel-card-header">
          <InstanceAvatar
            src={instance.profilePicUrl}
            alt={instance.profileName || instance.name}
            size="lg"
          />

          <div className="painel-card-info">
            <h3 className="painel-card-title">
              {instance.profileName || instance.name}
            </h3>
            <p className="painel-card-subtitle">{instance.name}</p>
          </div>

          <div className="shrink-0">
            <span
              className={`painel-status-badge ${
                statusInfo.state === "connected"
                  ? "status-connected"
                  : statusInfo.state === "connecting"
                  ? "status-connecting"
                  : "status-disconnected"
              }`}
            >
              <span
                className={`painel-status-dot ${
                  statusInfo.state === "connected"
                    ? "dot-connected"
                    : statusInfo.state === "connecting"
                    ? "dot-connecting"
                    : "dot-disconnected"
                }`}
              />
              {statusInfo.label}
            </span>
          </div>
        </div>

        {/* 2. Middle Section: Metadata Details */}
        <div className="painel-card-body">
          <div className="painel-card-row">
            <span className="painel-card-label">Status</span>
            <span
              className={`painel-raw-status ${
                statusInfo.rawStatus === "open"
                  ? "raw-open"
                  : statusInfo.rawStatus === "connecting"
                  ? "raw-connecting"
                  : "raw-close"
              }`}
            >
              {statusInfo.rawStatus}
            </span>
          </div>

          <div className="painel-card-row">
            <span className="painel-card-label">WhatsApp / Número</span>
            <span className="painel-card-value">
              {formatPhone(instance.owner)}
            </span>
          </div>

          <div className="painel-card-row">
            <span className="painel-card-label">Token da Instância</span>
            <div className="painel-token-badge">
              <span className="painel-token-text">
                {maskApiKey(instance.apikey)}
              </span>
              <button
                type="button"
                onClick={handleCopyToken}
                className="painel-copy-btn"
                title={copied ? "Copiado!" : "Copiar Token"}
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Bottom Action Bar: Always visible (Tutorial layout) */}
      <div className="painel-card-actions">
        {!isConnected ? (
          <button
            type="button"
            className="painel-action-connect"
            onClick={() => onConnect(instance)}
            disabled={loadingAction}
          >
            <QrCode className="h-4 w-4 shrink-0" />
            <span>Conectar</span>
          </button>
        ) : (
          <button
            type="button"
            className="painel-action-disconnect"
            onClick={() => onDisconnect(instance)}
            disabled={loadingAction}
          >
            <Power className="h-4 w-4 shrink-0" />
            <span>Desconectar</span>
          </button>
        )}

        <div className="painel-action-divider" />

        {onSettings && (
          <>
            <button
              type="button"
              className="painel-action-settings"
              onClick={() => onSettings(instance)}
              title="Configurações da instância"
              disabled={loadingAction}
            >
              <Settings className="h-4 w-4" />
            </button>
            <div className="painel-action-divider" />
          </>
        )}

        <button
          type="button"
          className="painel-action-delete"
          onClick={() => onDelete(instance)}
          title="Excluir instância"
          disabled={loadingAction}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
