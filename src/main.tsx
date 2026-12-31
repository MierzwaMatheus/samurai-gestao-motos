import { createRoot } from "react-dom/client";
import {
  createSessionStorageRefreshStore,
  GateKeyProvider,
} from "@gatekey/react";
import App from "./App";
import {
  GATEKEY_CLIENT_ID,
  GATEKEY_ISSUER,
} from "./infrastructure/auth/gatekey";
import { guardarDestino } from "./infrastructure/auth/destinoLogin";
import "./index.css";

const refreshStorage = createSessionStorageRefreshStore("samurai:rt");
guardarDestino(window.location.pathname);

createRoot(document.getElementById("root")!).render(
  <GateKeyProvider
    issuer={GATEKEY_ISSUER}
    clientId={GATEKEY_CLIENT_ID}
    redirectUri={`${window.location.origin}/callback`}
    postLogoutRedirectUri={`${window.location.origin}/`}
    scopes={["openid", "profile", "email", "offline_access"]}
    refreshStorage={refreshStorage}
  >
    <App />
  </GateKeyProvider>
);

/**
 * Registro do Service Worker — issue #13, ciclo 4.
 *
 * Só registra em PRODUÇÃO (`import.meta.env.PROD === true`). Em dev
 * o vite dev server reescreve requests de `/sw.js` e o cache do SW
 * atrapalha o hot-reload, então pulamos o registro.
 *
 * Estratégia do SW: stale-while-revalidate para o bucket público
 * `fotos` do Supabase Storage. Ver `public/sw.js` para detalhes.
 *
 * Validação manual (depois do gate): DevTools → Application → Service
 * Workers mostra o SW ativo; Network mostra `(ServiceWorker)` ou
 * `(disk cache)` em revisitas.
 */
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js")
      .catch(err => {
        // Falha no registro é tolerável — degrada para "sem cache",
        // que é o comportamento antigo. Não bloqueia o app.
        console.warn("[sw] Falha ao registrar Service Worker:", err);
      });
  });
}
