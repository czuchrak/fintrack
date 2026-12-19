import { createContext, lazy, Suspense, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

const EntrySheet = lazy(() => import("@/features/entries/EntrySheet"));

interface UiContextValue {
  openEntry: (ym?: number) => void;
  paletteOpen: boolean;
  setPaletteOpen: (open: boolean) => void;
}

const UiContext = createContext<UiContextValue | null>(null);

export function UiProvider({ children }: { children: ReactNode }) {
  const [entry, setEntry] = useState<{ open: boolean; ym?: number; key: number }>({ open: false, key: 0 });
  const [paletteOpen, setPaletteOpen] = useState(false);

  const openEntry = useCallback((ym?: number) => {
    setPaletteOpen(false);
    setEntry((e) => ({ open: true, ym, key: e.key + 1 }));
  }, []);

  const value = useMemo(() => ({ openEntry, paletteOpen, setPaletteOpen }), [openEntry, paletteOpen]);

  return (
    <UiContext.Provider value={value}>
      {children}
      {entry.key > 0 && (
        <Suspense fallback={null}>
          <EntrySheet key={entry.key} open={entry.open} editYm={entry.ym} onOpenChange={(open) => setEntry((e) => ({ ...e, open }))} />
        </Suspense>
      )}
    </UiContext.Provider>
  );
}

export function useUi() {
  const ctx = useContext(UiContext);
  if (!ctx) throw new Error("useUi must be used inside UiProvider");
  return ctx;
}
