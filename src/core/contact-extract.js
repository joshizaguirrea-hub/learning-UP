/**
 * core/contact-extract.js — Extrae datos de CONTACTO (correo, telefono,
 * direccion) del texto crudo de un CV ya subido por el cliente.
 *
 * POR QUE EXISTE: el cliente sube su CV para reestructurarlo (ver
 * features/cv-coach.js) y ese CV YA TRAE sus datos de contacto en el 90% de
 * los casos (es lo primero que pone cualquier CV). Antes esos datos se
 * perdian: el coach los usaba para el prompt de la IA pero nunca llegaban al
 * perfil del alumno. Esto los RESCATA del texto para prellenar el perfil;
 * lo que no se encuentre, se le pregunta al cliente (ver cv-coach.js).
 *
 * Puro y testeable (sin DOM, sin red). Heuristico a proposito: mejor un dato
 * bien encontrado y dos vacios que inventar algo que no esta en el CV.
 */

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;

// Telefono: admite +52, espacios, guiones, parentesis. Exige 7-15 digitos en
// total para no agarrar numeros sueltos (un RFC, un anio, etc.).
const PHONE_RE = /(\+?\d[\d\s().-]{6,17}\d)/;

// Palabras que delatan una linea de DIRECCION en CVs hispanohablantes/ingles.
const ADDRESS_WORDS =
  /\b(calle|avenida|av\.|col\.|colonia|fracc\.|blvd|boulevard|street|st\.|ave\.|city|ciudad|c\.?p\.?|zip|cp\s*\d{4,5})\b/i;

/** Cuenta digitos de un string (para validar que un match de telefono sirva). */
function digitCount(s) {
  return (String(s).match(/\d/g) || []).length;
}

/**
 * Busca el primer correo valido en el texto.
 * @returns {string} correo encontrado o "" si no hay.
 */
export function extractEmail(text) {
  const m = EMAIL_RE.exec(String(text || ""));
  return m ? m[0] : "";
}

/**
 * Busca el primer telefono con pinta real (7 a 15 digitos) en el texto.
 * @returns {string} telefono encontrado (tal cual aparece) o "" si no hay.
 */
export function extractPhone(text) {
  for (const line of String(text || "").split("\n")) {
    const m = PHONE_RE.exec(line);
    if (m && digitCount(m[1]) >= 7 && digitCount(m[1]) <= 15) return m[1].trim();
  }
  return "";
}

/**
 * Busca una linea que PAREZCA direccion (contiene palabras tipicas de
 * direccion). Heuristico: puede fallar, por eso siempre es editable despues.
 * @returns {string} linea candidata o "" si no hay ninguna que calce.
 */
export function extractAddress(text) {
  const lines = String(text || "").split("\n").map((l) => l.trim()).filter(Boolean);
  // Solo miramos el ENCABEZADO (primeras ~12 lineas): la direccion de contacto
  // siempre va arriba del CV, nunca en medio de "Professional Experience".
  for (const line of lines.slice(0, 12)) {
    if (line.length > 120) continue; // un parrafo largo no es una direccion
    if (ADDRESS_WORDS.test(line)) return line;
  }
  return "";
}

/**
 * Extrae los 3 campos de contacto de un CV crudo.
 * @param {string} text - texto plano del CV (ya extraido del PDF/DOCX/TXT).
 * @returns {{email:string, phone:string, address:string}}
 */
export function extractContactInfo(text) {
  return {
    email: extractEmail(text),
    phone: extractPhone(text),
    address: extractAddress(text),
  };
}

/** True si encontramos AL MENOS un dato de contacto (para decidir si mostrar
 * el panel de confirmacion o no molestar al cliente). */
export function hasAnyContactInfo(info) {
  return !!(info && (info.email || info.phone || info.address));
}
