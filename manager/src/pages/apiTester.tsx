import React, { useState, useEffect } from "react";
import {
  Play,
  Send,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Terminal,
  Clock,
  RefreshCw,
  FolderOpen,
  Sparkles,
  Smartphone,
  MessageSquare,
  Activity,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { PageContainer } from "@/components/layout/PageContainer";
import { apiClient } from "@/services/apiClient";
import { useInstances } from "@/hooks/useInstances";

interface PresetItem {
  id: string;
  category: "servidor" | "instancia" | "mensagens";
  label: string;
  method: "GET" | "POST" | "PUT" | "DELETE";
  endpoint: string;
  requiresInstance: boolean;
  body: string;
}

const PRESETS: PresetItem[] = [
  {
    id: "server-ok",
    category: "servidor",
    label: "Status do Servidor",
    method: "GET",
    endpoint: "/server/ok",
    requiresInstance: false,
    body: "",
  },
  {
    id: "health",
    category: "servidor",
    label: "Health Check Completo",
    method: "GET",
    endpoint: "/health",
    requiresInstance: false,
    body: "",
  },
  {
    id: "instance-all",
    category: "servidor",
    label: "Listar Todas Instâncias",
    method: "GET",
    endpoint: "/instance/all",
    requiresInstance: false,
    body: "",
  },
  {
    id: "instance-status",
    category: "instancia",
    label: "Status da Instância",
    method: "GET",
    endpoint: "/instance/status",
    requiresInstance: true,
    body: "",
  },
  {
    id: "instance-qr",
    category: "instancia",
    label: "Obter QR Code",
    method: "GET",
    endpoint: "/instance/qr",
    requiresInstance: true,
    body: "",
  },
  {
    id: "instance-connect",
    category: "instancia",
    label: "Conectar Instância",
    method: "POST",
    endpoint: "/instance/connect",
    requiresInstance: true,
    body: JSON.stringify(
      {
        subscribe: ["MESSAGE", "SEND_MESSAGE", "CONNECTION"],
      },
      null,
      2
    ),
  },
  {
    id: "instance-disconnect",
    category: "instancia",
    label: "Desconectar Sessão",
    method: "POST",
    endpoint: "/instance/disconnect",
    requiresInstance: true,
    body: "",
  },
  {
    id: "send-text",
    category: "mensagens",
    label: "Enviar Mensagem de Texto",
    method: "POST",
    endpoint: "/send/text",
    requiresInstance: true,
    body: JSON.stringify(
      {
        number: "5511999999999",
        text: "Olá! Mensagem de teste enviada via Painel API.",
      },
      null,
      2
    ),
  },
];

export default function ApiTesterPage() {
  const { instances } = useInstances(0);
  const [activePresetId, setActivePresetId] = useState<string>("server-ok");
  const [method, setMethod] = useState<"GET" | "POST" | "PUT" | "DELETE">("GET");
  const [endpoint, setEndpoint] = useState("/server/ok");
  const [selectedToken, setSelectedToken] = useState("");
  const [requestBody, setRequestBody] = useState("");
  const [responseStatus, setResponseStatus] = useState<number | null>(null);
  const [responseData, setResponseData] = useState<string | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  // Auto-preencher token quando selecionar uma instância
  useEffect(() => {
    if (!selectedToken && instances.length > 0) {
      setSelectedToken(instances[0].apikey);
    }
  }, [instances, selectedToken]);

  const handleApplyPreset = (preset: PresetItem) => {
    setActivePresetId(preset.id);
    setMethod(preset.method);
    setEndpoint(preset.endpoint);
    setRequestBody(preset.body);
    if (preset.requiresInstance && !selectedToken && instances.length > 0) {
      setSelectedToken(instances[0].apikey);
    }
  };

  const handleExecute = async () => {
    const cleanEndpoint = endpoint.trim().startsWith("/") ? endpoint.trim() : `/${endpoint.trim()}`;

    let payload: any = {};
    if (["POST", "PUT"].includes(method) && requestBody.trim()) {
      try {
        payload = JSON.parse(requestBody);
      } catch (parseErr: any) {
        setResponseStatus(400);
        setLatencyMs(0);
        setResponseData(
          JSON.stringify(
            {
              error: "JSON inválido no corpo da requisição",
              detalhes: parseErr?.message || "Verifique a formatação do JSON digitado.",
            },
            null,
            2
          )
        );
        return;
      }
    }

    setLoading(true);
    setResponseStatus(null);
    setResponseData(null);
    setLatencyMs(null);
    const start = performance.now();

    try {
      const headers: Record<string, string> = {};
      if (selectedToken) {
        headers["apikey"] = selectedToken;
      }

      let res;
      if (method === "GET") {
        res = await apiClient.get(cleanEndpoint, { headers });
      } else if (method === "POST") {
        res = await apiClient.post(cleanEndpoint, payload, { headers });
      } else if (method === "PUT") {
        res = await apiClient.put(cleanEndpoint, payload, { headers });
      } else {
        res = await apiClient.delete(cleanEndpoint, { headers });
      }
      setLatencyMs(Math.round(performance.now() - start));
      setResponseStatus(res.status);
      setResponseData(JSON.stringify(res.data, null, 2));
    } catch (err: any) {
      setLatencyMs(Math.round(performance.now() - start));
      setResponseStatus(err?.response?.status || 500);
      setResponseData(
        JSON.stringify(err?.response?.data || { error: err?.message }, null, 2)
      );
    } finally {
      setLoading(false);
    }
  };

  const handleFormatJson = () => {
    if (!requestBody.trim()) return;
    try {
      const parsed = JSON.parse(requestBody);
      setRequestBody(JSON.stringify(parsed, null, 2));
    } catch {
      // ignore parse errors
    }
  };

  const handleCopyResponse = () => {
    if (!responseData) return;
    navigator.clipboard.writeText(responseData);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Keyboard shortcut: Cmd+Enter or Ctrl+Enter to execute
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        handleExecute();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [method, endpoint, requestBody, selectedToken]);

  return (
    <PageContainer>
      {/* 1. Header com Título e Descrição */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-2xl font-bold tracking-tight text-foreground font-heading">
              API Tester
            </h1>
            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
              Console Interativo
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Dispare chamadas HTTP em tempo real contra o motor Evolution Go com autenticação automática por instância.
          </p>
        </div>
      </div>

      {/* 2. Grid de 3 Colunas no Desktop: Presets à esquerda, Builder e Console à direita */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Coluna Esquerda: Presets de Rotas Organizados por Categoria (4 colunas) */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="rounded-xl border border-border bg-card shadow-xs">
            <CardHeader className="pb-3 border-b border-border">
              <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                <FolderOpen className="h-3.5 w-3.5 text-primary" />
                <span>Atalhos de Endpoints</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-3 space-y-4">
              {/* Categoria 1: Diagnóstico e Servidor */}
              <div>
                <div className="flex items-center gap-1.5 px-2 pb-1.5 text-[11px] font-semibold text-muted-foreground/80 uppercase">
                  <Activity className="h-3 w-3" />
                  <span>Servidor & Cluster</span>
                </div>
                <div className="space-y-1">
                  {PRESETS.filter((p) => p.category === "servidor").map((p) => {
                    const isActive = activePresetId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleApplyPreset(p)}
                        className={`w-full flex items-center justify-between p-2 rounded-lg text-xs font-medium transition-all text-left cursor-pointer ${
                          isActive
                            ? "bg-primary/15 text-primary border border-primary/30"
                            : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
                        }`}
                      >
                        <span className="truncate">{p.label}</span>
                        <span
                          className={`font-mono text-[10px] px-1.5 py-0.5 rounded font-bold ${
                            p.method === "GET"
                              ? "bg-blue-500/15 text-blue-600 dark:text-blue-400"
                              : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          }`}
                        >
                          {p.method}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Categoria 2: Instâncias WhatsApp */}
              <div className="pt-2 border-t border-border/40">
                <div className="flex items-center gap-1.5 px-2 pb-1.5 text-[11px] font-semibold text-muted-foreground/80 uppercase">
                  <Smartphone className="h-3 w-3" />
                  <span>Instâncias</span>
                </div>
                <div className="space-y-1">
                  {PRESETS.filter((p) => p.category === "instancia").map((p) => {
                    const isActive = activePresetId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleApplyPreset(p)}
                        className={`w-full flex items-center justify-between p-2 rounded-lg text-xs font-medium transition-all text-left cursor-pointer ${
                          isActive
                            ? "bg-primary/15 text-primary border border-primary/30"
                            : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
                        }`}
                      >
                        <span className="truncate">{p.label}</span>
                        <span
                          className={`font-mono text-[10px] px-1.5 py-0.5 rounded font-bold ${
                            p.method === "GET"
                              ? "bg-blue-500/15 text-blue-600 dark:text-blue-400"
                              : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          }`}
                        >
                          {p.method}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Categoria 3: Envio de Mensagens */}
              <div className="pt-2 border-t border-border/40">
                <div className="flex items-center gap-1.5 px-2 pb-1.5 text-[11px] font-semibold text-muted-foreground/80 uppercase">
                  <MessageSquare className="h-3 w-3" />
                  <span>Mensagens</span>
                </div>
                <div className="space-y-1">
                  {PRESETS.filter((p) => p.category === "mensagens").map((p) => {
                    const isActive = activePresetId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleApplyPreset(p)}
                        className={`w-full flex items-center justify-between p-2 rounded-lg text-xs font-medium transition-all text-left cursor-pointer ${
                          isActive
                            ? "bg-primary/15 text-primary border border-primary/30"
                            : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
                        }`}
                      >
                        <span className="truncate">{p.label}</span>
                        <span
                          className={`font-mono text-[10px] px-1.5 py-0.5 rounded font-bold ${
                            p.method === "GET"
                              ? "bg-blue-500/15 text-blue-600 dark:text-blue-400"
                              : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          }`}
                        >
                          {p.method}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Coluna Direita: Construtor de Requisição & Retorno da API (8 colunas) */}
        <div className="lg:col-span-8 space-y-5">
          {/* Card de Requisição */}
          <Card className="rounded-xl border border-border bg-card shadow-xs">
            <CardHeader className="pb-3 border-b border-border">
              <CardTitle className="text-sm font-semibold text-foreground flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Play className="h-4 w-4 text-primary" />
                  Construtor de Chamada
                </span>
                <span className="text-[10px] font-mono text-muted-foreground">
                  Atalho: <kbd className="px-1.5 py-0.5 bg-surface-deep border border-border rounded">⌘+Enter</kbd>
                </span>
              </CardTitle>
            </CardHeader>

            <CardContent className="p-4 space-y-4">
              {/* Linha Método + Rota + Botão Executar */}
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value as "GET" | "POST" | "PUT" | "DELETE")}
                  className={`rounded-lg border px-3 py-2 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer h-10 ${
                    method === "GET"
                      ? "border-blue-500/40 bg-blue-500/10 text-blue-600 dark:text-blue-400"
                      : method === "POST"
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      : method === "PUT"
                      ? "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                      : "border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                  }`}
                >
                  <option value="GET">GET</option>
                  <option value="POST">POST</option>
                  <option value="PUT">PUT</option>
                  <option value="DELETE">DELETE</option>
                </select>

                <div className="relative flex-1">
                  <Input
                    value={endpoint}
                    onChange={(e) => setEndpoint(e.target.value)}
                    placeholder="/server/ok"
                    className="font-mono text-xs h-10 bg-surface-deep border-border text-foreground rounded-lg focus-visible:ring-1 focus-visible:ring-primary"
                  />
                </div>

                <Button
                  onClick={handleExecute}
                  disabled={loading}
                  className="h-10 px-4 gap-2 bg-primary hover:bg-primary/90 text-white text-xs font-medium cursor-pointer shrink-0 shadow-sm"
                >
                  {loading ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      <span>Chamando...</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" />
                      <span>Executar</span>
                    </>
                  )}
                </Button>
              </div>

              {/* Seletor de Autenticação / Token de Instância */}
              {instances.length > 0 && (
                <div className="p-3 rounded-lg bg-surface-deep border border-border/40 space-y-1.5">
                  <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Autenticação (Header apikey da Instância)
                  </label>
                  <select
                    value={selectedToken}
                    onChange={(e) => setSelectedToken(e.target.value)}
                    className="w-full rounded-md border border-border bg-card px-3 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer font-mono"
                  >
                    <option value="">Chave Global Padrão (Sem header de instância)</option>
                    {instances.map((i) => (
                      <option key={i.id} value={i.apikey}>
                        Instância: {i.name} {i.owner ? `(+${i.owner})` : ""} — Token: {i.apikey.slice(0, 8)}...
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Body JSON Editor para POST e PUT */}
              {["POST", "PUT"].includes(method) && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                      Corpo da Requisição (JSON Payload)
                    </label>
                    <button
                      type="button"
                      onClick={handleFormatJson}
                      className="text-[11px] text-primary hover:underline cursor-pointer flex items-center gap-1 font-medium"
                    >
                      <Sparkles className="h-3 w-3" />
                      Formatar JSON
                    </button>
                  </div>
                  <textarea
                    value={requestBody}
                    onChange={(e) => setRequestBody(e.target.value)}
                    rows={8}
                    placeholder={'{\n  "key": "value"\n}'}
                    className="w-full rounded-lg border border-border bg-surface-deep p-3 font-mono text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary resize-y scrollbar-thin"
                  />
                </div>
              )}
            </CardContent>
          </Card>

          {/* Card de Retorno da Resposta */}
          <Card className="rounded-xl border border-border bg-card shadow-xs">
            <CardHeader className="pb-3 border-b border-border flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
                <span>Retorno do Servidor</span>
                {responseStatus !== null && (
                  <Badge
                    variant={responseStatus >= 200 && responseStatus < 300 ? "success" : "destructive"}
                    className="gap-1 font-mono text-xs"
                  >
                    {responseStatus >= 200 && responseStatus < 300 ? (
                      <CheckCircle2 className="h-3 w-3 inline text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <AlertCircle className="h-3 w-3 inline text-rose-600 dark:text-rose-400" />
                    )}
                    {responseStatus}
                  </Badge>
                )}
                {latencyMs !== null && (
                  <span className="text-xs font-mono text-muted-foreground flex items-center gap-1 ml-1">
                    <Clock className="h-3 w-3" />
                    {latencyMs}ms
                  </span>
                )}
              </CardTitle>

              {responseData && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs gap-1.5 cursor-pointer text-muted-foreground hover:text-foreground"
                  onClick={handleCopyResponse}
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copiado!" : "Copiar"}
                </Button>
              )}
            </CardHeader>

            <CardContent className="p-4">
              {responseData ? (
                <pre className="max-h-[460px] overflow-auto rounded-lg border border-border bg-surface-deep p-4 font-mono text-xs text-foreground scrollbar-thin">
                  {responseData}
                </pre>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-surface-deep text-center text-xs text-muted-foreground p-10 min-h-[220px]">
                  <Terminal className="h-8 w-8 opacity-40 mb-2 text-primary" />
                  <p className="font-medium text-foreground">Aguardando execução</p>
                  <p className="text-[11px] mt-1 text-muted-foreground max-w-sm">
                    Escolha um endpoint no menu lateral e clique em &quot;Executar&quot; ou aperte ⌘+Enter.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </PageContainer>
  );
}
