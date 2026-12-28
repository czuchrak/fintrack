import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

export function Sheet({
  open,
  onOpenChange,
  eyebrow,
  title,
  description,
  children,
  footer,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[var(--overlay)] backdrop-blur-[6px] animate-fade" />
        <Dialog.Content
          data-cy="sheet"
          onOpenAutoFocus={(e) => {
            // Focusing a field would open the keyboard and zoom the page on phones.
            e.preventDefault();
            (e.currentTarget as HTMLElement).focus();
          }}
          className={cn(
            "fixed z-50 flex flex-col border-border-strong bg-panel-solid shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.5)] outline-none",
            "inset-x-0 bottom-0 max-h-[92dvh] rounded-t-[22px] border-t animate-[sheet-up_0.35s_var(--ease-out-soft)]",
            "sm:inset-y-0 sm:right-0 sm:left-auto sm:max-h-none sm:w-[460px] sm:rounded-none sm:border-t-0 sm:border-l sm:animate-[sheet-in_0.38s_var(--ease-out-soft)]",
            className,
          )}
        >
          <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4 sm:px-6 sm:py-5">
            <div className="min-w-0">
              {eyebrow && <div className="mb-1 text-[12.5px] font-medium text-muted">{eyebrow}</div>}
              <Dialog.Title className="text-[22px] font-semibold tracking-[-0.03em]">{title}</Dialog.Title>
              {description ? (
                <Dialog.Description className="mt-1 text-[13px] text-muted">{description}</Dialog.Description>
              ) : (
                <Dialog.Description className="sr-only">{typeof title === "string" ? title : ""}</Dialog.Description>
              )}
            </div>
            <Dialog.Close
              aria-label={t("common.close")}
              className="grid size-9 shrink-0 place-items-center rounded-[10px] border border-border text-muted transition hover:border-border-strong hover:text-text"
            >
              <X className="size-4" />
            </Dialog.Close>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
          {footer && <div className="border-t border-border bg-[color-mix(in_srgb,var(--panel-2)_50%,transparent)] px-5 py-4 sm:px-6">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Modal({
  open,
  onOpenChange,
  title,
  children,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[var(--overlay)] backdrop-blur-[6px] animate-fade" />
        <Dialog.Content
          data-cy="modal"
          className={cn(
            "fixed top-1/2 left-1/2 z-50 w-[min(440px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 rounded-[20px] border border-border-strong bg-panel-solid p-6 shadow-[0_40px_80px_-20px_rgba(0,0,0,0.5)] outline-none animate-[pop_0.2s_var(--ease-out-soft)]",
            className,
          )}
        >
          <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
