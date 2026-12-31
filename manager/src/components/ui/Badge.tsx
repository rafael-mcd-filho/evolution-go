import React from "react";
import { cn } from "@/utils/cn";

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "secondary" | "destructive" | "outline" | "success" | "warning";
}

export function Badge({ className, variant = "default", style, ...props }: BadgeProps) {
  const variants = {
    default: "border-transparent bg-primary text-primary-foreground",
    secondary: "border-transparent bg-muted text-muted-foreground",
    destructive: "badge-status-disconnected",
    outline: "text-foreground border-border bg-card",
    success: "badge-status-connected",
    warning: "badge-status-connecting",
  };

  return (
    <div
      className={cn(
        "inline-flex items-center justify-center rounded-full border text-xs font-semibold shadow-xs transition-colors",
        variants[variant],
        className
      )}
      style={{
        padding: "0.35rem 0.85rem",
        gap: "0.5rem",
        fontSize: "0.75rem",
        lineHeight: "1rem",
        letterSpacing: "0.01em",
        whiteSpace: "nowrap",
        boxSizing: "border-box",
        ...style,
      }}
      {...props}
    />
  );
}
