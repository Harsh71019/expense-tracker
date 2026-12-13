import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "outline";
type ButtonSize = "sm" | "md" | "lg";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
};

const variantClasses: Record<ButtonVariant, string> = {
  primary: "bg-accent text-accent-foreground shadow-glow hover:bg-accent-strong",
  secondary:
    "border border-border bg-surface-muted/60 text-foreground backdrop-blur-md hover:border-line-strong hover:bg-surface-elevated",
  ghost: "bg-transparent text-foreground-muted hover:bg-surface-muted/60 hover:text-foreground",
  danger: "bg-expense/90 text-white shadow-sm hover:bg-expense",
  outline:
    "border border-line-strong bg-transparent text-foreground hover:border-accent hover:bg-surface-muted/40"
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-9 px-3.5 py-1.5 text-xs",
  md: "min-h-10 px-4 py-2 text-xs sm:text-sm",
  lg: "min-h-11 px-5 py-2.5 text-sm"
};

export function Button({
  variant = "primary",
  size = "md",
  isLoading = false,
  className,
  children,
  ...props
}: ButtonProps): ReactNode {
  const classes = [
    "inline-flex items-center justify-center gap-1.5 touch-manipulation rounded-full font-semibold tracking-tight transition-all duration-150 active:scale-[0.98]",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
    "disabled:pointer-events-none disabled:opacity-50",
    sizeClasses[size],
    variantClasses[variant],
    className
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type={props.type ?? "button"}
      className={classes}
      disabled={props.disabled || isLoading}
      aria-busy={isLoading ? true : undefined}
      {...props}
    >
      {isLoading ? (
        <>
          <span
            className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
            aria-hidden="true"
          />
          <span className="sr-only">Loading</span>
        </>
      ) : null}
      {children}
    </button>
  );
}
