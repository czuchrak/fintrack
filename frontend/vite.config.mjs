import { fileURLToPath, URL } from "node:url";
import { readFileSync } from "node:fs";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

const { version } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const hmrClientPort = env.HMR_CLIENT_PORT ? Number(env.HMR_CLIENT_PORT) : undefined;

  return {
    base: `${env.VITE_PUBLIC_URL || ""}/`,
    plugins: [react()],
    resolve: {
      alias: {
        src: fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    define: {
      "import.meta.env.VITE_VERSION": JSON.stringify(version),
    },
    server: {
      port: 3000,
      strictPort: true,
      hmr: hmrClientPort ? { clientPort: hmrClientPort } : undefined,
    },
    build: {
      outDir: "ClientApp",
      emptyOutDir: true,
      sourcemap: false,
    },
  };
});
