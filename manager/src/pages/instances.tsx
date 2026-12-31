import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Search, Smartphone, RefreshCw, X } from "lucide-react";
import { useInstances } from "@/hooks/useInstances";
import { useLiveLogs } from "@/contexts/LiveLogsContext";
import { PageContainer } from "@/components/layout/PageContainer";
import { Button } from "@/components/ui/Button";
import { InstanceCard } from "@/components/instances/InstanceCard";
import { CreateInstanceModal } from "@/components/instances/CreateInstanceModal";
import { QrCodeModal } from "@/components/instances/QrCodeModal";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { getInstanceStatus } from "@/utils/instanceStatus";
import type { InstanceDTO, CreateInstancePayload } from "@/types/InstanceDTO";

export default function InstancesPage() {
  const navigate = useNavigate();
  const {
    instances,
    loading,
    fetchInstances,
    createInstance,
    connectInstance,
    disconnectInstance,
    deleteInstance,
    getQrCode,
  } = useInstances(3000);

  const { openLogs } = useLiveLogs();

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "connected" | "disconnected">("all");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedInstance, setSelectedInstance] = useState<InstanceDTO | null>(null);
  const [qrCodeBase64, setQrCodeBase64] = useState<string | undefined>(undefined);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [qrLoading, setQrLoading] = useState(false);

  // Estados para modais de confirmação
  const [instanceToDelete, setInstanceToDelete] = useState<InstanceDTO | null>(null);
  const [instanceToDisconnect, setInstanceToDisconnect] = useState<InstanceDTO | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const connectedCount = instances.filter((i) => getInstanceStatus(i).isOnline).length;
  const disconnectedCount = instances.filter((i) => getInstanceStatus(i).state === "disconnected").length;

  // Monitora em tempo real se a instância selecionada no modal conectou
  const activeSelectedInstance = selectedInstance
    ? instances.find((i) => i.id === selectedInstance.id || i.name === selectedInstance.name)
    : null;

  const isModalConnected = Boolean(
    activeSelectedInstance?.connected || activeSelectedInstance?.status === "open"
  );

  // Polling rápido (2s) enquanto o modal do QR code estiver aberto aguardando conexão
  useEffect(() => {
    if (!isQrModalOpen || isModalConnected) return;

    const timer = setInterval(() => {
      fetchInstances(true);
    }, 2000);

    return () => clearInterval(timer);
  }, [isQrModalOpen, isModalConnected, fetchInstances]);

  // Quando detectar que conectou com sucesso, fecha após 1.8s
  useEffect(() => {
    if (isQrModalOpen && isModalConnected) {
      const closeTimer = setTimeout(() => {
        setIsQrModalOpen(false);
        setSelectedInstance(null);
        setQrCodeBase64(undefined);
      }, 1800);
      return () => clearTimeout(closeTimer);
    }
  }, [isQrModalOpen, isModalConnected]);

  // Sincroniza QR Code recebido em tempo real via WebSocket
  useEffect(() => {
    if (isQrModalOpen && !isModalConnected && activeSelectedInstance?.qrcode?.base64) {
      const rawQr = activeSelectedInstance.qrcode.base64.split("|")[0];
      if (rawQr) {
        setQrCodeBase64(rawQr);
        setQrLoading(false);
      }
    }
  }, [isQrModalOpen, isModalConnected, activeSelectedInstance?.qrcode?.base64]);

  const filteredInstances = instances.filter((inst) => {
    const status = getInstanceStatus(inst);
    if (statusFilter === "connected" && !status.isOnline) return false;
    if (statusFilter === "disconnected" && status.state !== "disconnected") return false;

    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    const nameMatch = inst.name.toLowerCase().includes(term);
    const ownerMatch = (inst.owner || "").toLowerCase().includes(term);
    return nameMatch || ownerMatch;
  });

  const handleConnect = async (instance: InstanceDTO) => {
    setSelectedInstance(instance);
    setIsQrModalOpen(true);
    setQrLoading(true);
    try {
      await connectInstance(instance.apikey);
      let qr = "";
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          qr = await getQrCode(instance.apikey);
          if (qr) break;
        } catch (_) {
          await new Promise((r) => setTimeout(r, 1200));
        }
      }
      setQrCodeBase64(qr);
    } catch (e) {
      console.error("Erro ao conectar instância:", e);
    } finally {
      setQrLoading(false);
    }
  };

  const handleRefreshQr = async () => {
    if (!selectedInstance) return;
    setQrLoading(true);
    try {
      const qr = await getQrCode(selectedInstance.apikey);
      setQrCodeBase64(qr);
    } catch (e) {
      console.error("Erro ao atualizar QR Code:", e);
    } finally {
      setQrLoading(false);
    }
  };

  const handleConfirmDisconnect = async () => {
    if (!instanceToDisconnect) return;
    setActionLoading(true);
    try {
      await disconnectInstance(instanceToDisconnect.apikey);
      setInstanceToDisconnect(null);
    } catch (e) {
      console.error("Erro ao desconectar instância:", e);
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!instanceToDelete) return;
    setActionLoading(true);
    try {
      await deleteInstance(instanceToDelete.id);
      setInstanceToDelete(null);
    } catch (e) {
      console.error("Erro ao excluir instância:", e);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <PageContainer>
      {/* 1. Page Header com Estatísticas Rápidas e Botão Criar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-2xl font-bold tracking-tight text-foreground font-heading">
              Instâncias WhatsApp
            </h1>
            <span className="text-xs font-mono font-semibold px-2.5 py-0.5 rounded-full bg-card text-muted-foreground border border-border">
              {instances.length}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Gerencie suas conexões de WhatsApp, escaneie QR Codes e configure webhooks.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchInstances()}
            disabled={loading}
            className="h-9 px-3 gap-1.5 border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
            title="Atualizar lista de instâncias"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin text-primary" : ""}`} />
            <span className="hidden sm:inline text-xs">Atualizar</span>
          </Button>

          <Button
            onClick={() => setIsCreateOpen(true)}
            className="h-9 px-4 gap-2 bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-semibold cursor-pointer shadow-sm"
          >
            <Plus className="h-4 w-4" />
            <span>Nova Instância</span>
          </Button>
        </div>
      </div>

      {/* 2. Barra de Filtros Segmentada & Busca Inteligente */}
      <div className="painel-filter-bar">
        {/* Filtros de Status Segmentados */}
        <div className="painel-filter-pills">
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            className={`painel-filter-btn ${
              statusFilter === "all" ? "active-all" : ""
            }`}
          >
            Todas ({instances.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("connected")}
            className={`painel-filter-btn ${
              statusFilter === "connected" ? "active-online" : ""
            }`}
          >
            <span className="painel-status-dot dot-connected" />
            Online ({connectedCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("disconnected")}
            className={`painel-filter-btn ${
              statusFilter === "disconnected" ? "active-offline" : ""
            }`}
          >
            <span className="painel-status-dot dot-disconnected" />
            Offline ({disconnectedCount})
          </button>
        </div>

        {/* Input de Busca com Posicionamento Matemático da Lupa */}
        <div className="painel-search-container">
          <div className="painel-search-icon">
            <Search className="h-4 w-4" />
          </div>
          <input
            type="search"
            placeholder="Buscar instâncias por nome ou WhatsApp..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="painel-search-input"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm("")}
              className="painel-search-clear"
              title="Limpar busca"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* 3. Grid de Instâncias ou Estado Vazio */}
      {instances.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 text-center border border-dashed border-border bg-card rounded-2xl min-h-[340px]">
          <div className="h-14 w-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary mb-4 shadow-sm">
            <Smartphone className="h-7 w-7" />
          </div>
          <h3 className="text-lg font-semibold text-foreground font-heading mb-1.5">
            Nenhuma instância cadastrada
          </h3>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-md mb-5">
            Crie sua primeira instância para conectar uma conta do WhatsApp e usufruir de todas as APIs disponíveis.
          </p>
          <Button
            onClick={() => setIsCreateOpen(true)}
            className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer h-9 px-4 font-semibold"
          >
            <Plus className="h-4 w-4" />
            <span>Criar Primeira Instância</span>
          </Button>
        </div>
      ) : filteredInstances.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-10 text-center border border-dashed border-border bg-card rounded-2xl min-h-[260px]">
          <Search className="h-8 w-8 text-muted-foreground mb-2" />
          <h3 className="text-base font-semibold text-foreground">
            Nenhuma instância encontrada
          </h3>
          <p className="text-xs text-muted-foreground mt-1 mb-4">
            Nenhum resultado corresponde ao filtro atual ou à busca &quot;{searchTerm}&quot;.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSearchTerm("");
              setStatusFilter("all");
            }}
            className="text-xs h-8 cursor-pointer border-border"
          >
            Limpar Filtros
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredInstances.map((instance) => (
            <InstanceCard
              key={instance.id || instance.name}
              instance={instance}
              onConnect={handleConnect}
              onDisconnect={(inst) => setInstanceToDisconnect(inst)}
              onDelete={(inst) => setInstanceToDelete(inst)}
              onSettings={(inst) => navigate(`/manager/instances/${inst.id}/settings`)}
              loadingAction={loading}
            />
          ))}
        </div>
      )}

      {/* Modal Criar Instância */}
      <CreateInstanceModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSubmit={async (payload: CreateInstancePayload) => {
          await createInstance(payload);
        }}
      />

      {/* Modal QR Code */}
      <QrCodeModal
        isOpen={isQrModalOpen}
        onClose={() => {
          setIsQrModalOpen(false);
          setSelectedInstance(null);
          setQrCodeBase64(undefined);
        }}
        instanceName={selectedInstance?.name || "Instância"}
        qrCodeBase64={qrCodeBase64 || selectedInstance?.qrcode?.base64}
        onRefreshQr={handleRefreshQr}
        loading={qrLoading}
        isConnected={isModalConnected}
      />

      {/* Modal Confirmar Desconexão */}
      <ConfirmModal
        isOpen={Boolean(instanceToDisconnect)}
        onClose={() => setInstanceToDisconnect(null)}
        onConfirm={handleConfirmDisconnect}
        title="Desconectar Instância"
        description={
          <>
            Você está prestes a desconectar a sessão do WhatsApp da instância{" "}
            <strong className="text-foreground font-semibold">
              {instanceToDisconnect?.name}
            </strong>
            .
          </>
        }
        confirmText="Desconectar"
        cancelText="Cancelar"
        variant="warning"
        loading={actionLoading}
      />

      {/* Modal Confirmar Exclusão com Digitação de Nome */}
      <ConfirmModal
        isOpen={Boolean(instanceToDelete)}
        onClose={() => setInstanceToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Remover Instância"
        description={
          <>
            Você está prestes a remover a instância{" "}
            <strong className="text-red-500 font-semibold">
              {instanceToDelete?.name}
            </strong>
            . Esta ação é irreversível e excluirá todos os dados e credenciais associadas.
          </>
        }
        requireTextMatch={instanceToDelete?.name || ""}
        confirmText="Remover Instância"
        cancelText="Cancelar"
        variant="destructive"
        loading={actionLoading}
      />
    </PageContainer>
  );
}
