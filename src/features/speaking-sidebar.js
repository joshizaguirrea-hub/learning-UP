/**
 * features/speaking-sidebar.js — Panel lateral "Tu guia" de Mathias (habla
 * libre, ver features/speaking-assistant.js).
 *
 * PEDIDO DE JOSHUA: el mismo formato de las clases de Gramatica (panel
 * explicativo a un lado + lienzo grande para hablar, ver
 * features/grammar-sidebar.js) tambien para "Habla con Mathias". Como aqui no
 * hay una unidad de donde sacar contenido de antemano, el panel combina:
 *   1. "Tu Speaking Score" -- mismo puntaje que ya suman Entrevista y Llamada
 *      (ver core/speaking-score.js); desde este cambio, Mathias TAMBIEN lo
 *      alimenta al cerrar la charla (ver bymax-session.js::generateNotebook).
 *   2. "Que puedes preguntarme" -- el explicativo estatico de siempre.
 *   3. "Practica esto ahora" -- la ULTIMA sugerencia concreta de Mathias
 *      (protocolo "PRACTICA:"), con un boton que llena el chat solo.
 *   4. "Puntos clave de hoy" -- ideas/consejos importantes que Mathias marco
 *      (protocolo "PUNTO_CLAVE:"), se van acumulando durante la charla.
 *   5. "La ultima vez" -- recuerdo de la charla anterior (ver
 *      core/speaking-log.js), igual que el refuerzo post-entrevista pero para
 *      CUALQUIER charla libre.
 *   6. El vocabulario EN VIVO de siempre (ui/live-vocab-panel.js, DRY con
 *      Gramatica).
 *   7. Si hubo una entrevista reciente, el refuerzo de esa entrevista (ver
 *      features/coach-sidebar.js), igual que ya hacia esta pantalla antes.
 */
import { el } from "../ui/dom.js";
import { ICONS } from "../ui/icons.js";
import { sectionCard as card } from "../ui/section-card.js";
import { buildLiveVocabPanel } from "../ui/live-vocab-panel.js";
import { buildCoachSidebar } from "./coach-sidebar.js";
import { getSpeakingScore } from "../core/speaking-score.js";
import { lastSpeakingSession } from "../core/speaking-log.js";

const EXAMPLES = [
  "Una regla gramatical (\u00bfcu\u00e1ndo uso el presente perfecto?)",
  "Un idiom o expresi\u00f3n que escuchaste por ah\u00ed",
  "Vocabulario espec\u00edfico de tu trabajo o industria",
  "C\u00f3mo se pronuncia una palabra",
  "Cualquier otra duda de ingl\u00e9s que traigas",
];

/** Tarjeta fija con el Speaking Score (mismo numero que Entrevista/Llamada). */
function scoreCard(userId) {
  const s = getSpeakingScore(userId);
  if (!s.sessions) return null; // sin practicas aun: no hay numero que mostrar
  return card("Tu Speaking Score", ICONS.star,
    el("div", { class: "flex items-center gap-4" },
      el("div", { class: "text-center" },
        el("p", { class: "text-2xl font-extrabold text-sky-300 leading-none" }, String(s.best)),
        el("p", { class: "text-[10px] text-slate-400 uppercase tracking-wide mt-0.5" }, "Mejor")),
      el("div", { class: "text-center" },
        el("p", { class: "text-lg font-bold text-slate-200 leading-none" }, String(s.avg)),
        el("p", { class: "text-[10px] text-slate-400 uppercase tracking-wide mt-0.5" }, "Promedio")),
      el("div", { class: "text-center" },
        el("p", { class: "text-lg font-bold text-slate-200 leading-none" }, String(s.sessions)),
        el("p", { class: "text-[10px] text-slate-400 uppercase tracking-wide mt-0.5" }, "Sesiones"))));
}

