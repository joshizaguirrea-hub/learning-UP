/**
 * features/skill-lane.js — Carril de tarjetas por competencia (Grammar,
 * Vocabulary, Writing, Listening, Speaking...), pedido de Joshua inspirado en
 * la caratula de otra app ("Featured Lesson": Grammar Boost, Word Mastery...)
 * y despues ajustado a ESTILO NETFLIX: fila horizontal sin barra de scroll
 * visible, tarjetas tipo miniatura (mas anchas que altas) que "saltan"
 * (escala + sombra) al pasar el cursor/dedo, igual que las filas de Netflix.
 *
 * ESTO NO ES CONTENIDO NUEVO: features/competency.js (#/competencia/:skill) y
 * data/skill-meta.js (gradiente + icono + nombre por competencia) ya existian
 * y funcionaban -- solo no habia NINGUN boton en toda la app que llevara ahi.
 * Este modulo es el "volante" que faltaba, no el motor.
 *
 * Dos presentaciones, UN SOLO origen de datos (SKILL_META) para no duplicar
 * la lista de competencias en dos lugares:
 *   - "compact": fila angosta para el Inicio (features/student.js), acceso
 *     rapido sin competir con las 3 puertas grandes.
 *   - "full": tarjetas mas grandes para Tu curso (features/course-screen.js).
 *
 * Reusa .card-sheen (styles/app.css) -- el mismo brillo diagonal que ya usan
 * las tarjetas del curso y de bonos -- para que el "pop" se sienta parte de
 * la misma app, no un widget pegado. .no-scrollbar oculta la barra fea del
 * navegador sin esconder el contenido (se sigue pudiendo arrastrar/swipe).
 */
import { el } from "../ui/dom.js";
import { SKILL_META, skillLabel } from "../data/skill-meta.js";
import { getImmersion } from "../ui/prefs.js";

/** Competencias con contenido real hoy (excluye las marcadas `comingSoon`). */
function activeSkills() {
  return Object.keys(SKILL_META).filter((k) => !SKILL_META[k].comingSoon);
}

/**
 * Arma el carril de competencias.
 * @param {string} lang - idioma meta actual (para el nombre + modo inmersion)
 * @param {"compact"|"full"} [variant]
 * @returns {HTMLElement}
 */
export function skillLane(lang, variant = "full") {
  const etiqueta = (skill) => skillLabel(skill, getImmersion() ? lang : "es");
  const compact = variant === "compact";

  return el("section", { class: "space-y-2" + (compact ? "" : " space-y-3") },
    el("h2", { class: compact ? "text-xs uppercase tracking-wide text-slate-500 px-0.5" : "text-lg font-bold text-slate-100" },
      "Practica por habilidad"),
    // py-2 de sobra: la tarjeta CRECE al pasar el cursor (hover:scale-110) y
    // necesita aire arriba/abajo para no sentirse cortada por el carril.
    el("div", { class: "no-scrollbar flex gap-3 overflow-x-auto py-2 -mx-1 px-1" },
      ...activeSkills().map((skill) => skillCard(skill, etiqueta(skill), compact))));
}

function skillCard(skill, name, compact) {
  const meta = SKILL_META[skill];
  // Proporcion tipo "miniatura" (mas ancha que alta), no icono cuadrado: asi
  // el carril se SIENTE como una fila de Netflix, no como una grilla de apps.
  const size = compact ? "w-28 h-20" : "w-40 h-28 sm:w-48 sm:h-32";

  return el("a", {
    href: "#/competencia/" + skill,
    class: `group relative shrink-0 overflow-hidden rounded-2xl shadow-lg ${size} ` +
      "transition duration-300 ease-out hover:scale-110 hover:z-10 hover:shadow-2xl " +
      "focus:outline focus:outline-2 focus:outline-white/70",
    "aria-label": name + ": practica esta competencia",
  },
    el("div", { class: `absolute inset-0 bg-gradient-to-br ${meta.gradient}`, "aria-hidden": "true" }),
    el("div", { class: "card-sheen absolute inset-0", "aria-hidden": "true" }),
    el("div", { class: "relative h-full flex flex-col items-center justify-center gap-1.5 p-2 text-center text-white" },
      el("span", { class: compact ? "w-5 h-5" : "w-7 h-7", html: meta.icon, "aria-hidden": "true" }),
      el("span", { class: (compact ? "text-[11px]" : "text-sm") + " font-bold leading-tight" }, name)));
}
