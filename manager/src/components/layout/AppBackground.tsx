import React from "react";

interface AppBackgroundProps {
  baseColor?: string;
  vignette?: boolean;
}

export function AppBackground({
  baseColor,
  vignette = true,
}: AppBackgroundProps) {
  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* 1) Base: Cor sólida do tema */}
      <div
        className="absolute inset-0 w-full h-full bg-surface-1 transition-colors duration-300"
        style={baseColor ? { backgroundColor: baseColor } : undefined}
      />

      {/* 2) Grid de pontos: padrão de dashboard analítico */}
      <div
        className="absolute inset-0 w-full h-full painel-dots"
        style={{
          backgroundImage:
            "radial-gradient(var(--dots-color, rgba(255, 255, 255, 0.06)) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
          WebkitMaskImage:
            "radial-gradient(ellipse at center, rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 0.75) 60%, rgba(0, 0, 0, 0.2) 100%)",
          maskImage:
            "radial-gradient(ellipse at center, rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 0.75) 60%, rgba(0, 0, 0, 0.2) 100%)",
        }}
      />

      {/* 3) Vinheta suave focando o conteúdo central */}
      {vignette && (
        <div
          className="absolute inset-0 w-full h-full"
          style={{
            background:
              "radial-gradient(ellipse at center, transparent 45%, var(--vignette-color, rgba(0, 0, 0, 0.45)) 100%)",
          }}
        />
      )}
    </div>
  );
}
