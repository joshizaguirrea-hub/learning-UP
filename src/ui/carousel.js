/**
 * ui/carousel.js — Carril horizontal con flechas izquierda/derecha para
 * navegar (pedido de Joshua: dentro de la pantalla de unidad, "tarjetas
 * grandes que funcionen como carril donde tenga flecha de derecha-izquierda").
 *
 * Presentacion PURA: recibe las tarjetas YA armadas y solo las envuelve en
 * una fila con scroll horizontal + dos botones que mueven el scroll. Sin
 * logica de negocio, sin red -- reusable en cualquier pantalla que necesite
 * un carril con flechas (no solo unit-content.js).
 *
 * Las flechas se DESHABILITAN solas al llegar a cada extremo: no prometen una
 * navegacion que no hace nada (mejor UX que flechas siempre activas).
 */
import { el } from "./dom.js";
import { ICONS } from "./icons.js";

const ARROW_CLS =
  "shrink-0 grid place-items-center w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-slate-800 " +
  "border border-slate-700 text-slate-200 shadow-lg hover:bg-slate-700 transition " +
  "focus:outline focus:outline-2 focus:outline-indigo-400 disabled:opacity-30 disabled:cursor-not-allowed";

/**
 * Arma el carril con flechas.
 * @param {HTMLElement[]} cards - tarjetas ya armadas (deben traer `shrink-0`)
 * @param {object} [opts]
 * @param {string} [opts.ariaLabel] - describe el carril para lectores de pantalla
 * @returns {HTMLElement}
 */
export function carousel(cards, opts = {}) {
  const track = el("div", {
    class: "no-scrollbar flex gap-3 sm:gap-4 overflow-x-auto scroll-smooth py-1 -mx-1 px-1 flex-1 min-w-0",
    role: "list", "aria-label": opts.ariaLabel || "Carril de tarjetas",
  }, ...cards);

  const scrollByPage = (dir) => track.scrollBy({ left: dir * Math.round(track.clientWidth * 0.9), behavior: "smooth" });

  const leftBtn = el("button", {
    type: "button", class: ARROW_CLS, "aria-label": "Ver anteriores",
    onclick: () => scrollByPage(-1),
  }, el("span", { class: "w-5 h-5 rotate-90", html: ICONS.chevron, "aria-hidden": "true" }));

  const rightBtn = el("button", {
    type: "button", class: ARROW_CLS, "aria-label": "Ver siguientes",
    onclick: () => scrollByPage(1),
  }, el("span", { class: "w-5 h-5 -rotate-90", html: ICONS.chevron, "aria-hidden": "true" }));

  // Si todo cabe sin scroll, o al llegar a cada extremo, se apaga la flecha
  // correspondiente -- no prometer una navegacion que no hace nada.
  function syncArrows() {
    const max = track.scrollWidth - track.clientWidth;
    leftBtn.disabled = track.scrollLeft <= 4;
    rightBtn.disabled = max <= 4 || track.scrollLeft >= max - 4;
  }
  track.addEventListener("scroll", syncArrows, { passive: true });
  // clientWidth/scrollWidth son 0 hasta que el track ya este montado en el DOM.
  requestAnimationFrame(syncArrows);

  return el("div", { class: "flex items-center gap-2" }, leftBtn, track, rightBtn);
}
