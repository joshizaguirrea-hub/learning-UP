/**
 * features/reading-vocab-popover.js — Ventanita de "toca la palabra" en
 * lecturas (features/reading-lab.js).
 *
 * Distinto del diccionario flotante (features/dictionary.js: FAB arrastrable,
 * requiere SELECCIONAR texto primero, utilidad general en toda la app): esta
 * ventanita se abre con UN toque directo sobre la palabra, ancla abajo de la
 * pantalla (sin matematicas de posicion fragiles) y trae el boton "Guardar a
 * mi repaso" que conecta con el SRS -- algo que el diccionario general no
 * hace. Dos herramientas con el mismo motor de traduccion (services/
 * dictionary.js), cada una para su momento.
 */
import { el, replaceKids } from "../ui/dom.js";
import { ICONS } from "../ui/icons.js";
import { translate } from "../services/dictionary.js";
import { saveReadingWord } from "../services/reading-vocab.js";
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
 */
export function openWordPopover({ word, lang, example, userId }) {
  const node = ensureSheet();
  node.classList.remove("hidden");

  replaceKids(node,
    header(word),
    el("p", { class: "mt-2 text-slate-400 text-sm" }, "Traduciendo..."));

  translate(word, `${lang}|es`).then(({ text }) => {
    const saveBtn = userId ? el("button", {
      type: "button",
      class: "mt-3 w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-semibold " +
        "border border-indigo-400/40 bg-indigo-500/10 text-indigo-200 hover:bg-indigo-500/20 " +
        "focus:outline focus:outline-2 focus:outline-indigo-400",
      onclick: async () => {
        saveBtn.disabled = true;
        saveBtn.textContent = "Guardando...";
        const res = await saveReadingWord(userId, { term: word, translation: text, example, lang });
        if (res.ok) {
          replaceKids(saveBtn, el("span", { class: "w-4 h-4", html: ICONS.check }), "Guardada en tu repaso");
        } else {
          saveBtn.disabled = false;
          replaceKids(saveBtn, "No se pudo guardar. Intenta de nuevo.");
        }
      },
    }, el("span", { class: "w-4 h-4", html: ICONS.star }), "Guardar a mi repaso") : null;

    replaceKids(node,
      header(word),
      el("div", { class: "mt-2 flex items-center gap-2" },
        el("p", { class: "text-lg text-indigo-300 font-semibold" }, text || "Sin traduccion esta vez."),
        text ? speakButton(word, { lang: micCode(lang), cls: "w-8 h-8" }) : null),
      saveBtn);
  }).catch((e) => {
    replaceKids(node,
      header(word),
      el("p", { class: "mt-2 text-amber-300 text-sm" }, e.message || "No se pudo traducir."));
  });
}
