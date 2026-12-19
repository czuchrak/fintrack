import type { ComponentProps, CSSProperties, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function Card({ className, index, style, ...props }: ComponentProps<"div"> & { index?: number }) {
  return <div className={cn("card card-anim", className)} style={{ ...style, "--i": index ?? 0 } as CSSProperties} {...props} />;
}

export function CardHeader({
  icon: Icon,
  title,
  subtitle,
  actions,
  className,
}: {
  icon?: LucideIcon;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-4 flex flex-wrap items-start justify-between gap-3", className)}>
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.015em]">
          {Icon && <Icon className="size-4 text-muted" />}
          {title}
        </h2>
        {subtitle && <div className="mt-0.5 text-[12.5px] text-muted">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function IconTile({ icon: Icon, color, className }: { icon: LucideIcon; color: string; className?: string }) {
  return (
    <div
      className={cn("grid size-9 shrink-0 place-items-center rounded-[10px]", className)}
      style={{ background: `color-mix(in srgb, ${color} 15%, transparent)`, color }}
    >
      <Icon className="size-[17px]" />
    </div>
  );
}
