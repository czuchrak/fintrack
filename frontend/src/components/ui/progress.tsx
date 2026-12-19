import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** Bar that animates from 0 to `value` (0-1) after mount. */
export function Progress({ value, color = "var(--accent)", className, height = 8 }: { value: number; color?: string; className?: string; height?: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(value));
    return () => cancelAnimationFrame(id);
  }, [value]);
  return (
    <div className={cn("relative overflow-hidden rounded-full bg-panel-2", className)} style={{ height }}>
      <div
        className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-[1100ms] ease-[var(--ease-out-soft)]"
        style={{ width: `${Math.max(0, Math.min(1, shown)) * 100}%`, background: `linear-gradient(90deg, ${color}, color-mix(in srgb, ${color} 60%, white))` }}
      />
    </div>
  );
}
