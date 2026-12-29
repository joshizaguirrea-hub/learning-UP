/**
 * features/coach-sidebar.js — Panel lateral "Tu guia de refuerzo" de Mathias.
 *
 * PEDIDO DE JOSHUA: Mathias (profe de Speaking) queda conectado DIRECTO con
 * las entrevistas -- retoma los errores puntuales y las areas flojas de la
 * ULTIMA entrevista (conducida por Susan, ver features/interview.js) y los
 * deja siempre a la vista mientras practica con el alumno, con el MISMO
 * lenguaje visual que "Tu guia de clase" (ver features/grammar-sidebar.js):
 * material concreto, estructura y practica -- no solo charla libre.
 *
 * Presentacion pura: recibe el material ya armado por
 * core/interview-log.js::lastCoachMaterial() y las fortalezas del CV (si el
 * alumno lo guardo, ver features/speaking-assistant.js) y solo pinta tarjetas.
 * No llama a la IA ni hace red por si mismo.
 */
import { el } from "../ui/dom.js";
import { ICONS } from "../ui/icons.js";
import { sectionCard as card } from "../ui/section-card.js";
import { areaCard } from "./feedback-dashboard.js";
import { cvSnippet } from "../core/cv-snippet.js";

/** Chip de un error puntual: lo que dijo mal -> como se dice bien. */
function errorChip({ wrong, right, why }) {
  return el("div", { class: "rounded-lg bg-rose-500/5 border border-rose-500/20 p-2.5" },
    el("p", { class: "text-sm text-rose-200 line-through decoration-rose-400/60" }, "\u201c" + wrong + "\u201d"),
    el("p", { class: "text-sm font-semibold text-emerald-300 mt-0.5" }, "\u2192 " + right),
    why ? el("p", { class: "text-xs text-slate-500 mt-0.5" }, why) : null);
}

/** Chip de una palabra/expresion sugerida para reforzar. */
function vocabChip({ word, note }) {
  return el("div", { class: "rounded-lg bg-sky-500/5 border border-sky-500/20 px-3 py-2" },
    el("p", { class: "font-semibold text-sky-200 text-sm" }, word),
    note ? el("p", { class: "text-xs text-slate-400 mt-0.5" }, note) : null);
}

/**
 * Arma el panel lateral de refuerzo de Mathias.
 * @param {null | ReturnType<import("../core/interview-log.js").lastCoachMaterial>} material
 * @param {string} [cvText] - student_profiles.cv_text, si el alumno lo guardo.
 * @returns {HTMLElement | null} `null` si no hay material (sin entrevistas
 *   previas) -- en ese caso, quien llama simplemente no pasa `sidebar`.
 */
export function buildCoachSidebar(material, cvText) {
  if (!material) return null;

  const subtitle = [material.role, material.company].filter(Boolean).join(" \u00b7 ");
  const cv = cvSnippet(cvText, 260);

  const sections = [
    el("p", { class: "text-xs uppercase tracking-widest text-slate-500 px-1" }, "Tu guia de refuerzo"),

    card("De tu ultima entrevista", ICONS.briefcase || ICONS.book,
      subtitle ? el("p", { class: "font-bold text-slate-100" }, subtitle) : null,
      el("p", { class: "text-sm text-slate-300 mt-1" },
        "Puntaje: " + material.score + "/100." +
        (material.improvements ? " " + material.improvements : ""))),

    material.errors.length
      ? card("Errores a corregir", ICONS.bulb,
          el("p", { class: "text-xs text-slate-400 -mt-1 mb-1" }, "Lo que te corrigio Susan en la entrevista."),
          el("div", { class: "space-y-2" }, ...material.errors.map(errorChip)))
      : null,

    material.weakAreas.length
      ? card("Areas a reforzar", ICONS.grid,
          el("div", { class: "space-y-2" }, ...material.weakAreas.map((a) => areaCard(a))))
      : null,

    cv
      ? card("Fortalezas de tu CV", ICONS.star || ICONS.book,
          el("p", { class: "text-xs text-slate-400 -mt-1 mb-1" },
            "Mathias las usa junto con tus errores para armar tu plan de mejora."),
          el("p", { class: "text-sm text-slate-300" }, cv))
      : null,

    material.vocabSuggested.length
      ? card("Vocabulario para subir de nivel", ICONS.book,
          el("div", { class: "grid grid-cols-1 gap-2" }, ...material.vocabSuggested.map(vocabChip)))
      : null,
  ].filter(Boolean);

  return el("div", { class: "flex flex-col gap-4" }, ...sections);
}
