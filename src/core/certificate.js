/**
 * core/certificate.js — Datos del CERTIFICADO DE NIVEL (logica pura).
 *
 * Pedido de Joshua (diferenciador competitivo, inspirado en el Duolingo
 * English Test pero honesto sobre lo que es): al completar TODAS las
 * unidades de un nivel MCER, el alumno gana un certificado descargable con
 * el promedio real de sus examenes -- no un diploma generico de "completo".
 *
 * Reusa core/passport.js (buildPassport ya sabe que unidades tienen sello y
 * su puntaje real) en vez de reinventar la deteccion de "nivel completo":
 * un sello = examen final aprobado, mismo evento para ambas features.
 *
 * Sin DOM ni I/O -> testeable a mano.
 */

/**
 * Info del certificado para un nivel, a partir de sus entradas de pasaporte
 * (ver buildPassport, ya filtradas a un solo nivel MCER).
 * @param {Array<{unit, earned: boolean, stampedAt: string|null, score: number|null}>} entries
 * @returns {{earned: boolean, avgScore: number|null, completedAt: string|null, unitCount: number}}
 *   `earned` es false si la lista esta vacia (nivel sin unidades todavia) o
 *   si falta al menos un sello. `avgScore` es null si ningun examen trae
 *   puntaje numerico (nunca se inventa un numero). `completedAt` es la fecha
 *   del ULTIMO sello (el dia que de verdad se termino el nivel).
 */
export function levelCertificateData(entries) {
  const list = entries || [];
  const earned = list.length > 0 && list.every((e) => e.earned);
  if (!earned) return { earned: false, avgScore: null, completedAt: null, unitCount: list.length };

  const scores = list.map((e) => e.score).filter((s) => typeof s === "number");
  const avgScore = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;

  const dates = list.map((e) => e.stampedAt).filter(Boolean).sort();
  const completedAt = dates.length ? dates[dates.length - 1] : null;

  return { earned: true, avgScore, completedAt, unitCount: list.length };
}
