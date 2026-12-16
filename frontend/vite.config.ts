import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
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
