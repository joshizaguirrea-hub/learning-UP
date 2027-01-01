/**
 * features/tappable-text.js — Parrafo donde CADA PALABRA es tocable: toca una
 * palabra -> ventanita con traduccion instantanea + "Guardar en el cuaderno
 * de la unidad" (ver features/reading-vocab-popover.js).
 *
 * Extraido de features/reading-lab.js (donde nacio, ver ADR-011/012/013 en
 * docs/DECISIONS.md) para que CUALQUIER pantalla que muestre un PASAJE de
 * texto en el idioma meta lo use sin duplicar el tokenizer -- pedido real de
 * Joshua: "quisiera que la opcion de guardar la palabra este habilitada para
 * todo el contenido".
 *
 * DONDE SI aplica: un bloque de prosa que el alumno LEE (cuentos, pasajes de
 * comprension, transcripciones reveladas...).
 * DONDE NO aplica (a proposito, no es un olvido): burbujas de chat en vivo
 * (cambian constantemente, no son "texto para estudiar"), y texto que YA usa
 * <span> de colores para otra cosa -- feedback de pronunciacion/dictado en
 * speaking.js, reading-aloud.js, dictogloss.js (marcan acierto/error letra a
 * letra; envolver esas mismas palabras en OTRO <span> tocable chocaria
 * visualmente con ese color-coding).
 */
import { el } from "../ui/dom.js";
import { openWordPopover } from "./reading-vocab-popover.js";

/**
 * @param {string} text - el parrafo completo (se manda entero como "example"
 *   de contexto a la ventanita, aunque solo se toque una palabra)
 * @param {object} opts
 * @param {string} opts.lang - idioma META del texto (en|pt|it|fr)
 * @param {string} [opts.userId] - si no hay sesion, el popover omite "Guardar"
 * @param {object} [opts.unit] - unidad actual (id/title/level), para el cuaderno
 * @param {string} [opts.className] - clase del <p> contenedor (default: la de siempre)
 * @returns {HTMLElement}
 */
export function tappableParagraph(text, { lang, userId, unit, className } = {}) {
  const tokens = String(text || "").split(/([A-Za-z\u00C0-\u024f']+)/);
  return el("p", { class: className || "text-slate-100 leading-relaxed mt-1" },
    ...tokens.map((tok) => {
      if (!/[A-Za-z\u00C0-\u024f]/.test(tok)) return tok;
      const open = () => openWordPopover({ word: tok, lang, example: text, userId, unit });
      return el("span", {
        class: "cursor-pointer rounded hover:bg-indigo-500/25 hover:text-indigo-200 " +
          "focus:outline focus:outline-2 focus:outline-indigo-400 transition-colors",
        tabindex: "0",
        role: "button",
        "aria-label": "Traducir \"" + tok + "\"",
        onclick: open,
        onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } },
      }, tok);
    }));
}
