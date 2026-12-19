import { fileURLToPath, URL } from "node:url";
import { readFileSync } from "node:fs";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const { version } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    base: `${env.VITE_PUBLIC_URL || ""}/`,
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    define: {
      "import.meta.env.VITE_VERSION": JSON.stringify(version),
    },
    optimizeDeps: {
      // Lazily loaded pages pull these in; pre-bundling avoids a dev-server reload on first visit.
      include: [
        "react-hook-form",
        "@hookform/resolvers/zod",
        "zod",
        "cmdk",
        "@dnd-kit/core",
        "@dnd-kit/sortable",
        "@dnd-kit/utilities",
        "echarts/core",
        "echarts/charts",
        "echarts/components",
        "echarts/renderers",
      ],
    },
    server: {
      port: 3000,
      strictPort: true,
      // Lets http://localhost:3000 talk to the local backend; via https://localhost:5001 the backend serves /api itself.
      proxy: {
        "/api": { target: env.API_PROXY_TARGET || "https://localhost:5001", changeOrigin: true, secure: false },
      },
    },
    build: {
      outDir: "ClientApp",
      emptyOutDir: true,
      sourcemap: false,
      chunkSizeWarningLimit: 1200,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes("node_modules/echarts") || id.includes("node_modules/zrender")) return "charts";
            if (id.includes("node_modules/firebase") || id.includes("node_modules/@firebase")) return "firebase";
          },
        },
      },
    },
    test: {
      environment: "node",
      include: ["src/**/*.test.ts"],
    },
  };
});
