import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { Spinner } from "./spinner";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[11px] border font-[550] transition-[transform,filter,background-color,border-color,color] duration-150 active:scale-[0.97] disabled:opacity-50 disabled:active:scale-100 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "border-transparent bg-[linear-gradient(180deg,var(--accent-2),var(--accent))] text-[var(--accent-fg)] shadow-[0_10px_24px_-10px_var(--accent)] hover:brightness-110",
        secondary: "border-border-strong bg-panel text-text hover:bg-panel-2",
        ghost: "border-transparent bg-transparent text-muted hover:bg-panel-2 hover:text-text",
        danger:
          "border-[color-mix(in_srgb,var(--neg)_40%,transparent)] bg-transparent text-neg hover:bg-[color-mix(in_srgb,var(--neg)_10%,transparent)]",
        dangerSolid: "border-transparent bg-neg text-white hover:brightness-110",
      },
      size: {
        sm: "h-8 px-3 text-[12.5px]",
        md: "h-10 px-4 text-sm",
        lg: "h-12 px-5 text-[15px]",
        icon: "size-10 p-0 text-muted hover:text-text",
        iconSm: "size-8 p-0 rounded-[9px] text-muted hover:text-text",
      },
    },
    defaultVariants: { variant: "secondary", size: "md" },
  },
);

export interface ButtonProps extends ComponentProps<"button">, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

export function Button({ className, variant, size, asChild, loading, disabled, children, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      type={asChild ? undefined : (props.type ?? "button")}
      {...props}
    >
      {asChild ? children : (
        <>
          {loading && <Spinner className="size-4" />}
          {children}
        </>
      )}
    </Comp>
  );
}
