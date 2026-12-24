/**
 * ui/section-card.js — Tarjeta contenedora reutilizable para paneles
 * laterales tipo "Tu guia de clase" (vocabulario, gramatica, refuerzo...).
 *
 * Extraido de features/grammar-sidebar.js: el mismo molde visual (icono +
 * titulo en mayusculas + contenido) lo necesita tambien features/coach-sidebar.js
 * (panel de refuerzo de Mathias). Antes vivia duplicado -> DRY.
 */
import { el } from "./dom.js";

/**
 * @param {string} titleText
 * @param {string} icon - SVG de ui/icons.js
 * @param {...(HTMLElement|null)} children - si no queda ninguno con contenido,
 *   la tarjeta entera no se pinta (evita cajas vacias).
 */
export function sectionCard(titleText, icon, ...children) {
  const kids = children.filter(Boolean);
  if (!kids.length) return null;
  return el("section", { class: "rounded-2xl bg-slate-900 border border-indigo-500/20 shadow-lg p-4" },
    el("div", { class: "flex items-center gap-2 mb-3" },
      el("span", { class: "w-5 h-5 text-indigo-300 shrink-0", html: icon }),
      el("p", { class: "text-sm font-bold uppercase tracking-wide text-indigo-300" }, titleText)),
    ...kids);
}
