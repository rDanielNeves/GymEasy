import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { palette } from "./src/theme.js";

export default defineConfig({
  plugins: [
    react(),
    // Instalável no celular e abre sem internet. Os dados (/api) nunca vão para o
    // cache do service worker: quem cuida deles é a fila de envio do app.
    VitePWA({
      // A versão nova só entra quando o app é aberto de novo: nunca recarrega a
      // página no meio de um treino.
      registerType: "prompt",
      manifest: {
        name: "GymEasy",
        short_name: "GymEasy",
        description: "Seus treinos, cargas e medidas, mesmo sem internet na academia.",
        lang: "pt-BR",
        start_url: "/",
        display: "standalone",
        theme_color: palette.background,
        background_color: palette.background,
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/api\//],
        // Fontes e ícones também ficam guardados para abrir sem internet.
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
      },
    }),
  ],
  server: {
    port: 5173,
    // Em desenvolvimento, /api vai para o backend (npm run dev -w @gymeasy/backend).
    proxy: {
      "/api": "http://localhost:3000",
    },
  },
  test: {
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"],
    setupFiles: ["tests/setup.ts"],
    passWithNoTests: false,
    // Testes de tela com digitação letra a letra passam de 5 s quando a suíte
    // inteira roda em paralelo numa máquina carregada.
    testTimeout: 15_000,
  },
});
