/** O login volta sempre em /callback: guarda a página pedida para abrir depois. */
const CHAVE = "samurai:destino";
const VALIDO = /^\/(?!callback$|login$)[a-z]+$/;

export function guardarDestino(caminho: string): void {
  if (VALIDO.test(caminho)) sessionStorage.setItem(CHAVE, caminho);
}

export function consumirDestino(): string {
  const caminho = sessionStorage.getItem(CHAVE);
  sessionStorage.removeItem(CHAVE);
  return caminho && VALIDO.test(caminho) ? caminho : "/";
}
