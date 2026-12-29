/**
 * services/jobs.js — Cliente del endpoint /jobs del Worker (busqueda de vacantes).
 *
 * DRY: mismo patron que services/bymax-ai.js -- un solo fetch, nunca lanza,
 * siempre devuelve { jobs, error }. La API key (RapidAPI/JSearch) vive SOLO en
 * el Worker (ver worker/README.md "Busca empleo"); el navegador nunca la ve.
 */
import { BYMAX_WORKER_URL, bymaxAiEnabled } from "../config/bymax.js";
import { countryFromText } from "../core/job-queries.js";

/**
 * Busca vacantes segun los filtros del alumno.
 * @param {object} p
 * @param {string} p.role - puesto buscado (obligatorio)
 * @param {string} [p.location] - ciudad/pais en texto libre (vacio = cualquiera)
 * @param {"remote"|"hybrid"|"onsite"|""} [p.modality]
 * @param {number} [p.page]
 * @returns {Promise<{jobs?:Array, error?:string}>}
 */
export async function searchJobs({ role, location = "", modality = "", page = 1 } = {}) {
  if (!bymaxAiEnabled) return { error: "La busqueda de empleos no esta disponible (Worker inactivo)." };
  const puesto = String(role || "").trim();
  if (!puesto) return { error: "Escribe el puesto que buscas." };
  try {
    const base = BYMAX_WORKER_URL.replace(/\/+$/, "");
    const res = await fetch(base + "/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: puesto, location, modality, page, country: countryFromText(location) }),
    });
    const data = await res.json().catch(() => ({}));
    if (data && Array.isArray(data.jobs)) return { jobs: data.jobs };
    if (res.status === 429 || (data && data.limite)) {
      return { error: data.error || "El buscador de empleos esta saturado hoy. Intenta manana.", limite: true };
    }
    if (data && data.error) {
      if (data.detail || data.status) {
        console.warn("[jobs] detalle tecnico (no se muestra al alumno):", data.status, data.detail);
      }
      const code = data.status ? " (codigo " + data.status + ")" : "";
      return { error: data.error + code };
    }
    return { error: "No pude buscar empleos ahora." };
  } catch (err) {
    console.error("[jobs] fallo de red:", err);
    return { error: "Sin conexion con el buscador de empleos." };
  }
}
