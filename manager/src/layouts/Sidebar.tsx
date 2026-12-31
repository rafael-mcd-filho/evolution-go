import React from "react";
import { NavLink } from "react-router-dom";
import { LayoutDashboard, Smartphone, Terminal, BookOpen, ExternalLink, X, Activity } from "lucide-react";
import { APP_VERSION } from "@/config/version";
import { useInstances } from "@/hooks/useInstances";
import { getInstanceStatus } from "@/utils/instanceStatus";
import { BrandLogo } from "@/components/layout/BrandLogo";

export interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export function Sidebar({ isOpen = false, onClose }: SidebarProps) {
  const { instances } = useInstances(15000);
  const currentYear = new Date().getFullYear();

  const connectedCount = instances.filter((i) => getInstanceStatus(i).isOnline).length;

  const navItems = [
    { to: "/manager", label: "Dashboard", icon: LayoutDashboard },
    {
      to: "/manager/instances",
      label: "Instâncias",
      icon: Smartphone,
      badge: instances.length > 0 ? `${connectedCount}/${instances.length}` : undefined,
    },
    { to: "/manager/api-tester", label: "API Tester", icon: Terminal },
  ];

  const handleLinkClick = () => {
    if (onClose) onClose();
  };

  const renderNavContent = (isMobile = false) => (
    <div className="flex flex-col h-full bg-sidebar text-foreground select-none">
      {/* Sidebar Header / Logo Evolution GO */}
      <div className="h-16 flex items-center justify-between px-4 border-b border-border bg-sidebar">
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          <BrandLogo size="md" />
          <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20 shrink-0">
            {APP_VERSION}
          </span>
        </div>

        {/* Close button ONLY for mobile drawer */}
        {isMobile && onClose && (
          <button
            onClick={onClose}
            className="p-1.5 -mr-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer shrink-0"
            title="Fechar menu"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Nav items */}
      <nav className="space-y-1 flex-1 px-3 py-4 overflow-y-auto">
        <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Menu Principal
        </div>

        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/manager"}
            onClick={handleLinkClick}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                isActive
                  ? "bg-primary/15 text-primary font-semibold shadow-xs"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <item.icon
                  className={`shrink-0 h-4 w-4 transition-colors ${
                    isActive ? "text-primary" : "text-muted-foreground"
                  }`}
                />
                <span className="flex-1 truncate">{item.label}</span>
                {item.badge && (
                  <span
                    className={`font-mono text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground border border-border"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}

        <div className="pt-3 mt-3 border-t border-border/60">
          <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Recursos & Docs
          </div>
          <a
            href="/swagger/index.html"
            target="_blank"
            rel="noreferrer noopener"
            onClick={handleLinkClick}
            className="flex items-center justify-between px-3 py-2.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-all text-sm font-medium"
          >
            <div className="flex items-center gap-3">
              <BookOpen className="shrink-0 h-4 w-4 text-primary" />
              <span>Swagger API Docs</span>
            </div>
            <ExternalLink className="h-3.5 w-3.5 opacity-60" />
          </a>
        </div>
      </nav>

      {/* Sidebar Footer */}
      <div className="p-4 border-t border-border mt-auto bg-muted/20">
        <div className="text-center font-mono text-[10px] text-muted-foreground tracking-wider mb-2.5">
          Painel API <span className="text-primary font-semibold">{APP_VERSION}</span>
        </div>

        <div className="text-xs text-foreground font-medium flex items-center justify-between bg-muted/40 px-3 py-2 rounded-lg border border-border">
          <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Activity className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            Engine Evolution
          </span>
          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Ativa
          </span>
        </div>

        <div className="text-[10px] text-muted-foreground text-center mt-2.5">
          Baseado na Evolution Go • © {currentYear} Evolution Foundation
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar (Fixed 260px) */}
      <aside className="hidden md:flex flex-col w-[260px] border-r border-border bg-sidebar shrink-0 h-full relative z-20">
        {renderNavContent(false)}
      </aside>

      {/* Mobile Drawer Overlay */}
      {isOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs transition-opacity animate-in fade-in-50"
            onClick={onClose}
          />
          <div className="fixed inset-y-0 left-0 w-[260px] max-w-[85vw] bg-sidebar border-r border-border shadow-2xl z-50 flex flex-col animate-in slide-in-from-left duration-200">
            {renderNavContent(true)}
          </div>
        </div>
      )}
    </>
  );
}
