import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  // Giữ tương thích với code cũ của CRA: đọc biến REACT_APP_* từ .env
  // và thay process.env.REACT_APP_API_URL lúc build.
  const env = loadEnv(mode, process.cwd(), "REACT_APP_");

  return {
    plugins: [react()],
    envPrefix: "REACT_APP_",
    define: {
      "process.env.REACT_APP_API_URL": JSON.stringify(env.REACT_APP_API_URL ?? ""),
      "process.env.REACT_APP_STOREFRONT_URL": JSON.stringify(env.REACT_APP_STOREFRONT_URL ?? ""),
    },
    server: { port: 3001 },
    preview: { port: 3001 },
    build: {
      outDir: "dist",
      sourcemap: false,
    },
  };
});
