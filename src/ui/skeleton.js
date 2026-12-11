/**
 * ui/skeleton.js — Placeholders de carga reusables (DRY).
 *
 * Mientras una pantalla espera sus datos (getStudentProfile, getCourseProgress...)
 * antes NO habia nada: el contenedor quedaba en blanco y se sentia lento. Estos
 * bloques imitan la silueta real de la pantalla (ver styles/app.css -> .skeleton)
 * para que la carga se perciba instantanea y con menos "salto" al llegar la data.
 */
import { el } from "./dom.js";

/** Un bloque rectangular con shimmer. */
function block(cls) {
  return el("div", { class: "skeleton rounded-xl " + cls, "aria-hidden": "true" });
}

/**
 * Silueta de una pantalla tipo hub: encabezado + N tarjetas grandes.
 * @param {number} [cards] - cuantas tarjetas simular (default 3)
 */
export function skeletonHub(cards = 3) {
  return el("div", { class: "space-y-6", role: "status", "aria-label": "Cargando" },
    block("h-20 sm:h-24 w-full"),
    el("div", { class: "grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4" },
      ...Array.from({ length: cards }, () => block("aspect-[4/3] sm:aspect-[16/11] w-full"))));
}

/** Silueta compacta: unas lineas de texto (para tarjetas o listas chicas). */
export function skeletonLines(n = 3) {
  return el("div", { class: "space-y-2", role: "status", "aria-label": "Cargando" },
    ...Array.from({ length: n }, (_, i) => block(`h-3 rounded-full ${i === n - 1 ? "w-2/3" : "w-full"}`)));
}
