import { useId, type ComponentProps, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export function Field({
  label,
  hint,
  error,
  aside,
  children,
  className,
  htmlFor,
}: {
  label?: ReactNode;
  hint?: ReactNode;
  error?: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
  htmlFor?: string;
}) {
  return (
    <div className={cn("mb-3.5", className)}>
      {(label || aside) && (
        <label htmlFor={htmlFor} className="mb-1.5 flex items-center justify-between gap-3 text-[12.5px] font-medium text-muted">
          <span className="flex min-w-0 items-center gap-2">{label}</span>
          {aside && <span className="shrink-0 font-normal text-faint">{aside}</span>}
        </label>
      )}
      {children}
      {error ? (
        <p role="alert" className="mt-1.5 text-[12.5px] text-neg">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-[12px] text-faint">{hint}</p>
      )}
    </div>
  );
}

type InputProps = ComponentProps<"input"> & { icon?: ReactNode; addon?: ReactNode; invalid?: boolean; wrapperClassName?: string };

export function Input({ icon, addon, invalid, wrapperClassName, className, ...props }: InputProps) {
  return (
    <div className={cn("field-control", wrapperClassName)} data-invalid={invalid || undefined}>
      {icon}
      <input className={className} aria-invalid={invalid || undefined} {...props} />
      {addon}
    </div>
  );
}

export function TextArea({ invalid, className, ...props }: ComponentProps<"textarea"> & { invalid?: boolean }) {
  return (
    <div className="field-control items-start" data-invalid={invalid || undefined}>
      <textarea className={cn("min-h-32 resize-y", className)} aria-invalid={invalid || undefined} {...props} />
    </div>
  );
}

export function Select({ invalid, className, children, ...props }: ComponentProps<"select"> & { invalid?: boolean }) {
  return (
    <div className="field-control relative" data-invalid={invalid || undefined}>
      <select className={cn("pr-6", className)} aria-invalid={invalid || undefined} {...props}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 text-faint" />
    </div>
  );
}

export function CurrencyTag({ children }: { children: ReactNode }) {
  return <span className="rounded-md border border-border-strong px-1.5 py-0.5 font-mono text-[11px] text-muted">{children}</span>;
}

export function Switch({ label, description, className, ...props }: ComponentProps<"input"> & { label?: ReactNode; description?: ReactNode }) {
  const id = useId();
  const inputId = props.id ?? id;
  return (
    <div className={cn("flex items-center justify-between gap-4", className)}>
      {(label || description) && (
        <label htmlFor={inputId} className="min-w-0 cursor-pointer">
          {label && <div className="font-[550]">{label}</div>}
          {description && <div className="mt-0.5 text-[12.5px] leading-snug text-muted">{description}</div>}
        </label>
      )}
      <input type="checkbox" role="switch" id={inputId} className="switch" {...props} />
    </div>
  );
}

export function Checkbox({ label, className, ...props }: ComponentProps<"input"> & { label: ReactNode }) {
  const id = useId();
  const inputId = props.id ?? id;
  return (
    <label htmlFor={inputId} className={cn("inline-flex cursor-pointer items-center gap-2.5 select-none", className)}>
      <input type="checkbox" id={inputId} className="checkbox" {...props} />
      <span>{label}</span>
    </label>
  );
}
