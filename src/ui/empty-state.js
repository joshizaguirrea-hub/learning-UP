/**
 * ui/empty-state.js — Estado vacio reutilizable (DRY).
 *
 * Antes CADA pantalla definia su propio emptyState() local y duplicado
 * (ver feedback-dashboard.js, notebook.js, passport.js, villain-gallery.js) --
 * mismo concepto, 4 implementaciones distintas, una incluso con un EMOJI de
 * trofeo (contra la regla del proyecto "sin emojis", ver ui/icons.js). Una
 * sola fuente de verdad aqui, con dos variantes:
 *   - compacta (default): nota de texto dentro de una cajita con borde, para
 *     huecos pequenos DENTRO de una pantalla ya ilustrada (ej. "sin errores
 *     de gramatica" en el cuaderno).
 *   - `illustrated: true`: el robot del curso acompana el mensaje, para
 *     pantallas/pestanas COMPLETAS que estan vacias (ej. "aun no venciste
 *     ningun villano") -- se siente parte de la mascota, no un error.
 */
import { el } from "./dom.js";
import { robotAvatar } from "./robot.js";

/**
 * @param {string} message - texto principal
 * @param {string} [hint] - texto secundario opcional, mas chico
 * @param {object} [opts]
 * @param {boolean} [opts.illustrated] - si trae el avatar del robot
 */
export function emptyState(message, hint, { illustrated = false } = {}) {
  if (!illustrated) {
    return el("p", {
      class: "mt-3 text-sm text-slate-400 rounded-xl border border-white/10 bg-white/5 p-4 text-center",
    }, message, hint ? el("span", { class: "block mt-1 text-xs text-slate-500" }, hint) : null);
  }
  return el("div", { class: "text-center py-8 px-4" },
    el("div", { class: "flex justify-center mb-3 opacity-80" }, robotAvatar("sm")),
    el("p", { class: "text-sm text-slate-400" }, message),
    hint ? el("p", { class: "mt-1 text-xs text-slate-500" }, hint) : null);
}
