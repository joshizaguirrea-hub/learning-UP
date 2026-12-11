/**
 * ui/badge.js — Chip/pastilla de una sola fuente de verdad (DRY).
 *
 * Antes cada pantalla armaba su propio mapa de tonos para una pastilla con
 * borde (ver features/unit-content.js::bonusPill) -- mismo look, codigo
 * repetido. Un solo catalogo de tonos aqui, reusado por cualquier chip del
 * hub (bonos, etiquetas de progreso, filtros...).
 */
import { el } from "./dom.js";

const TONES = {
  amber: "bg-amber-500/15 text-amber-200 border-amber-500/30 hover:bg-amber-500/25 focus:outline-amber-400",
  sky: "bg-sky-500/15 text-sky-200 border-sky-500/30 hover:bg-sky-500/25 focus:outline-sky-400",
  emerald: "bg-emerald-500/15 text-emerald-200 border-emerald-500/30 hover:bg-emerald-500/25 focus:outline-emerald-400",
  rose: "bg-rose-500/15 text-rose-200 border-rose-500/30 hover:bg-rose-500/25 focus:outline-rose-400",
  indigo: "bg-indigo-500/15 text-indigo-200 border-indigo-500/30 hover:bg-indigo-500/25 focus:outline-indigo-400",
  slate: "bg-slate-500/15 text-slate-300 border-slate-500/30 hover:bg-slate-500/25 focus:outline-slate-400",
};

/**
 * Chip/pastilla con borde de color. Si trae `href` navega, si trae `onClick`
 * actua como boton; si no trae ninguno se pinta como ETIQUETA simple (sin
 * interaccion -- nunca un enlace/boton que no hace nada).
 * @param {object} p
 * @param {string} p.label
 * @param {keyof TONES} [p.tone] - default "amber"
 * @param {string} [p.href]
 * @param {function} [p.onClick]
 */
export function chip({ label, tone = "amber", href, onClick } = {}) {
  const cls = "text-sm px-4 py-2 rounded-full border focus:outline focus:outline-2 " + (TONES[tone] || TONES.amber);
  if (href) return el("a", { href, class: cls }, label);
  if (onClick) return el("button", { type: "button", class: cls, onclick: onClick }, label);
  return el("span", { class: cls }, label);
}
