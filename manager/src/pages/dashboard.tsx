import React, { useState } from "react";
import { Smartphone, Activity, AlertTriangle, Percent, Plus, Send, Terminal } from "lucide-react";
import { useInstances } from "@/hooks/useInstances";
import { useAuth } from "@/hooks/useAuth";
import { PageContainer } from "@/components/layout/PageContainer";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { SystemStatusCard } from "@/components/dashboard/SystemStatusCard";
import { QuickActionsCard } from "@/components/dashboard/QuickActionsCard";
import { InstanceOverviewTable } from "@/components/dashboard/InstanceOverviewTable";
import { CreateInstanceModal } from "@/components/instances/CreateInstanceModal";
import { QuickSendModal } from "@/components/dashboard/QuickSendModal";
import { useLiveLogs } from "@/contexts/LiveLogsContext";
import { Button } from "@/components/ui/Button";
import { instancesService } from "@/services/instancesService";
import { getInstanceStatus } from "@/utils/instanceStatus";
import type { CreateInstancePayload, InstanceDTO } from "@/types/InstanceDTO";

export default function DashboardPage() {
  const { instances, loading, fetchInstances, createInstance } = useInstances(10000);
  const { apiKey, apiUrl } = useAuth();
  const { openLogs } = useLiveLogs();

  // Modais
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isQuickSendOpen, setIsQuickSendOpen] = useState(false);
  const [quickSendPreselectedId, setQuickSendPreselectedId] = useState<string | undefined>(undefined);

  const totalInstances = instances.length;
  const connectedCount = instances.filter((i) => getInstanceStatus(i).isOnline).length;
  const connectingCount = instances.filter((i) => getInstanceStatus(i).isConnecting).length;
  const disconnectedCount = instances.filter((i) => getInstanceStatus(i).state === "disconnected").length;
  const connectionRate =
    totalInstances > 0 ? Math.round((connectedCount / totalInstances) * 100) : 0;

  const handleOpenQuickSend = (instance?: InstanceDTO) => {
    setQuickSendPreselectedId(instance ? instance.id : undefined);
    setIsQuickSendOpen(true);
  };

  const handleOpenLogs = (instance: InstanceDTO) => {
    openLogs(instance);
  };

  const handleReconnectAll = async () => {
    const disconnected = instances.filter((i) => getInstanceStatus(i).state === "disconnected");
    const tokens = disconnected.map((i) => i.apikey).filter(Boolean);
    if (tokens.length > 0) {
      await instancesService.reconnectAll(tokens);
      await fetchInstances();
    }
  };

  return (
    <PageContainer>
      {/* 1. Hero Analytics Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-sm mb-6">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                Painel API
              </span>
              <span className="text-xs text-muted-foreground">•</span>
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
                Cluster Operacional
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground font-heading">
              Visão Geral do Sistema
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1 max-w-xl">
              Monitore suas instâncias de WhatsApp, verifique a telemetria do servidor e teste requisições em tempo real.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0">
            {instances.length > 0 && (
              <Button
                variant="outline"
                onClick={() => openLogs(instances[0])}
                className="gap-2 border-border bg-muted/40 text-foreground hover:bg-muted cursor-pointer text-xs sm:text-sm h-9 px-3.5"
                title="Abrir console flutuante de logs em tempo real"
              >
                <Terminal className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400" />
                <span>Console de Logs</span>
              </Button>
            )}

            <Button
              variant="outline"
              onClick={() => handleOpenQuickSend()}
              className="gap-2 border-emerald-500/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 cursor-pointer text-xs sm:text-sm h-9 px-3.5"
            >
              <Send className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Disparo de Teste</span>
            </Button>

            <Button
              onClick={() => setIsCreateOpen(true)}
              className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer text-xs sm:text-sm h-9 px-4 shadow-sm font-semibold"
            >
              <Plus className="h-4 w-4" />
              <span>Nova Instância</span>
            </Button>
          </div>
        </div>
      </div>

      {/* 2. KPI Metric Cards: 2 cols on mobile, 4 cols on desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <MetricCard
          id="kpi-total-instances"
          title="Total de Instâncias"
          value={totalInstances}
          subtitle="Instâncias cadastradas"
          icon={Smartphone}
          iconColor="text-brand"
          accentBorderColor="#1C87C1"
        />

        <MetricCard
          id="kpi-connected-instances"
          title="Instâncias Online"
          value={connectedCount}
          subtitle="Sessões WhatsApp ativas"
          icon={Activity}
          iconColor="text-emerald-600 dark:text-emerald-400"
          accentBorderColor="#22c55e"
          pulse={connectedCount > 0}
        />

        <MetricCard
          id="kpi-disconnected-instances"
          title="Desconectadas"
          value={disconnectedCount}
          subtitle={connectingCount > 0 ? `${connectingCount} em conexão...` : "Requerem conexão"}
          icon={AlertTriangle}
          iconColor={disconnectedCount > 0 ? "text-rose-600 dark:text-rose-400" : "text-muted-foreground"}
          accentBorderColor={disconnectedCount > 0 ? "#ef4444" : undefined}
        />

        <MetricCard
          id="kpi-connection-rate"
          title="Taxa de Conexão"
          value={`${connectionRate}%`}
          subtitle="Disponibilidade global"
          icon={Percent}
          iconColor="text-purple-600 dark:text-purple-400"
          accentBorderColor="#a855f7"
        />
      </div>

      {/* 3. Grid: Saúde do Servidor & Credenciais da API */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2 mb-6">
        <SystemStatusCard id="card-server-status" isOnline={true} />
        <QuickActionsCard
          id="card-quick-actions"
          apiKey={apiKey || ""}
          apiUrl={apiUrl || ""}
        />
      </div>

      {/* 4. Tabela Geral de Instâncias com Filtros e Ações Rápidas */}
      <InstanceOverviewTable
        id="card-instance-overview"
        instances={instances}
        loading={loading}
        onRefresh={() => fetchInstances()}
        onQuickSend={(inst) => handleOpenQuickSend(inst)}
        onViewLogs={(inst) => handleOpenLogs(inst)}
        onReconnectAll={handleReconnectAll}
        onOpenCreateModal={() => setIsCreateOpen(true)}
      />

      {/* Modal Nova Instância */}
      <CreateInstanceModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSubmit={async (payload: CreateInstancePayload) => {
          await createInstance(payload);
        }}
      />

      {/* Modal Disparo Rápido de Teste */}
      <QuickSendModal
        isOpen={isQuickSendOpen}
        onClose={() => setIsQuickSendOpen(false)}
        instances={instances}
        preselectedInstanceId={quickSendPreselectedId}
      />
    </PageContainer>
  );
}
