import { redactContactInfo } from "./pii-redact.js";

/**
 * core/job-queries.js — Motor PURO de "Recomiendame vacantes con mi CV".
 *
 * Mismo patron que core/job-match.js: 1) buildJobQueriesPrompt() arma lo que se
 * manda a la IA (el CV), 2) parseJobQueries() convierte su respuesta en
 * busquedas listas para JSearch, 3) countryFromText() saca el pais (codigo
 * ISO) de la ubicacion, porque JSearch busca por defecto en EE. UU.
 * Sin DOM, sin red: testeable con node. El prompt vive en el Worker
 * (JOB_QUERIES_PROMPT, mode: "job-queries").
 *
 * PRIVACIDAD: el CV llega aqui en memoria; nunca se guarda desde este modulo.
 */

export const MAX_QUERIES = 2;

const MODALITIES = ["remote", "hybrid", "onsite"];

// Orden importa: el primer patron que calza gana. Default: "us" (lo mismo que
// JSearch usa por si solo), asi una ubicacion vacia busca en remoto global.
const COUNTRY_RULES = [
  [/costa\s*rica/i, "cr"],
  [/m[eé]xico/i, "mx"],
  [/guatemala/i, "gt"],
  [/el\s*salvador/i, "sv"],
  [/honduras/i, "hn"],
  [/nicaragua/i, "ni"],
  [/panam[aá]/i, "pa"],
  [/colombia/i, "co"],
  [/espa[nñ]a/i, "es"],
  [/argentina/i, "ar"],
  [/chile/i, "cl"],
  [/\bper[uú]\b/i, "pe"],
  [/\b(estados\s*unidos|usa|united\s*states)\b/i, "us"],
];

/**
 * Pais (ISO 2 letras, minusculas) que se le pide a JSearch segun la ubicacion.
 * @param {string} location - texto libre, ej. "San Jose, Costa Rica"
 * @returns {string} codigo de pais, "us" si no reconoce ninguno
 */
export function countryFromText(location) {
  const text = String(location || "");
  const rule = COUNTRY_RULES.find(([pattern]) => pattern.test(text));
  return rule ? rule[1] : "us";
}

/**
 * Arma el contenido que se manda a la IA (mode: "job-queries").
 * @param {object} p
 * @param {string} p.cvText - CV o resumen pegado por el alumno
 * @returns {string}
 */
export function buildJobQueriesPrompt({ cvText }) {
  return `CV / PERFIL DEL CANDIDATO:\n${redactContactInfo(String(cvText || "").trim())}`;
}

/**
 * Parsea la respuesta de la IA: lineas "BUSQUEDA n: puesto | ubicacion | modalidad".
 * Tolerante: ignora lineas mal formadas y nunca devuelve mas de MAX_QUERIES.
 * @param {string} text
 * @returns {Array<{role:string, location:string, modality:string}>}
 */
export function parseJobQueries(text) {
  const lineRe = /^\s*BUSQUEDA\s*\d*\s*:\s*(.+)$/gim;
  const queries = [];
  for (const match of String(text || "").matchAll(lineRe)) {
    const [role = "", location = "", modality = ""] = match[1].split("|").map((part) => part.trim());
    if (!role) continue;
    queries.push({ role, location, modality: normalizeModality(modality) });
    if (queries.length === MAX_QUERIES) break;
  }
  return queries;
}

function normalizeModality(value) {
  const lower = value.toLowerCase();
  return MODALITIES.includes(lower) ? lower : "";
}
