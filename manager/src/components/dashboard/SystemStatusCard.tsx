import React from "react";
import { Server, Database, Clock, Cpu, RefreshCw, Activity } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useServerHealth, formatServerUptime } from "@/hooks/useServerHealth";

export interface SystemStatusCardProps {
  id: string;
  isOnline: boolean;
}

export function SystemStatusCard({ id, isOnline: initialOnline }: SystemStatusCardProps) {
  const {
    isOnline,
    isDbActive,
    latency,
    version,
    uptimeSeconds,
    memoryAllocMb,
    goroutines,
    testing,
    checkPing,
  } = useServerHealth(initialOnline);

  const getLatencyBadge = () => {
    if (!isOnline) {
      return <Badge variant="destructive">Offline</Badge>;
    }
    if (!isDbActive) {
      return (
        <Badge variant="destructive" className="gap-1 font-mono text-[11px]">
          <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse" />
          DB Offline
        </Badge>
      );
    }
    if (latency === null) {
      return <Badge variant="success">Online</Badge>;
    }
    if (latency < 100) {
      return (
        <Badge variant="success" className="gap-1 font-mono text-[11px]">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
          {latency}ms • Excelente
        </Badge>
      );
    }
    if (latency < 300) {
      return (
        <Badge variant="outline" className="gap-1 font-mono text-[11px] text-amber-600 dark:text-amber-400 border-amber-500/40">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500 dark:bg-amber-400" />
          {latency}ms • Normal
        </Badge>
      );
    }
    return (
      <Badge variant="destructive" className="gap-1 font-mono text-[11px]">
        {latency}ms • Lento
      </Badge>
    );
  };

  return (
    <Card id={id} className="rounded-xl border border-border bg-card shadow-xs">
      <CardHeader className="pb-3 border-b border-border/60">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Server className="h-4 w-4 text-primary" />
            <span>Saúde do Servidor & Telemetria</span>
          </CardTitle>
          <div className="flex items-center gap-2">
            {getLatencyBadge()}
            <Button
              variant="ghost"
              size="sm"
              onClick={checkPing}
              disabled={testing}
              className="h-7 w-7 p-0 cursor-pointer text-muted-foreground hover:text-foreground"
              title="Testar latência agora"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${testing ? "animate-spin text-primary" : "text-muted-foreground"}`} />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 pt-3.5 text-xs">
        {/* 1. Versão */}
        <div className="flex items-center justify-between py-1.5 border-b border-border/40">
          <span className="text-muted-foreground flex items-center gap-2">
            <Cpu className="h-3.5 w-3.5 text-muted-foreground" />
            Versão Engine
          </span>
          <span className="font-medium text-foreground font-mono">Painel API ({version})</span>
        </div>

        {/* 2. Banco de Dados */}
        <div className="flex items-center justify-between py-1.5 border-b border-border/40">
          <span className="text-muted-foreground flex items-center gap-2">
            <Database className="h-3.5 w-3.5 text-muted-foreground" />
            PostgreSQL / Storage
          </span>
          <span
            className={`font-semibold flex items-center gap-1.5 font-mono text-[11px] ${
              isOnline && isDbActive
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isOnline && isDbActive ? "bg-emerald-500 dark:bg-emerald-400 animate-pulse" : "bg-rose-500"
              }`}
            />
            {isOnline && isDbActive ? "Conectado" : "Offline"}
          </span>
        </div>

        {/* 3. Consumo de Recursos (RAM / Goroutines) */}
        <div className="flex items-center justify-between py-1.5 border-b border-border/40">
          <span className="text-muted-foreground flex items-center gap-2">
            <Activity className="h-3.5 w-3.5 text-muted-foreground" />
            Memória RAM / Rotinas
          </span>
          <span className="font-mono text-[11px] font-semibold text-foreground">
            {isOnline && memoryAllocMb !== null
              ? `${memoryAllocMb.toFixed(1)} MB${goroutines !== null ? ` • ${goroutines} goroutines` : ""}`
              : isOnline
              ? "Calculando..."
              : "Offline"}
          </span>
        </div>

        {/* 4. Tempo Online */}
        <div className="flex items-center justify-between py-1.5">
          <span className="text-muted-foreground flex items-center gap-2">
            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
            Uptime
          </span>
          <span className="font-mono text-xs font-semibold text-foreground">
            {isOnline ? formatServerUptime(uptimeSeconds) : "Offline"}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
