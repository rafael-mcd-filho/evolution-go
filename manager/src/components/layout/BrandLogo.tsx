import React from "react";

export interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizeClasses: Record<NonNullable<BrandLogoProps["size"]>, string> = {
  sm: "text-lg",
  md: "text-xl",
  lg: "text-2xl sm:text-3xl",
};

export function BrandLogo({ size = "md", className }: BrandLogoProps) {
  return (
    <div
      className={[
        "inline-flex items-center gap-1.5 font-heading font-bold tracking-tight select-none leading-none",
        sizeClasses[size],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      aria-label="Evolution GO"
    >
      <span className="text-foreground">Evolution</span>
      <span className="text-primary">GO</span>
    </div>
  );
}
