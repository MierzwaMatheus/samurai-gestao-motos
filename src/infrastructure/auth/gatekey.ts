/** Endereço e client do GateKey, um par por ambiente. */
export const GATEKEY_ISSUER = (import.meta.env.VITE_GATEKEY_ISSUER || "").trim();
export const GATEKEY_CLIENT_ID = (
  import.meta.env.VITE_GATEKEY_CLIENT_ID || ""
).trim();

if (!GATEKEY_ISSUER || !GATEKEY_CLIENT_ID) {
  console.warn(
    "GateKey não configurado. Defina VITE_GATEKEY_ISSUER e VITE_GATEKEY_CLIENT_ID."
  );
}
