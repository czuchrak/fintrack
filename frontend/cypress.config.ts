import { defineConfig } from "cypress";
import { coverageTasks } from "./cypress/plugins/coverage";
import { emulatorTasks } from "./cypress/plugins/emulator";

/**
 * Runs against the local E2E stack: Vite (`npm run e2e:web`), the API in the E2E environment and the Firebase Auth
 * emulator (`npm run e2e:emulator`). See README for the full setup.
 */
export default defineConfig({
  viewportWidth: 1400,
  viewportHeight: 1000,
  defaultCommandTimeout: 10_000,
  retries: { runMode: 1, openMode: 0 },
  e2e: {
    baseUrl: "http://localhost:3100",
    env: {
      authEmulatorUrl: "http://127.0.0.1:9099",
    },
    setupNodeEvents(on, config) {
      on("task", { ...emulatorTasks(config.env.authEmulatorUrl as string), ...coverageTasks() });
      return config;
    },
  },
});
