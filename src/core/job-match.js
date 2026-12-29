import { redactContactInfo } from "./pii-redact.js";

/**
 * core/job-match.js — Motor PURO del match "vacante vs mi CV".
 *
 * Mismo patron que core/feedback.js: 1) buildJobMatchPrompt() arma la pregunta
 * con instrucciones de formato FIJO para la IA, 2) parseJobMatch() convierte
 * esa respuesta en un objeto listo para pintar. Sin DOM, sin red: testeable
 * con node. El fetch vive en services/bymax-ai.js (mode: "job-match", ver
 * worker/bymax-worker.js JOB_MATCH_PROMPT para el contrato exacto del formato).
 *
 * PRIVACIDAD: antes de salir a la IA, el CV pasa por redactContactInfo()
 * (correo, telefono y enlaces se ocultan). El CV completo solo queda guardado
 * si el alumno lo decide (ver features/job-search.js).
 */

const VERDICT_TONE = {
  "postula ya": "emerald",
  "postula con ajustes": "amber",
  "no es tu momento todavia": "rose",
};

/**
 * Arma la pregunta que se manda a la IA (mode: "job-match").
 * @param {object} p
 * @param {string} p.jobTitle
 * @param {string} p.jobDescription
 * @param {string} p.cvText - CV o resumen de habilidades pegado por el alumno
 * @returns {string}
 */
export function buildJobMatchPrompt({ jobTitle, jobDescription, cvText }) {
  const cv = redactContactInfo((cvText || "").trim());
  return `VACANTE: ${jobTitle || "(sin titulo)"}\n\nDESCRIPCION DE LA VACANTE:\n${jobDescription || "(sin descripcion)"}\n\n` +
    (cv ? `CV / PERFIL DEL CANDIDATO:\n${cv}` : "CV / PERFIL DEL CANDIDATO: (el candidato no pego su CV todavia)");
}

/**
 * Parsea la respuesta de la IA al formato fijo de JOB_MATCH_PROMPT.
 * Tolerante: si una seccion no viene, se deja vacia (nunca se inventa nada).
 * @param {string} text
 * @returns {{score:number, level:string, have:string[], missing:string[], verdict:string, tone:string, advice:string}}
 */
export function parseJobMatch(text) {
  const t = String(text || "");

  const scoreMatch = t.match(/MATCH:\s*(\d{1,3})/i);
  const score = scoreMatch ? Math.max(0, Math.min(100, Number(scoreMatch[1]))) : 0;

  const levelMatch = t.match(/NIVEL:\s*(.+)/i);
  const level = levelMatch ? levelMatch[1].trim() : "";

  const verdictMatch = t.match(/VEREDICTO:\s*(.+)/i);
  const verdict = verdictMatch ? verdictMatch[1].trim() : "";
  const tone = VERDICT_TONE[verdict.toLowerCase()] || "slate";

  const adviceMatch = t.match(/CONSEJO:\s*(.+)/i);
  const advice = adviceMatch ? adviceMatch[1].trim() : "";

  const have = extractBullets(t, "CUMPLES");
  const missing = extractBullets(t, "TE FALTA");

  return { score, level, have, missing, verdict, tone, advice };
}

/** Extrae las lineas "- algo" entre una etiqueta y la siguiente etiqueta en MAYUSCULAS. */
function extractBullets(text, label) {
  const re = new RegExp(label + ":\\s*\\n([\\s\\S]*?)(?=\\n[A-ZÁÉÍÓÚÑ ]+:|$)", "i");
  const m = text.match(re);
  if (!m) return [];
  return m[1]
    .split("\n")
    .map((l) => l.replace(/^[-*]\s*/, "").trim())
    .filter(Boolean);
}
