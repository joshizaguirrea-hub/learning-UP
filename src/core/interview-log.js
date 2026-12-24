/**
 * core/interview-log.js — Memoria del ENTRENADOR de entrevistas.
 *
 * Guarda cada entrevista (fecha, puesto, empresa, puntaje, mejoras y frases
 * modelo) y la "proxima cita" de entrenamiento. Con esto Bymax deja de ser solo
 * un reclutador de una sola vez: recuerda tus debilidades, mide tu progreso y te
 * agenda la siguiente sesion, como un coach personal.
 *
 * Persistencia simple en localStorage por usuario (sin backend para arrancar).
 */

const KEY = (userId) => `linguapath.interviews.${userId || "anon"}`;
const MAX_SESSIONS = 20;

/** Lee el log del usuario. Nunca lanza. */
export function getInterviewLog(userId) {
  const base = { sessions: [], nextAt: null };
  try {
    const raw = localStorage.getItem(KEY(userId));
    if (!raw) return base;
    return { ...base, ...JSON.parse(raw) };
  } catch {
    return base;
  }
}

function save(userId, log) {
  try { localStorage.setItem(KEY(userId), JSON.stringify(log)); }
  catch { /* sin storage: seguimos igual */ }
  return log;
}

/**
 * Registra una entrevista terminada.
 * @param {string} userId
 * @param {object} s - { role, company, seniority, score, improvements, tip,
 *   areas, errors, vocabSuggested }. `errors`/`vocabSuggested` vienen de
 *   core/feedback.js::parseFeedback -- son el material CONCRETO (frase mala
 *   -> frase correcta, palabras sugeridas) que Mathias usa despues para
 *   reforzar al alumno (ver lastCoachMaterial mas abajo).
 * @returns {{log, prev}} log actualizado y la sesion ANTERIOR (para comparar).
 */
export function recordInterview(userId, s) {
  const log = getInterviewLog(userId);
  const prev = log.sessions[0] || null; // la mas reciente antes de esta
  const entry = {
    at: new Date().toISOString(),
    role: s.role || "",
    company: s.company || "",
    seniority: s.seniority || "",
    score: Math.max(0, Math.min(100, Math.round(Number(s.score) || 0))),
    areas: s.areas || null,
    improvements: s.improvements || "",
    tip: s.tip || "",
    errors: Array.isArray(s.errors) ? s.errors.slice(0, 6) : [],
    vocabSuggested: Array.isArray(s.vocabSuggested) ? s.vocabSuggested.slice(0, 8) : [],
  };
  log.sessions.unshift(entry); // mas reciente primero
  if (log.sessions.length > MAX_SESSIONS) log.sessions.length = MAX_SESSIONS;
  save(userId, log);
  return { log, prev };
}

/**
 * Material de refuerzo de la ENTREVISTA mas reciente, listo para que Mathias
 * (coach de Speaking) lo retome: sus errores puntuales, vocabulario sugerido
 * y areas flojas (puntaje < 70). `null` si no hay ninguna entrevista todavia.
 *
 * POR QUE SEPARADO de lastImprovements(): esa funcion solo devuelve el texto
 * libre "A mejorar" (para el prompt de la SIGUIENTE entrevista con Susan).
 * Esto devuelve datos ESTRUCTURADOS (para pintar tarjetas en un sidebar y
 * para armar el contexto de Mathias) -- dos consumidores distintos, DRY roto
 * a proposito: mezclar ambos formatos en una sola funcion los haria fragiles.
 * @param {string} userId
 * @returns {null | {role, company, at, score, improvements, errors, vocabSuggested, weakAreas}}
 */
export function lastCoachMaterial(userId) {
  const log = getInterviewLog(userId);
  const last = log.sessions[0];
  if (!last) return null;
  const weakAreas = (last.areas || []).filter((a) => (a.value ?? 100) < 70);
  const hasMaterial = last.errors?.length || last.vocabSuggested?.length || weakAreas.length || last.improvements;
  if (!hasMaterial) return null;
  return {
    role: last.role, company: last.company, at: last.at, score: last.score,
    improvements: last.improvements, errors: last.errors || [],
    vocabSuggested: last.vocabSuggested || [], weakAreas,
  };
}

/** Agenda la proxima cita de entrenamiento (ISO). */
export function setNextAppointment(userId, iso) {
  const log = getInterviewLog(userId);
  log.nextAt = iso;
  return save(userId, log);
}

/** Borra la proxima cita (ya cumplida o cancelada). */
export function clearNextAppointment(userId) {
  const log = getInterviewLog(userId);
  log.nextAt = null;
  return save(userId, log);
}

/** Texto de las areas de mejora de la ultima entrevista (para que el coach las retome). */
export function lastImprovements(userId) {
  const log = getInterviewLog(userId);
  return (log.sessions[0] && log.sessions[0].improvements) || "";
}

/**
 * Genera un archivo .ics (calendario) para la cita y dispara su descarga.
 * Universal: sirve para Google Calendar, Outlook, Apple Calendar, etc.
 */
export function downloadIcs({ startIso, title, description }) {
  const dt = (iso) => new Date(iso).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const start = dt(startIso);
  const end = dt(new Date(new Date(startIso).getTime() + 30 * 60000).toISOString());
  const uid = "int-" + Date.now() + "@learning-up";
  const esc = (t) => String(t || "").replace(/[,;\\]/g, (m) => "\\" + m).replace(/\n/g, "\\n");
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Learning UP//Coach//ES",
    "BEGIN:VEVENT", "UID:" + uid, "DTSTAMP:" + dt(new Date().toISOString()),
    "DTSTART:" + start, "DTEND:" + end,
    "SUMMARY:" + esc(title),
    "DESCRIPTION:" + esc(description),
    "BEGIN:VALARM", "TRIGGER:-PT30M", "ACTION:DISPLAY",
    "DESCRIPTION:" + esc(title), "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "entrevista-coach.ics";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
