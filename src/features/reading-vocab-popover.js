/**
 * features/reading-vocab-popover.js — Ventanita de "toca la palabra" en
 * lecturas (features/reading-lab.js).
 *
 * Distinto del diccionario flotante (features/dictionary.js: FAB arrastrable,
 * requiere SELECCIONAR texto primero, utilidad general en toda la app): esta
 * ventanita se abre con UN toque directo sobre la palabra, ancla abajo de la
 * pantalla (sin matematicas de posicion fragiles) y trae el boton "Guardar en
 * el cuaderno de la unidad".
 *
 * HISTORIA (ver docs/DECISIONS.md, ADR-011 reemplazada por ADR-012): la
 * primera version guardaba la palabra en un repaso (SRS) global nuevo. Joshua
 * lo probo y senalo que no creaba valor: la palabra se perdia entre cientos
 * de tarjetas genericas sin contexto. Ahora cae al CUADERNO DE LA UNIDAD
 * (ui/notebook-store.js), que ya existe, es por unidad y YA es donde el
 * alumno espera ver su vocabulario pendiente -- cero tablas nuevas, cero red.
 */
import { el, replaceKids } from "../ui/dom.js";
import { ICONS } from "../ui/icons.js";
import { translate } from "../services/dictionary.js";
import { addToNotebook } from "../ui/notebook-store.js";
import { speakButton } from "../ui/speech.js";
import { micCode } from "../data/languages.js";

let sheet = null; // una sola instancia para toda la sesion de lectura

function ensureSheet() {
  if (sheet) return sheet;
  sheet = el("div", {
    class: "hidden fixed inset-x-0 bottom-0 z-[75] bg-slate-900 border-t border-indigo-500/30 " +
      "rounded-t-2xl shadow-2xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))]",
    role: "dialog", "aria-label": "Traduccion de palabra",
  });
  document.body.appendChild(sheet);
  return sheet;
}

function close() {
  if (sheet) sheet.classList.add("hidden");
}

/** Fila de cabecera (palabra + cerrar), igual en los 3 estados del panel
 * (cargando / resultado / error) -- antes estaba triplicada. */
function header(word) {
  return el("div", { class: "flex items-center justify-between" },
    el("p", { class: "text-2xl font-bold text-slate-100" }, word),
    el("button", {
      type: "button", "aria-label": "Cerrar",
      class: "w-9 h-9 grid place-items-center rounded-full bg-white/5 text-slate-300 hover:bg-white/10",
      onclick: close,
    }, "\u2715"));
}

/**
 * Abre la ventanita para UNA palabra tocada en el texto.
 * @param {object} opts
 * @param {string} opts.word - la palabra tocada (limpia, sin puntuacion)
 * @param {string} opts.lang - idioma META de la unidad (en|pt|it|fr)
 * @param {string} [opts.example] - la frase completa donde aparecio (contexto)
 * @param {string} [opts.userId] - si no hay sesion, se omite "Guardar"
 * @param {object} [opts.unit] - unidad actual (id/title/level), para el cuaderno
 */
export function openWordPopover({ word, lang, example, userId, unit }) {
  const node = ensureSheet();
  node.classList.remove("hidden");

  replaceKids(node, header(word), el("p", { class: "mt-2 text-slate-400 text-sm" }, "Traduciendo..."));

  translate(word, `${lang}|es`).then(({ text }) => {
    const saveBtn = (userId && unit) ? el("button", {
      type: "button",
      class: "mt-3 w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-semibold " +
        "border border-emerald-400/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20 " +
        "focus:outline focus:outline-2 focus:outline-emerald-400",
      onclick: () => {
        addToNotebook(
          userId,
          { unitId: unit.id, title: unit.title, level: unit.level, lang, skill: "reading" },
          { vocabSuggested: [{ word, note: text }], score: null });
        replaceKids(saveBtn, el("span", { class: "w-4 h-4", html: ICONS.book }), "Guardada en tu cuaderno");
        saveBtn.disabled = true;
      },
    }, el("span", { class: "w-4 h-4", html: ICONS.book }), "Guardar en el cuaderno de la unidad") : null;

    replaceKids(node,
      header(word),
      el("div", { class: "mt-2 flex items-center gap-2" },
        el("p", { class: "text-lg text-indigo-300 font-semibold" }, text || "Sin traduccion esta vez."),
        text ? speakButton(word, { lang: micCode(lang), cls: "w-8 h-8" }) : null),
      saveBtn);
  }).catch((e) => {
    replaceKids(node, header(word), el("p", { class: "mt-2 text-amber-300 text-sm" }, e.message || "No se pudo traducir."));
  });
}
