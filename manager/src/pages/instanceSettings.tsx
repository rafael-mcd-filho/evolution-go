import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Settings2,
  Webhook,
  Sliders,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import { useInstanceSettings } from "@/hooks/useInstanceSettings";
import { getInstanceStatus } from "@/utils/instanceStatus";
import { PageContainer } from "@/components/layout/PageContainer";
import { Button } from "@/components/ui/Button";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { InstanceAvatar } from "@/components/instances/InstanceAvatar";
import { GeneralSettingsTab } from "@/components/instances/settings/GeneralSettingsTab";
import { WebhookSettingsTab } from "@/components/instances/settings/WebhookSettingsTab";
import { BehaviorSettingsTab } from "@/components/instances/settings/BehaviorSettingsTab";
import { DangerZoneTab } from "@/components/instances/settings/DangerZoneTab";

export default function InstanceSettingsPage() {
  const { instanceId } = useParams<{ instanceId: string }>();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<"geral" | "webhooks" | "comportamento" | "perigo">("geral");
  const [isDisconnectModalOpen, setIsDisconnectModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  const {
    instance,
    loading,
    savingWebhook,
    savingAdvanced,
    reconnecting,
    actionLoading,
    feedback,
    setFeedback,
    webhookUrl,
    setWebhookUrl,
    selectedEvents,
    rabbitmqEnable,
    setRabbitmqEnable,
    websocketEnable,
    setWebsocketEnable,
    natsEnable,
    setNatsEnable,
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
    loadData,
    handleEventToggle,
    handleSaveWebhook,
    handleReconnect,
    handleSaveAdvanced,
    handleConfirmDisconnect,
    handleConfirmDelete,
  } = useInstanceSettings(instanceId, () => {
    setIsDeleteModalOpen(false);
    navigate("/manager/instances");
  });

  if (loading) {
    return (
      <PageContainer maxWidth="narrow">
        <div className="flex h-64 items-center justify-center p-8 text-center">
          <p className="text-muted-foreground text-sm font-medium">
            Carregando configurações da instância...
          </p>
        </div>
      </PageContainer>
    );
  }

  if (!instance) {
    return (
      <PageContainer maxWidth="narrow">
        <div className="flex h-64 flex-col items-center justify-center p-8 text-center space-y-4">
          <p className="text-muted-foreground text-sm">
            Instância não encontrada ou removida.
          </p>
          <Button onClick={() => navigate("/manager/instances")}>
            Voltar para Instâncias
          </Button>
        </div>
      </PageContainer>
    );
  }

  const statusInfo = getInstanceStatus(instance);

  return (
    <PageContainer maxWidth="narrow">
      {/* 1. Header com Botão Voltar, Título e Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3.5">
          <button
            onClick={() => navigate("/manager/instances")}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer transition-colors shrink-0 shadow-xs"
            title="Voltar para instâncias"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <InstanceAvatar
            src={instance.profilePicUrl}
            alt={instance.profileName || instance.name}
            size="md"
          />
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground font-heading">
                {instance.name}
              </h1>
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
            <p className="text-xs text-muted-foreground mt-1">
              Configurações operacionais, webhooks e comportamento do WhatsApp
            </p>
          </div>
        </div>

        <button
          onClick={() => loadData(false)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer transition-colors shrink-0 self-end sm:self-auto shadow-xs"
          title="Atualizar dados agora"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin text-primary" : ""}`} />
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl border border-primary/30 bg-primary/10 p-3.5 text-xs sm:text-sm text-primary flex items-center justify-between mb-6 shadow-sm">
          <span className="font-medium">{feedback}</span>
          <button
            onClick={() => setFeedback(null)}
            className="text-primary hover:underline text-xs font-semibold cursor-pointer ml-3 shrink-0"
          >
            Fechar
          </button>
        </div>
      )}

      {/* 2. Barra de Navegação Segmentada por Abas */}
      <div className="painel-settings-tabs">
        <button
          type="button"
          onClick={() => setActiveTab("geral")}
          className={`painel-settings-tab ${activeTab === "geral" ? "active" : ""}`}
        >
          <Settings2 className="h-4 w-4" />
          <span>Geral & Credenciais</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("webhooks")}
          className={`painel-settings-tab ${activeTab === "webhooks" ? "active" : ""}`}
        >
          <Webhook className="h-4 w-4" />
          <span>Webhooks & Eventos</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("comportamento")}
          className={`painel-settings-tab ${activeTab === "comportamento" ? "active" : ""}`}
        >
          <Sliders className="h-4 w-4" />
          <span>Comportamento & Chamadas</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("perigo")}
          className={`painel-settings-tab tab-danger ml-auto ${activeTab === "perigo" ? "active-danger" : ""}`}
        >
          <AlertTriangle className="h-4 w-4" />
          <span>Zona de Perigo</span>
        </button>
      </div>

      {/* 3. Conteúdo das Abas */}
      {activeTab === "geral" && <GeneralSettingsTab instance={instance} />}

      {activeTab === "webhooks" && (
        <WebhookSettingsTab
          webhookUrl={webhookUrl}
          setWebhookUrl={setWebhookUrl}
          selectedEvents={selectedEvents}
          onEventToggle={handleEventToggle}
          rabbitmqEnable={rabbitmqEnable}
          setRabbitmqEnable={setRabbitmqEnable}
          websocketEnable={websocketEnable}
          setWebsocketEnable={setWebsocketEnable}
          natsEnable={natsEnable}
          setNatsEnable={setNatsEnable}
          savingWebhook={savingWebhook}
          onSubmit={handleSaveWebhook}
        />
      )}

      {activeTab === "comportamento" && (
        <BehaviorSettingsTab
          alwaysOnline={alwaysOnline}
          setAlwaysOnline={setAlwaysOnline}
          rejectCall={rejectCall}
          setRejectCall={setRejectCall}
          msgRejectCall={msgRejectCall}
          setMsgRejectCall={setMsgRejectCall}
          readMessages={readMessages}
          setReadMessages={setReadMessages}
          ignoreGroups={ignoreGroups}
          setIgnoreGroups={setIgnoreGroups}
          ignoreStatus={ignoreStatus}
          setIgnoreStatus={setIgnoreStatus}
          savingAdvanced={savingAdvanced}
          onSubmit={handleSaveAdvanced}
        />
      )}

      {activeTab === "perigo" && (
        <DangerZoneTab
          isOnline={Boolean(statusInfo?.isOnline)}
          reconnecting={reconnecting}
          onReconnect={handleReconnect}
          onOpenDisconnectModal={() => setIsDisconnectModalOpen(true)}
          onOpenDeleteModal={() => setIsDeleteModalOpen(true)}
        />
      )}

      {/* Modais de Confirmação */}
      <ConfirmModal
        isOpen={isDisconnectModalOpen}
        onClose={() => setIsDisconnectModalOpen(false)}
        onConfirm={async () => {
          const ok = await handleConfirmDisconnect();
          if (ok) setIsDisconnectModalOpen(false);
        }}
        title="Desconectar Instância"
        description={
          <>
            Você está prestes a desconectar a sessão do WhatsApp da instância{" "}
            <strong className="text-foreground font-semibold">{instance.name}</strong>.
          </>
        }
        confirmText="Desconectar"
        cancelText="Cancelar"
        variant="warning"
        loading={actionLoading}
      />

      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Remover Instância"
        description={
          <>
            Você está prestes a remover a instância{" "}
            <strong className="text-red-500 font-semibold">{instance.name}</strong>. Esta ação é irreversível.
          </>
        }
        requireTextMatch={instance.name}
        confirmText="Remover Instância"
        cancelText="Cancelar"
        variant="destructive"
        loading={actionLoading}
      />
    </PageContainer>
  );
}
