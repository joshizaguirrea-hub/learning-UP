/**
 * core/speaking-log.js — "Memoria entre charlas" de Mathias (Habla libre).
 *
 * Al cerrar una charla libre con Mathias (features/speaking-assistant.js), se
 * guarda un resumen corto (consejo final + vocabulario sugerido + areas a
 * mejorar) para que la PROXIMA vez que el alumno abra "Habla con Mathias" el
 * panel lateral le recuerde de que hablaron, igual que ya hace el panel de
 * refuerzo post-entrevista (ver features/coach-sidebar.js) pero para
 * CUALQUIER charla libre, no solo despues de una entrevista.
 *
 * Persistencia simple en localStorage por usuario (mismo patron que
 * core/speaking-score.js). Guarda solo la sesion MAS RECIENTE -- no es un
 * historico, es "que veniamos viendo".
 */

const KEY = (userId) => `linguapath.speaking-log.${userId || "anon"}`;

/**
 * Lee el resumen de la ultima charla libre con Mathias. Nunca lanza.
 * @param {string} userId
 * @returns {null | {at:string, advice:string, vocabSuggested:Array, weakAreas:Array}}
 */
export function lastSpeakingSession(userId) {
  try {
    const raw = localStorage.getItem(KEY(userId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Guarda el resumen de la charla que acaba de terminar (sobreescribe la
 * anterior: es "lo mas reciente", no un historico acumulado).
 * @param {string} userId
 * @param {object} p
 * @param {string} [p.advice] - consejo final de Mathias (parseFeedback().sections)
 * @param {Array} [p.vocabSuggested] - vocabulario que le hizo falta
 * @param {Array} [p.weakAreas] - areas a reforzar (parseFeedback().areas)
 */
export function recordSpeakingSession(userId, { advice = "", vocabSuggested = [], weakAreas = [] } = {}) {
  try {
    localStorage.setItem(KEY(userId), JSON.stringify({
      at: new Date().toISOString(), advice, vocabSuggested, weakAreas,
    }));
  } catch { /* localStorage lleno o bloqueado: no es critico, se ignora */ }
}
