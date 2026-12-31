import React, { useState } from "react";
import { Outlet } from "react-router-dom";
import { Sidebar } from "@/layouts/Sidebar";
import { Header } from "@/layouts/Header";
import { AppBackground } from "@/components/layout/AppBackground";

export function DefaultLayout() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <div className="relative flex h-screen bg-background text-foreground overflow-hidden">
      {/* Background Analítico (Pontos e Vinheta) */}
      <AppBackground />

      {/* Sidebar (Desktop fixo + Mobile drawer) */}
      <Sidebar
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
      />

      {/* Área de Conteúdo Principal */}
      <div className="relative z-10 flex flex-1 flex-col overflow-hidden min-w-0">
        <Header onToggleMobileMenu={() => setIsMobileMenuOpen((prev) => !prev)} />
        <main className="flex-1 overflow-y-auto w-full relative z-10">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

