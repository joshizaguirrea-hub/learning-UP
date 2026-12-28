/**
 * features/speaking-sidebar.js — Panel lateral "Tu guia" de Mathias (habla
 * libre, ver features/speaking-assistant.js).
 *
 * PEDIDO DE JOSHUA: el mismo formato de las clases de Gramatica (panel
 * explicativo a un lado + lienzo grande para hablar, ver
 * features/grammar-sidebar.js) tambien para "Habla con Mathias", donde el
 * alumno puede preguntar CUALQUIER cosa (regla gramatical, idiom, vocabulario
 * especifico, cualquier duda) sin un tema fijo. Como aqui no hay una unidad
 * de donde sacar vocabulario de antemano, el panel combina:
 *   1. Una tarjeta estatica "Que puedes preguntarme" (el "explicativo" que
 *      pidio Joshua) con ejemplos concretos.
 *   2. El vocabulario EN VIVO que Mathias ensena sobre la marcha (mismo
 *      protocolo "VOCAB:" y mismo panel que Gramatica, ver
 *      ui/live-vocab-panel.js -- DRY, una sola pieza para los dos).
 *   3. Si el alumno tuvo una entrevista reciente, el refuerzo de esa
 *      entrevista (ver features/coach-sidebar.js), igual que ya hacia esta
 *      pantalla antes de este cambio.
 */
import { el } from "../ui/dom.js";
import { ICONS } from "../ui/icons.js";
import { sectionCard as card } from "../ui/section-card.js";
import { buildLiveVocabPanel } from "../ui/live-vocab-panel.js";
import { buildCoachSidebar } from "./coach-sidebar.js";

const EXAMPLES = [
  "Una regla gramatical (\u00bfcu\u00e1ndo uso el presente perfecto?)",
  "Un idiom o expresi\u00f3n que escuchaste por ah\u00ed",
  "Vocabulario espec\u00edfico de tu trabajo o industria",
  "C\u00f3mo se pronuncia una palabra",
  "Cualquier otra duda de ingl\u00e9s que traigas",
];

/**
 * Arma el panel lateral de "Habla con Mathias".
 * @param {object} [p]
 * @param {string} [p.lang] - idioma meta (para el vocabulario en vivo)
 * @param {object} [p.coachMaterial] - ver core/interview-log.js::lastCoachMaterial
 * @returns {{node: HTMLElement, addVocab: (term:string, translation?:string) => void}}
 */
export function buildSpeakingSidebar({ lang = "en", coachMaterial } = {}) {
  const { node: liveVocabSection, addVocab } = buildLiveVocabPanel(lang, "Vocabulario de esta charla");
  const coachNode = coachMaterial ? buildCoachSidebar(coachMaterial) : null;

  const sections = [
    el("p", { class: "text-xs uppercase tracking-widest text-slate-500 px-1" }, "Tu guia"),

    card("\u00bfQue puedes preguntarme?", ICONS.bulb,
      el("p", { class: "text-xs text-slate-400 -mt-1 mb-2" }, "No hay tema fijo: preguntame lo que quieras, por ejemplo:"),
      el("ul", { class: "space-y-1.5" },
        ...EXAMPLES.map((ex) => el("li", { class: "text-sm text-slate-300 flex items-start gap-2" },
          el("span", { class: "text-emerald-400 mt-0.5", "aria-hidden": "true" }, "\u2022"),
          el("span", {}, ex))))),

    liveVocabSection,
    coachNode,
  ].filter(Boolean);

  return { node: el("div", { class: "flex flex-col gap-4" }, ...sections), addVocab };
}
