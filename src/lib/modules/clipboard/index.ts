// Presse-papiers : historique des textes copiés, tenu par le Rust (voir `modules/clipboard.rs`).

export interface ClipEntry {
  text: string;
  copiedAt: number;
}

/** Aperçu d'une entrée : première ligne, coupée si elle est longue. */
export function previewOf(text: string, max = 80): string {
  const firstLine = text.trim().split(/\r?\n/)[0] ?? "";
  return firstLine.length > max ? `${firstLine.slice(0, max - 1)}…` : firstLine;
}
