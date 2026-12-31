import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Smartphone,
  RefreshCw,
  Search,
  Send,
  Terminal,
  RotateCcw,
  ExternalLink,
  Plus,
  X,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { InstanceAvatar } from "@/components/instances/InstanceAvatar";
import { getInstanceStatus } from "@/utils/instanceStatus";
import type { InstanceDTO } from "@/types/InstanceDTO";

export interface InstanceOverviewTableProps {
  id: string;
  instances: InstanceDTO[];
  loading: boolean;
  onRefresh: () => void;
  onQuickSend?: (instance: InstanceDTO) => void;
  onViewLogs?: (instance: InstanceDTO) => void;
  onReconnectAll?: () => Promise<void>;
  onOpenCreateModal?: () => void;
}

export function InstanceOverviewTable({
  id,
  instances,
  loading,
  onRefresh,
  onQuickSend,
  onViewLogs,
  onReconnectAll,
  onOpenCreateModal,
}: InstanceOverviewTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "connected" | "disconnected">("all");
  const [reconnectingAll, setReconnectingAll] = useState(false);

  const connectedCount = instances.filter((i) => getInstanceStatus(i).isOnline).length;
  const disconnectedCount = instances.filter((i) => getInstanceStatus(i).state === "disconnected").length;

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

  const handleReconnectAll = async () => {
    if (!onReconnectAll) return;
    setReconnectingAll(true);
    try {
      await onReconnectAll();
    } finally {
      setReconnectingAll(false);
    }
  };

  return (
    <Card id={id} className="rounded-xl border border-border bg-card shadow-xs">
      <CardHeader className="flex flex-col gap-3.5 pb-4 border-b border-border/60">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-primary/10 border border-primary/20">
              <Smartphone className="h-4 w-4 text-primary" />
            </div>
            <div>
              <CardTitle className="text-sm font-semibold text-foreground">
                Instâncias Ativas no WhatsApp
              </CardTitle>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {connectedCount} de {instances.length} instâncias conectadas e operacionais
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            {disconnectedCount > 0 && onReconnectAll && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleReconnectAll}
                disabled={reconnectingAll}
                className="h-8 text-xs gap-1.5 border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                title="Tentar reconectar todas as instâncias offline"
              >
                <RotateCcw className={`h-3.5 w-3.5 ${reconnectingAll ? "animate-spin" : ""}`} />
                <span>Reconectar Offline ({disconnectedCount})</span>
              </Button>
            )}

            <Button
              variant="ghost"
              size="sm"
              onClick={onRefresh}
              disabled={loading}
              className="h-8 w-8 p-0 cursor-pointer shrink-0 text-muted-foreground hover:text-foreground"
              title="Atualizar lista"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin text-primary" : ""}`} />
            </Button>

            <Link to="/manager/instances">
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs h-8 cursor-pointer shrink-0 border-border hover:bg-muted text-muted-foreground hover:text-foreground"
              >
                <span>Ver Todas</span>
                <ArrowRight className="h-3 w-3" />
              </Button>
            </Link>
          </div>
        </div>

        {/* Toolbar: Filtros de Status + Campo de Busca */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          {/* Abas de filtro tipo Segmented Control */}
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

          {/* Campo de Busca com posicionamento da lupa */}
          <div className="painel-search-container" style={{ maxWidth: "20rem" }}>
            <div className="painel-search-icon">
              <Search className="h-4 w-4" />
            </div>
            <input
              type="search"
              placeholder="Buscar por nome ou WhatsApp..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="painel-search-input"
              style={{ height: "2.35rem", fontSize: "0.75rem", paddingLeft: "2.75rem" }}
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                className="painel-search-clear"
                title="Limpar busca"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-4">
        {instances.length === 0 ? (
          <div className="py-10 text-center flex flex-col items-center justify-center space-y-3">
            <div className="h-10 w-10 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">Nenhuma instância cadastrada</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Crie sua primeira instância para conectar ao WhatsApp e começar os disparos.
              </p>
            </div>
            {onOpenCreateModal && (
              <Button size="sm" onClick={onOpenCreateModal} className="gap-1.5 cursor-pointer mt-1">
                <Plus className="h-3.5 w-3.5" />
                Criar Primeira Instância
              </Button>
            )}
          </div>
        ) : filteredInstances.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            Nenhuma instância encontrada para a busca &quot;{searchTerm}&quot;.
          </div>
        ) : (
          <>
            {/* Desktop & Tablet Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border/60 text-xs text-muted-foreground uppercase">
                  <tr>
                    <th className="py-3 px-3">Nome</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3">WhatsApp / JID</th>
                    <th className="py-3 px-3 text-right">Ações Rápidas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {filteredInstances.slice(0, 6).map((inst) => {
                    const statusInfo = getInstanceStatus(inst);
                    return (
                      <tr key={inst.id} className="hover:bg-muted/30 transition-colors">
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            <InstanceAvatar
                              src={inst.profilePicUrl}
                              alt={inst.profileName || inst.name}
                              size="sm"
                            />
                            <div className="min-w-0">
                              {inst.profileName && inst.profileName !== inst.name ? (
                                <>
                                  <div className="font-semibold text-foreground leading-tight truncate">
                                    {inst.profileName}
                                  </div>
                                  <div className="text-[11px] font-mono text-muted-foreground leading-tight truncate">
                                    {inst.name}
                                  </div>
                                </>
                              ) : (
                                <span className="font-medium text-foreground truncate">{inst.name}</span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3">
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
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-muted-foreground">
                          {inst.owner ? `+${inst.owner}` : "Não pareado"}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {onQuickSend && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => onQuickSend(inst)}
                                className="h-7 px-2 text-xs gap-1 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 cursor-pointer"
                                title="Testar disparo de mensagem"
                              >
                                <Send className="h-3 w-3" />
                                <span>Disparo</span>
                              </Button>
                            )}

                            {onViewLogs && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => onViewLogs(inst)}
                                className="h-7 px-2 text-xs gap-1 text-muted-foreground hover:text-foreground cursor-pointer"
                                title="Ver logs da instância"
                              >
                                <Terminal className="h-3 w-3" />
                                <span>Logs</span>
                              </Button>
                            )}

                            <Link to="/manager/instances">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                                title="Gerenciar no painel"
                              >
                                <ExternalLink className="h-3 w-3" />
                              </Button>
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List View (< md) */}
            <div className="block md:hidden space-y-3">
              {filteredInstances.slice(0, 6).map((inst) => {
                const statusInfo = getInstanceStatus(inst);
                return (
                  <div
                    key={inst.id}
                    className="p-3.5 rounded-lg border border-border bg-card shadow-2xs space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <InstanceAvatar
                          src={inst.profilePicUrl}
                          alt={inst.profileName || inst.name}
                          size="sm"
                        />
                        <div className="min-w-0">
                          {inst.profileName && inst.profileName !== inst.name ? (
                            <>
                              <div className="font-semibold text-sm text-foreground leading-tight truncate">
                                {inst.profileName}
                              </div>
                              <div className="text-[11px] font-mono text-muted-foreground leading-tight truncate">
                                {inst.name}
                              </div>
                            </>
                          ) : (
                            <span className="font-semibold text-sm text-foreground truncate">{inst.name}</span>
                          )}
                        </div>
                      </div>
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

                    <div className="text-xs text-muted-foreground font-mono flex items-center justify-between">
                      <span>WhatsApp:</span>
                      <span className="text-foreground">{inst.owner ? `+${inst.owner}` : "Não pareado"}</span>
                    </div>

                    <div className="flex items-center gap-1.5 pt-2 border-t border-border/60">
                      {onQuickSend && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onQuickSend(inst)}
                          className="flex-1 h-8 text-xs gap-1 border-emerald-500/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 cursor-pointer"
                        >
                          <Send className="h-3 w-3" />
                          Disparo
                        </Button>
                      )}

                      {onViewLogs && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onViewLogs(inst)}
                          className="flex-1 h-8 text-xs gap-1 text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          <Terminal className="h-3 w-3" />
                          Logs
                        </Button>
                      )}

                      <Link to="/manager/instances" className="flex-1">
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full h-8 text-xs gap-1 text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Gerenciar
                        </Button>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
