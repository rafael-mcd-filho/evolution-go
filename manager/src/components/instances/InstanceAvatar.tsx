import React, { useState, useEffect } from "react";
import { Smartphone } from "lucide-react";
import { cn } from "@/utils/cn";

export interface InstanceAvatarProps {
  src?: string;
  alt?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function InstanceAvatar({
  src,
  alt = "Instância",
  size = "lg",
  className,
}: InstanceAvatarProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  const hasValidImage = Boolean(src && !imgError);

  if (size === "lg") {
    return hasValidImage ? (
      <div className={cn("painel-card-avatar", className)}>
        <img
          src={src}
          alt={alt}
          className="w-full h-full object-cover"
          onError={() => setImgError(true)}
        />
      </div>
    ) : (
      <div
        className={cn("painel-card-avatar", className)}
        style={{
          backgroundColor: "rgba(28, 135, 193, 0.12)",
          border: "1px solid rgba(28, 135, 193, 0.25)",
        }}
      >
        <Smartphone className="h-6 w-6 text-brand" />
      </div>
    );
  }

  const sizeClasses =
    size === "sm"
      ? "h-8 w-8 rounded-lg"
      : "h-10 w-10 rounded-xl";

  const iconClasses =
    size === "sm"
      ? "h-4 w-4 text-brand"
      : "h-5 w-5 text-brand";

  return hasValidImage ? (
    <div
      className={cn(
        "overflow-hidden shrink-0 flex items-center justify-center bg-surface-deep border border-border",
        sizeClasses,
        className
      )}
    >
      <img
        src={src}
        alt={alt}
        className="w-full h-full object-cover"
        onError={() => setImgError(true)}
      />
    </div>
  ) : (
    <div
      className={cn(
        "overflow-hidden shrink-0 flex items-center justify-center",
        sizeClasses,
        className
      )}
      style={{
        backgroundColor: "rgba(28, 135, 193, 0.12)",
        border: "1px solid rgba(28, 135, 193, 0.25)",
      }}
    >
      <Smartphone className={iconClasses} />
    </div>
  );
}

