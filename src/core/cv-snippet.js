/**
 * core/cv-snippet.js — Recorta el CV guardado del alumno (student_profiles.cv_text,
 * ver features/job-search.js) a un fragmento corto y limpio.
 *
 * UN SOLO PUNTO DE VERDAD para "cuanto CV mostramos": lo usan el contexto que
 * se le manda a Mathias (features/speaking-assistant.js) y la tarjeta visual
 * del panel lateral (features/coach-sidebar.js), asi no hay dos recortes
 * distintos del mismo texto.
 *
 * @param {string} cvText - texto crudo del CV (puede venir vacio/null).
 * @param {number} [maxLen] - largo maximo del fragmento.
 * @returns {string} fragmento limpio (sin saltos de linea raros) o "" si no hay CV.
 */
export function cvSnippet(cvText, maxLen = 220) {
  const clean = String(cvText || "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  return clean.length > maxLen ? clean.slice(0, maxLen).trim() + "\u2026" : clean;
}
