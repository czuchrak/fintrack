import { useEffect } from "react";

export function useDocumentTitle(title: string | undefined) {
  useEffect(() => {
    document.title = title ? `${title} · Fintrack.app` : "Fintrack.app";
  }, [title]);
}
