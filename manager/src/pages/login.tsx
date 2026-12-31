import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Key, Globe, Eye, EyeOff, ArrowRight } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { AppBackground } from "@/components/layout/AppBackground";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { BaseForm } from "@/components/ui/BaseForm";
import { BaseInput } from "@/components/ui/BaseInput";
import { BaseButton } from "@/components/ui/BaseButton";

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [apiUrl, setApiUrl] = useState(() => {
    if (typeof window !== "undefined") {
      return window.location.origin;
    }
    return "http://localhost:8080";
  });
  const [apiKey, setApiKey] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [apiKeyError, setApiKeyError] = useState<string | undefined>(undefined);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiKeyError(undefined);
    setError(null);

    if (!apiKey.trim()) {
      setApiKeyError("Chave de autenticação é obrigatória");
      return;
    }

    setLoading(true);
    try {
      await login(apiUrl.trim(), apiKey.trim());
      navigate("/manager");
    } catch (err: any) {
      setError(err?.message || "Erro ao conectar. Verifique a URL do servidor e a API Key.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="login-page" className="login-split-container">
      {/* Background Analítico (Grade de Pontos e Vinheta Suave) */}
      <AppBackground />

      {/* Lado Esquerdo - Card de Login */}
      <div className="login-left">
        <div className="login-card">
          <div className="login-header mb-6 text-center">
            <BrandLogo size="lg" className="justify-center mb-2.5" />
            <p className="text-muted-foreground text-xs sm:text-sm font-medium">
              Faça login para continuar
            </p>
          </div>

          {/* Formulário de Login */}
          <BaseForm
            id="login-form"
            error={error}
            onSubmit={handleSubmit}
            spacing="normal"
          >
            {/* Campo Chave de Autenticação */}
            <BaseInput
              id="login-apiKey"
              type={showApiKey ? "text" : "password"}
              label="Chave de Autenticação (API Key)"
              placeholder="••••••••••••••••"
              value={apiKey}
              onChange={(e) => {
                setApiKey(e.target.value);
                if (apiKeyError) setApiKeyError(undefined);
                if (error) setError(null);
              }}
              required
              autoFocus
              autoComplete="current-password"
              error={apiKeyError}
              icon={<Key className="h-4 w-4" />}
              rightAction={
                <button
                  type="button"
                  onClick={() => setShowApiKey(!showApiKey)}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                  title={showApiKey ? "Ocultar chave" : "Mostrar chave"}
                >
                  {showApiKey ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              }
            />

            {/* Campo URL da API */}
            <BaseInput
              id="login-apiUrl"
              type="text"
              label="URL do Servidor / Endpoint"
              placeholder="http://localhost:8080"
              value={apiUrl}
              onChange={(e) => {
                setApiUrl(e.target.value);
                if (error) setError(null);
              }}
              required
              autoComplete="url"
              icon={<Globe className="h-4 w-4" />}
              hint="Endereço base onde a API está sendo executada"
            />

            {/* Botão de Login & Rodapé */}
            <div className="pt-2">
              <BaseButton
                id="login-submit"
                type="submit"
                variant="primary"
                size="md"
                loading={loading}
                disabled={loading}
                fullWidth
                iconRight={!loading ? <ArrowRight className="h-4 w-4" /> : undefined}
              >
                Entrar no Painel
              </BaseButton>

              <div className="mt-4 text-center">
                <a
                  href="/swagger/index.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs sm:text-sm text-primary hover:text-[#1570a3] transition font-medium"
                >
                  Documentação da API (Swagger)
                </a>
              </div>

              <div className="mt-3 text-center text-[11px] text-muted-foreground font-mono">
                Painel API • Gerenciador de Instâncias WhatsApp
              </div>
            </div>
          </BaseForm>
        </div>
      </div>

      {/* Lado Direito - Showcase & Recursos (Desktop) */}
      <div className="login-right">
        <div className="cta-content">
          <h1 className="text-3xl sm:text-4xl font-heading font-bold mb-5 leading-tight text-white">
            Gerencie suas Instâncias de WhatsApp em Alta Performance
          </h1>
          <p className="text-base sm:text-lg mb-8 opacity-95 leading-relaxed text-neutral-300">
            Infraestrutura robusta e escalável para envio e recepção de mensagens, webhooks em tempo real e estabilidade máxima para suas automações.
          </p>

          <div className="cta-features mb-8">
            <div className="cta-feature">
              Multi-instâncias simultâneas e conectividade estável
            </div>
            <div className="cta-feature">
              Disparo e recepção de mensagens em tempo real
            </div>
            <div className="cta-feature">
              Webhooks instantâneos com suporte a múltiplos eventos
            </div>
            <div className="cta-feature">
              Telemetria operacional e monitoramento completo
            </div>
          </div>

          <a
            href="/swagger/index.html"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-cta"
          >
            Documentação da API
          </a>
        </div>
      </div>
    </div>
  );
}
