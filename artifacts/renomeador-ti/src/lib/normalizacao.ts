const CHARS_INVALIDOS = /[\\/:*?"<>|]/g;

export function normalizarTexto(texto: string): string {
  return texto
    .toUpperCase()
    .replace(CHARS_INVALIDOS, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizarNome(nome: string): string {
  return normalizarTexto(nome);
}

export function normalizarObjeto(objeto: string): string {
  return normalizarTexto(objeto);
}

export function validarCampo(valor: string): boolean {
  return valor.trim().length > 0;
}

export function validarCompetencia(valor: string): boolean {
  return /^\d{6}$/.test(valor.trim());
}

export function temCaracteresInvalidos(valor: string): boolean {
  return CHARS_INVALIDOS.test(valor);
}

export function formatarTamanho(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
