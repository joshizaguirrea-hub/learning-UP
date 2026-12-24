/**
 * core/writing-score.js — "Writing Score": metrica de progreso en ESCRITURA.
 *
 * Mismo patron que core/speaking-score.js (DRY a proposito: misma forma de
 * dato, mismo motivo de ser -- un numero que sube, medible y simple). Se nutre
 * del PUNTAJE que YA calcula bymax-session.js al cerrar una clase de Writing
 * guiada por IA (reusa parseFeedback(), ver generateNotebook() en
 * features/bymax-session.js) -- no hace ninguna llamada nueva a la IA, solo
 * persiste un numero que antes se calculaba y se tiraba.
 *
 * Persistencia simple en localStorage por usuario (sin backend para arrancar).
 */

const KEY = (userId) => `linguapath.writing.${userId || "anon"}`;

/** Lee el estado del Writing Score de un usuario. Nunca lanza. */
export function getWritingScore(userId) {
  const base = { best: 0, avg: 0, sessions: 0, last: 0, lastAt: null };
  try {
    const raw = localStorage.getItem(KEY(userId));
    if (!raw) return base;
    return { ...base, ...JSON.parse(raw) };
  } catch {
    return base;
  }
}

/**
 * Registra una nueva sesion de escritura (con IA) y devuelve el estado actualizado.
 * @param {string} userId
 * @param {number} score - puntaje 0..100 de la sesion
 */
export function recordWritingScore(userId, score) {
  const s = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
  const cur = getWritingScore(userId);
  const sessions = cur.sessions + 1;
  const avg = Math.round((cur.avg * cur.sessions + s) / sessions);
  const next = {
    best: Math.max(cur.best, s),
    avg,
    sessions,
    last: s,
    lastAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(KEY(userId), JSON.stringify(next));
  } catch {
    /* si no hay storage, igual devolvemos el calculo */
  }
  return next;
}
