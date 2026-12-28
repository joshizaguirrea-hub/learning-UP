/**
 * ui/pills.js — Botones tipo "pill" de eleccion (on/off), compartidos.
 *
 * Extraido de features/interview.js para que cualquier pantalla con pills de
 * seleccion (nivel, modalidad, idioma...) use la misma pieza (DRY).
 */
import { el } from "./dom.js";

/** Pill de eleccion con estado on/off guardado en data-on. */
export function choicePill(label, on, onClick) {
  const b = el("button", { type: "button", class: "flex-1 px-3 py-2 rounded-xl border text-sm font-semibold transition", onclick: onClick }, label);
  b.dataset.on = String(on);
  return b;
}

/** Repinta un grupo de pills segun su data-on actual. */
export function paintPills(pills) {
  pills.forEach((p) => {
    const on = p.dataset.on === "true";
    p.className = "flex-1 px-3 py-2 rounded-xl border text-sm font-semibold transition " +
      (on ? "bg-sky-500/20 border-sky-400 text-sky-200" : "bg-white/5 border-white/15 text-slate-300 hover:bg-white/10");
  });
}
