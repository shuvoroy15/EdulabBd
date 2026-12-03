import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const isDeploymentBuild =
    process.env.CI === "true" ||
    process.env.NETLIFY === "true" ||
    process.env.VERCEL === "1";
  const apiUrl =
    env.VITE_API_URL ||
    (isDeploymentBuild ? "" : "http://localhost:5000/api");

  if (mode === "production") {
    if (!apiUrl) {
      throw new Error("VITE_API_URL must be configured for production builds.");
    }

    let parsedApiUrl;

    try {
      parsedApiUrl = new URL(apiUrl);
    } catch {
      throw new Error("VITE_API_URL must be an absolute HTTPS URL in production.");
    }

    const apiPath = parsedApiUrl.pathname.replace(/\/+$/, "");
    const isLocalApi =
      ["localhost", "127.0.0.1", "[::1]"].includes(parsedApiUrl.hostname);
    if (!apiPath.toLowerCase().endsWith("/api")) {
      throw new Error("VITE_API_URL must use HTTPS and end in /api in production.");
    }

    if (parsedApiUrl.protocol !== "https:" && !(isLocalApi && !isDeploymentBuild)) {
      throw new Error("VITE_API_URL must use HTTPS and end in /api in production.");
    }
  }

  return {
    plugins: [react()],
    server: { port: 5173, strictPort: true },
  };
});
