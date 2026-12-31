import React from "react";
import { cn } from "@/utils/cn";

export interface BaseFormProps extends React.FormHTMLAttributes<HTMLFormElement> {
  title?: string;
  subtitle?: string;
  error?: string | null;
  success?: string | null;
  spacing?: "tight" | "normal" | "relaxed";
  card?: boolean;
  header?: React.ReactNode;
  footer?: React.ReactNode;
}

export function BaseForm({
  children,
  className,
  title,
  subtitle,
  error,
  success,
  spacing = "normal",
  card = false,
  header,
  footer,
  onSubmit,
  ...props
}: BaseFormProps) {
  const contentSpacing = {
    tight: "space-y-2.5",
    normal: "space-y-4",
    relaxed: "space-y-6",
  };

  return (
    <form
      className={cn(
        "w-full",
        card && "bg-card rounded-xl border border-border p-6 md:p-8 shadow-xl",
        className
      )}
      onSubmit={onSubmit}
      {...props}
    >
      {/* Form Header */}
      {(title || header) && (
        <div className="mb-6">
          {header || (
            <>
              <h2 className="text-2xl font-heading font-bold text-foreground">
                {title}
              </h2>
              {subtitle && (
                <p className="mt-1.5 text-sm text-muted-foreground">
                  {subtitle}
                </p>
              )}
            </>
          )}
        </div>
      )}

      {/* Global Error Banner */}
      {error && (
        <div className="mb-4 p-4 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-600 dark:text-red-400 font-medium">
          {error}
        </div>
      )}

      {/* Global Success Banner */}
      {success && (
        <div className="mb-4 p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-sm text-emerald-700 dark:text-emerald-400 font-medium">
          {success}
        </div>
      )}

      {/* Form Content */}
      <div className={contentSpacing[spacing]}>
        {children}
      </div>

      {/* Form Footer */}
      {footer && <div className="mt-6">{footer}</div>}
    </form>
  );
}
