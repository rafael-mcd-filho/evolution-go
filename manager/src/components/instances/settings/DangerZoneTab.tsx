import React from "react";
import { ShieldAlert, Power, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";

export interface DangerZoneTabProps {
  isOnline: boolean;
  reconnecting: boolean;
  onReconnect: () => void;
  onOpenDisconnectModal: () => void;
  onOpenDeleteModal: () => void;
}

export function DangerZoneTab({
  isOnline,
  reconnecting,
  onReconnect,
  onOpenDisconnectModal,
  onOpenDeleteModal,
}: DangerZoneTabProps) {
  return (
    <div className="painel-settings-card border-rose-500/20 bg-rose-500/5">
      <div className="painel-settings-header border-rose-500/15">
        <div className="painel-settings-title !text-rose-600 dark:!text-rose-400">
          <ShieldAlert className="h-4 w-4" />
          <span>Zona de Perigo & Encerramento</span>
        </div>
      </div>
      <div className="painel-settings-body">
        <div className="painel-setting-danger-row flex-col sm:flex-row sm:items-center">
          <div>
            <h3 className="text-xs sm:text-sm font-semibold text-foreground">
              {isOnline ? "Desconectar Sessão do WhatsApp" : "Sessão Desconectada"}
            </h3>
            <p className="text-xs text-muted-foreground mt-1">
              {isOnline
                ? "Encerra o socket ativo e desvincula temporariamente o aparelho celular."
                : "A instância está offline. Você pode religar o socket ou gerar novo QR Code."}
            </p>
          </div>
          {isOnline ? (
            <Button
              variant="destructive"
              onClick={onOpenDisconnectModal}
              className="gap-2 cursor-pointer shrink-0 text-xs sm:text-sm h-10 px-5 rounded-xl font-semibold"
            >
              <Power className="h-4 w-4" />
              <span>Desconectar Sessão</span>
            </Button>
          ) : (
            <Button
              variant="outline"
              onClick={onReconnect}
              disabled={reconnecting}
              className="gap-2 border-emerald-500/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 cursor-pointer shrink-0 text-xs sm:text-sm h-10 px-5 rounded-xl font-semibold"
            >
              <RotateCcw className={`h-4 w-4 ${reconnecting ? "animate-spin" : ""}`} />
              <span>{reconnecting ? "Reconectando..." : "Reconectar Agora"}</span>
            </Button>
          )}
        </div>

        <div className="painel-setting-danger-row flex-col sm:flex-row sm:items-center">
          <div>
            <h3 className="text-xs sm:text-sm font-semibold text-rose-600 dark:text-rose-400">
              Excluir Instância Permanentemente
            </h3>
            <p className="text-xs text-muted-foreground mt-1">
              Esta ação é irreversível. Todos os dados, chaves e credenciais serão deletados do banco de dados.
            </p>
          </div>
          <Button
            variant="destructive"
            onClick={onOpenDeleteModal}
            className="gap-2 cursor-pointer shrink-0 text-xs sm:text-sm h-10 px-5 rounded-xl font-semibold bg-rose-600 hover:bg-rose-700"
          >
            <Trash2 className="h-4 w-4" />
            <span>Excluir Instância</span>
          </Button>
        </div>
      </div>
    </div>
  );
}

