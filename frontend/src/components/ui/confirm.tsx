import { Dialog } from "radix-ui";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "./button";
import { Modal } from "./sheet";

interface ConfirmOptions {
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
}

const ConfirmContext = createContext<((o: ConfirmOptions) => Promise<boolean>) | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<(v: boolean) => void>(undefined);

  const confirm = useCallback((o: ConfirmOptions) => {
    setOptions(o);
    return new Promise<boolean>((resolve) => (resolver.current = resolve));
  }, []);

  const close = (result: boolean) => {
    resolver.current?.(result);
    resolver.current = undefined;
    setOptions(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal open={!!options} onOpenChange={(open) => !open && close(false)} title={options?.title ?? ""}>
        <Dialog.Description asChild>
          <div className="mt-2 text-[13.5px] leading-relaxed text-muted">{options?.description ?? t("common.cannotUndo")}</div>
        </Dialog.Description>
        <div className="mt-6 flex justify-end gap-2">
          <Button onClick={() => close(false)}>{t("common.cancel")}</Button>
          <Button variant={options?.danger === false ? "primary" : "dangerSolid"} onClick={() => close(true)} autoFocus data-cy="confirmAction">
            {options?.confirmLabel ?? t("common.delete")}
          </Button>
        </div>
      </Modal>
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm must be used inside ConfirmProvider");
  return ctx;
}
