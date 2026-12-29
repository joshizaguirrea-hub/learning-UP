/**
 * core/pii-redact.js — Oculta datos de contacto antes de mandar un CV a la IA.
 *
 * Para buscar vacantes o medir el match, la IA no necesita correo, telefono
 * ni enlaces personales. Los cambiamos por marcas genericas. Puro: sin DOM,
 * sin red, testeable con node.
 *
 * Limites honestos: no es un detector perfecto. Los nombres y las direcciones
 * postales NO se ocultan. Los anios de experiencia ("2019 - 2022") se respetan
 * a proposito: no son telefonos y el match los necesita.
 */

const URL_RE = /\b(?:https?:\/\/|www\.)\S+|\b(?:linkedin|github)\.com\/\S+/gi;
const EMAIL_RE = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
// Corridas de digitos con separadores tipicos de telefono: 506 2222-3333, +1 (555) 123 4567.
const NUMBER_RUN_RE = /\+?\d[\d\s().-]{6,}\d/g;
const YEAR_RANGE_RE = /^(?:19|20)\d{2}\D+(?:19|20)\d{2}$/;

/** Una corrida numerica es telefono si tiene 8+ digitos y no es un rango de anios. */
function looksLikePhone(run) {
  const digits = run.replace(/\D/g, "");
  if (digits.length < 8) return false;
  return !YEAR_RANGE_RE.test(run.trim());
}

/**
 * Reemplaza enlaces, correos y telefonos por marcas. El orden importa: primero
 * los enlaces (que pueden contener un correo) y al final los numeros.
 * @param {string} text
 * @returns {string}
 */
export function redactContactInfo(text) {
  return String(text || "")
    .replace(URL_RE, "[enlace]")
    .replace(EMAIL_RE, "[correo]")
    .replace(NUMBER_RUN_RE, (run) => (looksLikePhone(run) ? "[telefono]" : run));
}