/** "La ultima vez": recuerdo de la charla anterior (core/speaking-log.js). */
function lastSessionCard(userId) {
  const last = lastSpeakingSession(userId);
  if (!last || (!last.advice && !last.weakAreas.length && !last.vocabSuggested.length)) return null;
  return card("La ultima vez", ICONS.clock,
    last.weakAreas.length
      ? el("p", { class: "text-sm text-slate-300" },
          "Veniamos reforzando: " + last.weakAreas.map((a) => a.label).join(", ") + ".")
      : null,
    last.advice ? el("p", { class: "text-sm text-slate-300 mt-1" }, last.advice) : null);
}

/**
 * Arma el panel lateral de "Habla con Mathias".
 * @param {object} [p]
 * @param {string} [p.lang] - idioma meta (para el vocabulario en vivo)
 * @param {string} [p.userId]
 * @param {object} [p.coachMaterial] - ver core/interview-log.js::lastCoachMaterial
 * @param {string} [p.cvText] - student_profiles.cv_text, si el alumno lo guardo
 * @returns {{node: HTMLElement, addVocab: function, addKeyPoint: function, setPractice: function}}
 */
export function buildSpeakingSidebar({ lang = "en", userId, coachMaterial, cvText } = {}) {
  const { node: liveVocabSection, addVocab } = buildLiveVocabPanel(lang, "Vocabulario de esta charla");
  const coachNode = coachMaterial ? buildCoachSidebar(coachMaterial, cvText) : null;

  // "Practica esto ahora": arranca vacia -- solo aparece cuando Mathias sugiere
  // un ejercicio concreto (protocolo "PRACTICA:"). Muestra SIEMPRE la mas
  // reciente (reemplaza la anterior, no se acumulan sugerencias viejas).
  const practiceBody = el("div", {});
  const practiceSection = el("section", { class: "hidden" },
    card("Practica esto ahora", ICONS.play, practiceBody));
  function setPractice(text, apply) {
    const t = String(text || "").trim();
    if (!t) return;
    practiceSection.classList.remove("hidden");
    practiceBody.replaceChildren(
      el("p", { class: "text-sm text-slate-200 italic" }, "\u201c" + t + "\u201d"),
      el("button", {
        type: "button",
        class: "mt-2 text-xs font-semibold px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 " +
          "text-emerald-200 hover:bg-emerald-500/25 focus:outline focus:outline-2 focus:outline-emerald-400",
        onclick: apply,
      }, "Practicar esto ahora"));
  }

  // "Puntos clave de hoy": lista que crece durante la charla (protocolo
  // "PUNTO_CLAVE:"). Arranca oculta, igual que el vocabulario en vivo.
  const keyPointsList = el("div", { class: "space-y-2" });
  const keyPointsSection = el("section", { class: "hidden" },
    card("Puntos clave de hoy", ICONS.bulb, keyPointsList));
  function addKeyPoint(text) {
    const t = String(text || "").trim();
    if (!t) return;
    keyPointsSection.classList.remove("hidden");
    keyPointsList.prepend(el("div", { class: "rounded-lg bg-amber-500/10 border border-amber-500/25 px-3 py-2" },
      el("p", { class: "text-sm text-amber-100" }, t)));
  }

  const sections = [
    el("p", { class: "text-xs uppercase tracking-widest text-slate-500 px-1" }, "Tu guia"),

    scoreCard(userId),

    card("\u00bfQue puedes preguntarme?", ICONS.chat,
      el("p", { class: "text-xs text-slate-400 -mt-1 mb-2" }, "No hay tema fijo: preguntame lo que quieras, por ejemplo:"),
      el("ul", { class: "space-y-1.5" },
        ...EXAMPLES.map((ex) => el("li", { class: "text-sm text-slate-300 flex items-start gap-2" },
          el("span", { class: "text-emerald-400 mt-0.5", "aria-hidden": "true" }, "\u2022"),
          el("span", {}, ex))))),

    practiceSection,
    keyPointsSection,
    liveVocabSection,
    lastSessionCard(userId),
    coachNode,
  ].filter(Boolean);

  return { node: el("div", { class: "flex flex-col gap-4" }, ...sections), addVocab, addKeyPoint, setPractice };
}
