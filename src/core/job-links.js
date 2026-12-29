/**
 * core/job-links.js — Enlaces de busqueda en otras fuentes de empleo
 * (Google Jobs, LinkedIn, Indeed CR, Computrabajo CR).
 *
 * Solo ARMAN la URL de busqueda. No scrapeamos esos sitios: sus terminos lo
 * prohiben y cambian su HTML seguido. El alumno abre el enlace y ve el
 * resultado en su navegador, igual que si lo buscara a mano.
 *
 * Puro (sin DOM ni red) para poder probarlo aparte.
 */

const enc = encodeURIComponent;

/** "Asistente Administrativo" -> "asistente-administrativo" (sin tildes). */
export function slugify(text) {
  return String(text || "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const SOURCES = [
  {
    label: "Google Jobs",
    url: ({ q, place }) => `https://www.google.com/search?q=${enc(`${q} jobs ${place}`.trim())}&ibp=htl;jobs`,
  },
  {
    label: "LinkedIn",
    url: ({ q, place }) => `https://www.linkedin.com/jobs/search/?keywords=${enc(q)}&location=${enc(place)}`,
  },
  {
    label: "Indeed CR",
    url: ({ q, place }) => `https://cr.indeed.com/jobs?q=${enc(q)}&l=${enc(place)}`,
  },
  {
    label: "Computrabajo CR",
    url: ({ q }) => `https://cr.computrabajo.com/trabajo-de-${slugify(q)}`,
  },
];

/**
 * Enlaces a la misma busqueda en cada fuente.
 * @param {{ role: string, location?: string }} search
 * @returns {{ label: string, url: string }[]} vacio si no hay puesto
 */
export function externalSearchLinks({ role, location = "" }) {
  const q = String(role || "").trim();
  if (!q) return [];
  const place = String(location || "").trim();
  return SOURCES.map((source) => ({ label: source.label, url: source.url({ q, place }) }));
}
