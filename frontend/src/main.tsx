import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "@/i18n";
import "@/config/firebase";
import { env } from "@/config/env";
import App from "./App";

if (env.prodMode) {
  const original = window.console;
  original.log(
    "%c%s",
    "color: red; font-size: 14px; padding: 6px;",
    "UWAGA / WARNING: To miejsce jest tylko dla programistów — nie wklejaj tu żadnych skryptów. This console is for developers only — do not paste any scripts here.",
  );
  window.console = { ...original, log: () => undefined, warn: () => undefined };
}

// The previous version could register a service worker; remove any leftover registration.
navigator.serviceWorker?.getRegistrations?.().then((registrations) => registrations.forEach((r) => r.unregister())).catch(() => undefined);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
