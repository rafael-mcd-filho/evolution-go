import React from "react";
import { Card, CardContent } from "@/components/ui/Card";
import { cn } from "@/utils/cn";

export interface MetricCardProps {
  id: string;
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor?: string;
  accentBorderColor?: string;
  pulse?: boolean;
}

export function MetricCard({
  id,
  title,
  value,
  subtitle,
  icon: Icon,
  iconColor = "text-primary",
  accentBorderColor,
  pulse = false,
}: MetricCardProps) {
  return (
    <Card
      id={id}
      className="group relative overflow-hidden rounded-xl border border-border bg-card shadow-xs transition-all duration-200 hover:border-primary/50 hover:shadow-md"
    >
      {/* Barra superior de acento colorido sutil */}
      {accentBorderColor && (
        <div
          className="absolute top-0 left-0 right-0 h-1 opacity-70 group-hover:opacity-100 transition-opacity"
          style={{ backgroundColor: accentBorderColor }}
        />
      )}

      <CardContent className="p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider truncate">
            {title}
          </p>
          <div className="relative shrink-0 p-2 rounded-lg bg-muted border border-border flex items-center justify-center transition-colors group-hover:bg-primary/10">
            <Icon className={cn("h-4 w-4", iconColor)} />
            {pulse && (
              <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-full w-full bg-emerald-500"></span>
              </span>
            )}
          </div>
        </div>

        <div className="mt-3 flex items-baseline gap-1.5">
          <span className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground font-heading">
            {value}
          </span>
        </div>

        {subtitle && (
          <p className="mt-1 text-xs text-muted-foreground truncate">
            {subtitle}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
