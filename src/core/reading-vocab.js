/**
 * core/reading-vocab.js — Vocabulario PERSONAL guardado desde una lectura
 * (logica pura, sin DOM ni I/O).
 *
 * Pedido de Joshua (diferenciador "lectura interactiva"): tocar CUALQUIER
 * palabra de un texto de lectura (no solo las del glosario de la unidad),
 * ver su traduccion al instante y, si quiere, guardarla a su repaso diario
 * (SRS). Ver docs/DECISIONS.md (ADR-011) para el porque completo.
 */
import { slugify } from "./job-links.js";

/** Id estable para una palabra guardada desde lectura: "rv:<lang>:<slug>".
 * Prefijo "rv:" para no chocar jamas con los ids de catalogo (ej. "wc-1"). */
export function readingVocabId(term, lang) {
  return `rv:${lang || "en"}:${slugify(term)}`;
}
