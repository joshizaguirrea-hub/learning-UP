/**
 * services/reading-vocab.js — Vocabulario personal guardado desde lecturas (I/O Supabase).
 *
 * Complementa services/srs.js: una palabra tocada en una lectura no vive en
 * ningun catalogo estatico (ver data/units/*.js), asi que ademas de la fila
 * de repaso en `srs_cards` necesita guardar su TEXTO en `reading_vocab`
 * (ver sql/009_reading_vocab.sql). `getReadingVocab()` devuelve los items ya
 * con la MISMA forma que el vocabulario de catalogo ({id, term, translation,
 * example, language}) para que features/review.js los pueda mezclar sin
 * tratarlos distinto.
 */
import { supabase } from "../config/supabase.js";
import { ensureCards } from "./srs.js";
import { readingVocabId } from "../core/reading-vocab.js";

// 42P01 = Postgres "undefined_table". Si Joshua todavia NO corrio
// sql/009_reading_vocab.sql en Supabase, CUALQUIER consulta a esta tabla
// falla con ese codigo -- sin este guardian, funciones que antes SIEMPRE
// funcionaban (ej. "Reiniciar progreso" en settings.js, que ahora tambien
// llama resetReadingVocab) se romperian para todo el mundo hasta que se
// corra la migracion. Tratamos "la tabla no existe todavia" como "no hay
// nada que guardar/borrar", nunca como un error duro.
function isMissingTable(error) {
  return error?.code === "42P01";
}

/**
 * Guarda una palabra tocada en una lectura: su texto (reading_vocab) y su
 * entrada de repaso espaciado (srs_cards, reusando ensureCards -- DRY, ya
 * trae la fecha de hoy y el ease inicial correctos).
 * @param {string} userId
 * @param {{term: string, translation: string, example?: string, lang: string}} word
 * @returns {Promise<{ok: boolean, vocabId?: string, error?: string}>}
 */
export async function saveReadingWord(userId, word) {
  const term = String(word.term || "").trim();
  const translation = String(word.translation || "").trim();
  if (!term || !translation) return { ok: false, error: "Falta palabra o traduccion." };

  const vocabId = readingVocabId(term, word.lang);
  const { error } = await supabase.from("reading_vocab").upsert({
    user_id: userId,
    vocab_id: vocabId,
    term,
    translation,
    example: word.example || null,
    lang: word.lang || "en",
  });
  if (error) {
    if (isMissingTable(error)) {
      return { ok: false, error: "Falta correr la migracion sql/009_reading_vocab.sql en Supabase." };
    }
    return { ok: false, error: error.message };
  }

  await ensureCards(userId, [{ id: vocabId }]);
  return { ok: true, vocabId };
}

/**
 * Todo el vocabulario personal del usuario, con la MISMA forma que el
 * vocabulario de catalogo (ver data/units/index.js: vocabById/allVocab) para
 * que features/review.js lo pueda mezclar sin cambios en su logica.
 * @param {string} userId
 * @returns {Promise<Array<{id: string, term: string, translation: string, example: string, language: string}>>}
 */
export async function getReadingVocab(userId) {
  const { data, error } = await supabase
    .from("reading_vocab")
    .select("vocab_id, term, translation, example, lang")
    .eq("user_id", userId);
  if (error) return []; // tabla aun no existe o fallo de red -> sin vocabulario personal, no truena
  return (data || []).map((r) => ({
    id: r.vocab_id, term: r.term, translation: r.translation,
    example: r.example || "", language: r.lang || "en",
  }));
}

/** Borra TODO el vocabulario personal de lectura (reinicio del progreso). */
export async function resetReadingVocab(userId) {
  const { data, error } = await supabase
    .from("reading_vocab").delete().eq("user_id", userId).select("vocab_id");
  if (error && isMissingTable(error)) return { ok: true, count: 0 }; // nada que borrar todavia
  return error ? { ok: false, error: error.message } : { ok: true, count: (data || []).length };
}
