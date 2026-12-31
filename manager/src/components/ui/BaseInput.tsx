import React, { useId } from "react";
import { cn } from "@/utils/cn";

export interface BaseInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  icon?: React.ReactNode;
  rightAction?: React.ReactNode;
}

export const BaseInput = React.forwardRef<HTMLInputElement, BaseInputProps>(
  (
    {
      id,
      label,
      error,
      hint,
      required,
      icon,
      rightAction,
      className,
      disabled,
      type = "text",
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const inputId = id || `base-input-${generatedId}`;

    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2"
          >
            {label}
            {required && <span className="text-red-500 ml-1 font-bold">*</span>}
          </label>
        )}

        <div className="relative flex items-center">
          {icon && (
            <div
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none flex items-center justify-center z-10"
              style={{ width: "1.25rem", height: "1.25rem" }}
            >
              {icon}
            </div>
          )}

          <input
            id={inputId}
            ref={ref}
            type={type}
            disabled={disabled}
            className={cn(
              "w-full rounded-xl border bg-surface-deep text-foreground text-sm transition-all placeholder:text-muted-foreground",
              "border-border hover:border-primary/40",
              "focus:outline-none focus:border-[#1C87C1] focus:ring-2 focus:ring-[#1C87C1]/30",
              "disabled:opacity-60 disabled:cursor-not-allowed",
              "h-11",
              error && "border-red-500 focus:border-red-500 focus:ring-red-500/25",
              className
            )}
            style={{
              paddingLeft: icon ? "2.85rem" : "1rem",
              paddingRight: rightAction ? "2.85rem" : "1rem",
              fontFamily: type === "password" ? "monospace" : "inherit",
              fontSize: "0.875rem",
              height: "2.75rem",
            }}
            {...props}
          />

          {rightAction && (
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center z-10">
              {rightAction}
            </div>
          )}
        </div>

        {error && <p className="mt-1.5 text-xs text-red-500 font-medium">{error}</p>}
        {hint && !error && <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>}
      </div>
    );
  }
);

BaseInput.displayName = "BaseInput";
