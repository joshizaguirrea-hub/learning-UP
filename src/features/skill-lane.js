/**
 * features/skill-lane.js — Carril de tarjetas por competencia (Grammar,
 * Vocabulary, Writing, Listening, Speaking...), pedido de Joshua inspirado en
 * la caratula de otra app ("Featured Lesson": Grammar Boost, Word Mastery...).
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
 *   - "full": tarjetas grandes con gradiente fuerte para Tu curso
 *     (features/course-screen.js), estilo "Grammar Boost" de la caratula.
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
    el("div", { class: "flex gap-3 overflow-x-auto pb-1 -mx-1 px-1" },
      ...activeSkills().map((skill) => skillCard(skill, etiqueta(skill), compact))));
}

function skillCard(skill, name, compact) {
  const meta = SKILL_META[skill];
  const size = compact ? "w-20 h-20" : "w-32 h-32 sm:w-36 sm:h-36";
  return el("a", {
    href: "#/competencia/" + skill,
    class: `shrink-0 ${size} rounded-2xl bg-gradient-to-br ${meta.gradient} ` +
      "flex flex-col items-center justify-center gap-1.5 text-white shadow-lg " +
      "hover:-translate-y-0.5 transition focus:outline focus:outline-2 focus:outline-white/70 p-2 text-center",
    "aria-label": name + ": practica esta competencia",
  },
    el("span", { class: (compact ? "w-5 h-5" : "w-8 h-8"), html: meta.icon, "aria-hidden": "true" }),
    el("span", { class: (compact ? "text-[11px]" : "text-sm") + " font-bold leading-tight" }, name));
}
