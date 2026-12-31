import React from "react";
import { cn } from "@/utils/cn";

export interface BaseButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger" | "ghost" | "outline";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  fullWidth?: boolean;
  iconLeft?: React.ReactNode;
  iconRight?: React.ReactNode;
}

export const BaseButton = React.forwardRef<HTMLButtonElement, BaseButtonProps>(
  (
    {
      children,
      className,
      variant = "primary",
      size = "md",
      loading = false,
      fullWidth = false,
      disabled = false,
      type = "button",
      iconLeft,
      iconRight,
      style,
      ...props
    },
    ref
  ) => {
    const isPrimary = variant === "primary";

    const sizeClasses = {
      sm: "px-3 py-1.5 text-xs h-9",
      md: "px-4 py-2.5 text-sm h-11",
      lg: "px-5 py-3 text-base h-12",
    };

    const variantClasses = {
      primary:
        "text-white font-semibold transition-all duration-200 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed",
      secondary:
        "bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white cursor-pointer",
      danger:
        "bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white cursor-pointer",
      ghost:
        "bg-transparent hover:bg-muted text-foreground cursor-pointer",
      outline:
        "bg-transparent border border-border hover:bg-muted text-foreground cursor-pointer",
    };

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        className={cn(
          "relative inline-flex items-center justify-center font-heading font-semibold rounded-xl transition-all duration-200",
          "focus:outline-none focus:ring-2 focus:ring-[#1C87C1] focus:ring-offset-2 focus:ring-offset-card",
          fullWidth && "w-full",
          sizeClasses[size],
          variantClasses[variant],
          className
        )}
        style={{
          ...(isPrimary
            ? {
                background: "linear-gradient(135deg, #1C87C1 0%, #1570a3 100%)",
                boxShadow: "0 4px 14px rgba(28, 135, 193, 0.3)",
              }
            : {}),
          ...style,
        }}
        {...props}
      >
        {/* Loading Spinner */}
        {loading && (
          <span className="absolute inset-0 flex items-center justify-center">
            <svg
              className="animate-spin h-5 w-5 text-white"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
          </span>
        )}

        {/* Icon Left */}
        {iconLeft && !loading && <span className="mr-2 flex items-center">{iconLeft}</span>}

        {/* Content */}
        <span className={cn("inline-flex items-center gap-1.5", loading && "opacity-0")}>
          {children}
        </span>

        {/* Icon Right */}
        {iconRight && !loading && <span className="ml-2 flex items-center">{iconRight}</span>}
      </button>
    );
  }
);

BaseButton.displayName = "BaseButton";
