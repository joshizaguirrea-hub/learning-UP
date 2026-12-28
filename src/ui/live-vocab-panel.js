/**
 * ui/live-vocab-panel.js — Seccion "vocabulario en vivo" para paneles laterales
 * de sesiones con Bymax (ver features/bymax-session.js, cfg.onVocabTaught).
 *
 * Extraido de features/grammar-sidebar.js para que CUALQUIER sidebar (Gramatica,
 * Habla con Mathias...) muestre el vocabulario que la IA ensena sobre la marcha
 * (protocolo "VOCAB: palabra = traduccion", ver worker/bymax-worker.js) sin
 * duplicar el mismo bloque en cada feature (DRY).
 *
 * Arranca OCULTO: no tiene sentido una tarjeta "Vocabulario de la clase" en
 * blanco antes de que la IA ensene su primera palabra nueva.
 */
import { el } from "./dom.js";
import { ICONS } from "./icons.js";
import { speakButton } from "./speech.js";
import { termDisplay, speakSource } from "./bilingual-term.js";

/** Chip de una palabra NUEVA ensenada en vivo. */
function liveVocabChip(term, translation, lang) {
  return el("div", { class: "flex items-center gap-2 rounded-lg bg-emerald-500/10 border border-emerald-500/25 p-2.5" },
    speakButton(speakSource(term, lang), { lang }),
    el("div", { class: "min-w-0" },
      el("p", { class: "font-semibold text-emerald-200 text-sm truncate" }, termDisplay(term, lang)),
      translation ? el("p", { class: "text-xs text-slate-400 truncate" }, translation) : null));
}

/**
 * Arma la seccion de vocabulario en vivo.
 * @param {string} [lang] - idioma meta (para audio/visualizacion bilingue)
 * @param {string} [label] - titulo de la seccion (default "Vocabulario de la clase")
 * @returns {{node: HTMLElement, addVocab: (term:string, translation?:string) => void}}
 *   `node` va dentro del sidebar; `addVocab` se conecta a cfg.onVocabTaught.
 */
export function buildLiveVocabPanel(lang = "en", label = "Vocabulario de la clase") {
  const list = el("div", { class: "space-y-2" });
  const section = el("section", {
    class: "hidden rounded-2xl bg-slate-900 border border-emerald-500/25 shadow-lg p-4",
  },
    el("div", { class: "flex items-center gap-2 mb-1" },
      el("span", { class: "w-5 h-5 text-emerald-300 shrink-0", html: ICONS.bulb }),
      el("p", { class: "text-sm font-bold uppercase tracking-wide text-emerald-300" }, label)),
    el("p", { class: "text-xs text-slate-500 mb-3" }, "Las palabras nuevas que te explique van apareciendo aqui."),
    list);

  function addVocab(term, translation) {
    const t = String(term || "").trim();
    if (!t) return;
    section.classList.remove("hidden");
    list.prepend(liveVocabChip(t, String(translation || "").trim(), lang));
  }

  return { node: section, addVocab };
}
