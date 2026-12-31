import React from "react";
import { useLocation, Link } from "react-router-dom";
import { Terminal, Sun, Moon, LogOut, Menu, ChevronRight, Activity } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useDarkMode } from "@/hooks/useDarkMode";
import { useLiveLogs } from "@/contexts/LiveLogsContext";
import { useInstances } from "@/hooks/useInstances";
import { APP_VERSION } from "@/config/version";
import { BrandLogo } from "@/components/layout/BrandLogo";

export interface HeaderProps {
  onToggleMobileMenu?: () => void;
}

export function Header({ onToggleMobileMenu }: HeaderProps) {
  const { logout } = useAuth();
  const { theme, toggleTheme } = useDarkMode();
  const { openLogs, activeInstance } = useLiveLogs();
  const { instances } = useInstances(0);
  const location = useLocation();

  const handleLogout = () => {
    logout();
  };

  const handleOpenLiveLogs = () => {
    if (activeInstance) {
      openLogs(activeInstance);
    } else if (instances.length > 0) {
      openLogs(instances[0]);
    } else {
      openLogs(null);
    }
  };

  // Breadcrumbs dinâmicos baseados na rota atual
  const getBreadcrumbTitle = () => {
    const path = location.pathname;
    if (path.includes("/instances") && path.includes("/settings")) return "Configurações da Instância";
    if (path.includes("/instances")) return "Instâncias WhatsApp";
    if (path.includes("/api-tester")) return "API Tester";
    return "Visão Geral";
  };

  return (
    <header className="flex h-16 items-center justify-between border-b border-border bg-sidebar px-4 md:px-6 shadow-xs shrink-0 select-none relative z-20">
      {/* Left: Mobile Menu Trigger + Brand (Mobile only) */}
      <div className="flex items-center gap-3 md:hidden">
        <button
          onClick={onToggleMobileMenu}
          className="p-2 -ml-2 rounded-lg text-foreground hover:bg-muted cursor-pointer transition-colors"
          title="Abrir menu de navegação"
          aria-label="Abrir menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2">
          <BrandLogo size="sm" />
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
            {APP_VERSION}
          </span>
        </div>
      </div>

      {/* Left: Desktop Breadcrumb Elegante */}
      <div className="hidden md:flex items-center gap-2 text-xs">
        <Link to="/manager" className="text-muted-foreground hover:text-foreground transition-colors font-medium">
          Painel API
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="text-sm font-semibold text-foreground font-heading">
          {getBreadcrumbTitle()}
        </span>
      </div>

      {/* Right: Quick Tools, Live Logs, Theme Toggle & Logout */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Status Pill do Cluster */}
        <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted/60 border border-border text-xs font-mono">
          <span className="h-2 w-2 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
          <span className="text-[11px] text-muted-foreground">Engine</span>
          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">Online</span>
        </div>

        {/* Live Logs Trigger */}
        <button
          onClick={handleOpenLiveLogs}
          className="flex items-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-purple-600 dark:hover:text-purple-400 hover:bg-purple-500/10 border border-border hover:border-purple-500/30 transition-all cursor-pointer"
          title="Abrir console de logs ao vivo"
        >
          <Terminal className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400" />
          <span className="hidden sm:inline">Logs ao Vivo</span>
        </button>

        {/* Theme Toggle Button */}
        <button
          onClick={toggleTheme}
          className="flex items-center justify-center h-8.5 w-8.5 rounded-lg border border-border bg-muted/40 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
          title={theme === "dark" ? "Alternar para Modo Claro" : "Alternar para Modo Escuro"}
          aria-label="Alternar tema"
        >
          {theme === "dark" ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4 text-slate-700" />
          )}
        </button>

        <div className="h-4 w-px bg-border mx-0.5" />

        {/* Logout Button */}
        <button
          onClick={handleLogout}
          className="flex items-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-all cursor-pointer"
          title="Encerrar sessão"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Sair</span>
        </button>
      </div>
    </header>
  );
}
