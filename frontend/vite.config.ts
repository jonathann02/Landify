import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { globalHeaders } from "./public/staticwebapp.config.json";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const { VITE_API_URL = "http://localhost:5111/api" } = loadEnv(mode, process.cwd(), "VITE_");
  const previewApi = VITE_API_URL.startsWith("/") || !VITE_API_URL ? "" : ` ${new URL(VITE_API_URL).origin}`;
  return {
    plugins: [react()],
    server: { port: 5174, strictPort: true },
    preview: {
      port: 5174,
      strictPort: true,
      headers: {
        ...globalHeaders,
        "Content-Security-Policy": globalHeaders["Content-Security-Policy"] + previewApi,
      },
    },
  };
});
