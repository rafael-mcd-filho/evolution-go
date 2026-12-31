import React, { useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Terminal, Key, Globe, ExternalLink, Copy, Check, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { maskApiKey } from "@/utils/maskApiKey";

export interface QuickActionsCardProps {
  id: string;
  apiKey: string;
  apiUrl: string;
  onOpenCreateModal?: () => void;
  onOpenQuickSend?: () => void;
}

export function QuickActionsCard({
  id,
  apiKey,
  apiUrl,
}: QuickActionsCardProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [showKey, setShowKey] = useState(false);

  const handleCopyUrl = () => {
    if (!apiUrl) return;
    navigator.clipboard.writeText(apiUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const handleCopyKey = () => {
    if (!apiKey) return;
    navigator.clipboard.writeText(apiKey);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  const swaggerUrl = `${apiUrl.replace(/\/$/, "")}/swagger/index.html`;

  return (
    <Card id={id} className="rounded-xl border border-border bg-card shadow-xs">
      <CardHeader className="pb-3 border-b border-border/60">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <span>Credenciais & Conectividade da API</span>
          </CardTitle>
          <span className="text-[11px] font-mono text-primary font-medium px-2 py-0.5 rounded bg-primary/10 border border-primary/20">
            Admin Global
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 pt-3.5 text-xs">
        {/* Bloco de Credenciais com fundo Deep */}
        <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-2.5">
          {/* Base URL */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
            <span className="text-muted-foreground flex items-center gap-1.5 shrink-0">
              <Globe className="h-3.5 w-3.5 text-primary shrink-0" />
              URL Base da API:
            </span>
            <div className="flex items-center gap-1.5 max-w-full overflow-hidden">
              <span className="font-mono font-medium text-foreground truncate text-[11px]">
                {apiUrl || "-"}
              </span>
              {apiUrl && (
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer shrink-0"
                  title="Copiar URL da API"
                >
                  {copiedUrl ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              )}
            </div>
          </div>

          {/* Chave Global de API */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 pt-2 border-t border-border/40">
            <span className="text-muted-foreground flex items-center gap-1.5 shrink-0">
              <Key className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400 shrink-0" />
              Chave Global (apikey):
            </span>
            <div className="flex items-center gap-1.5">
              <span className="font-mono font-medium text-foreground text-[11px] truncate max-w-[170px]">
                {showKey ? apiKey : maskApiKey(apiKey)}
              </span>
              {apiKey && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowKey(!showKey)}
                    className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer shrink-0"
                    title={showKey ? "Ocultar Chave" : "Mostrar Chave"}
                  >
                    {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyKey}
                    className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer shrink-0"
                    title="Copiar Chave Global"
                  >
                    {copiedKey ? <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Links Rápidos de Desenvolvedor */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <Link to="/manager/api-tester" className="w-full">
            <Button
              variant="outline"
              className="gap-1.5 border-border bg-muted/40 hover:bg-muted text-foreground text-xs h-8.5 cursor-pointer w-full font-medium"
            >
              <Terminal className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400" />
              <span>Abrir API Tester</span>
            </Button>
          </Link>

          <a href={swaggerUrl} target="_blank" rel="noreferrer noopener" className="w-full">
            <Button
              variant="outline"
              className="gap-1.5 border-border bg-muted/40 hover:bg-muted text-foreground text-xs h-8.5 cursor-pointer w-full font-medium"
            >
              <BookOpen className="h-3.5 w-3.5 text-primary" />
              <span>Swagger Docs</span>
              <ExternalLink className="h-3 w-3 opacity-60 ml-0.5" />
            </Button>
          </a>
        </div>
      </CardContent>
    </Card>
  );
}
