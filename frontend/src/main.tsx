import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import { createApi } from "./api.js";
import { Root } from "./Root.js";
import "./styles.css";

const container = document.getElementById("root");
if (!container) throw new Error("Elemento #root não encontrado");

createRoot(container).render(
  <StrictMode>
    <Root api={createApi()} />
  </StrictMode>,
);

// Instala o service worker (app instalável e aberto sem internet).
registerSW({ immediate: true });
