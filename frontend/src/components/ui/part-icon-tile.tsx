import type { NetWorthPart } from "@/api/types";
import { cn } from "@/lib/utils";
import { partIcon } from "./part-icons";

/** An account's icon on a small tile tinted with the account's chart color. */
export function PartIconTile({
  part,
  color,
  currency,
  size = "sm",
  className,
}: {
  part: Pick<NetWorthPart, "name" | "type" | "currency" | "icon">;
  color: string;
  currency?: string;
  size?: "xs" | "sm" | "md";
  className?: string;
}) {
  const Icon = partIcon(part, currency);
  const box = { xs: "size-4 rounded-[5px]", sm: "size-5 rounded-md", md: "size-7 rounded-lg" }[size];
  const glyph = { xs: "size-2.5", sm: "size-3", md: "size-4" }[size];
  return (
    <span
      className={cn("inline-grid shrink-0 place-items-center", box, className)}
      style={{ color, background: `color-mix(in srgb, ${color} 16%, transparent)` }}
      aria-hidden
    >
      <Icon className={glyph} />
    </span>
  );
}
