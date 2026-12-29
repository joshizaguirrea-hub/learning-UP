/**
 * features/cv-save-guide.js — "\u00bfGuardas este CV?" + guia de Mathias.
 *
 * FLUJO INTELIGENTE pedido por Joshua: despues de que CV Coach (features/cv-coach.js,
 * flujo "CV de alta calidad") corrige el CV para pasar el filtro ATS y lo
 * reestructura (prosa, ideas, estandares), aqui se le CONSULTA al alumno si
 * quiere GUARDARLO -- consentimiento explicito, mismo patron que ya usa el
 * bloque de datos de contacto en cv-coach.js. Nada se guarda en silencio.
 *
 * Si el alumno dice que si, el CV mejorado se guarda en
 * student_profiles.cv_text (el MISMO campo que usa "Busca empleo", ver
 * features/job-search.js -- un solo CV guardado, no dos copias sueltas) y
 * de inmediato Mathias (profe de Speaking -- Susan sigue siendo la DUENA de
 * la entrevista EN VIVO, ver features/interview.js) prepara una guia: en que
 * puntos fuertes apoyarse + un plan detallado de entrevista. Reusa el MISMO
 * motor que usa Susan en el setup de una vacante especifica
 * (core/interview-plan.js::buildInterviewPlanPrompt) -- aqui es la version
 * GENERAL, apenas se guarda el CV, sin esperar a tener una vacante en mano.
 *
 * Mas tarde, cuando el alumno tenga una vacante CONCRETA y quiera practicar,
 * Susan sigue pudiendo armar un plan AJUSTADO a esa vacante exacta -- esto no
 * lo reemplaza, lo adelanta.
 */
import { el } from "../ui/dom.js";
import { updateStudentProfile } from "../services/profiles.js";
import { askBymax } from "../services/bymax-ai.js";
import { bymaxAiEnabled } from "../config/bymax.js";
import { buildInterviewPlanPrompt } from "../core/interview-plan.js";
import { teacherName } from "../ui/robot.js";
import { stripMd, buildResultBlock } from "./ai-result-block.js";

/**
 * Arma la caja de "\u00bfguardas este CV?" + guia post-guardado.
 * @param {object} cfg
 * @param {string} cfg.userId
 * @param {string} cfg.text - CV YA mejorado (el que se le muestra al alumno)
 * @param {string} [cfg.jobTitle] - puesto objetivo, si ya lo escribio (CV Pro lo pide)
 * @param {string} [cfg.level] - nivel MCER del alumno, para el prompt de la guia
 * @returns {HTMLElement}
 */
export function buildSaveGuideBox({ userId, text, jobTitle, level = "B1" }) {
  const mathias = teacherName("speaking");
  const status = el("p", { class: "text-xs text-slate-400 min-h-[1rem] mt-2", role: "status" }, "");
  const guideOut = el("div", { class: "mt-3" });

  const saveBtn = el("button", { type: "button",
    class: "px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 text-white font-semibold " +
      "hover:brightness-110 focus:outline focus:outline-2 focus:outline-indigo-300 disabled:opacity-50",
    onclick: save,
  }, "S\u00ed, guardar este CV");

  const skipBtn = el("button", { type: "button",
    class: "px-4 py-2.5 rounded-xl border border-slate-600 bg-slate-700/30 text-slate-300 hover:bg-slate-700/50",
    onclick: () => { actionsRow.remove(); status.textContent = "Sin problema: no se guardo nada."; },
  }, "No, gracias");

  const actionsRow = el("div", { class: "flex flex-wrap gap-2 mt-3" }, saveBtn, skipBtn);

  async function save() {
    if (!userId) { status.textContent = "Inicia sesi\u00f3n para guardar tu CV."; return; }
    saveBtn.disabled = true; skipBtn.disabled = true;
    status.textContent = "Guardando...";
    const { ok, error } = await updateStudentProfile(userId, { cv_text: text });
    if (!ok) {
      status.textContent = error || "No pude guardarlo. Intenta de nuevo.";
      saveBtn.disabled = false; skipBtn.disabled = false;
      return;
    }
    actionsRow.remove();
    status.textContent = "Guardado en tu perfil \u2713. " + mathias + " te prepara tu gu\u00eda...";
    await buildGuide();
  }

  async function buildGuide() {
    if (!bymaxAiEnabled) {
      status.textContent = "Guardado. La IA no est\u00e1 activa ahora para armar tu gu\u00eda; intenta m\u00e1s tarde.";
      return;
    }
    const question = buildInterviewPlanPrompt({ role: jobTitle || "el puesto que buscas", cvText: text });
    const { answer, error } = await askBymax({ mode: "chat", topic: "cv", level, question, role: "speaking" });
    if (error || !answer) {
      status.textContent = "Guardado, pero no pude armar tu gu\u00eda ahora. Pide otra desde \u00abHabla con " + mathias + "\u00bb.";
      return;
    }
    status.textContent = mathias + " ya tiene tu gu\u00eda lista:";
    guideOut.replaceChildren(buildResultBlock(stripMd(answer)));
  }

  return el("div", { class: "mt-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 p-4" },
    el("p", { class: "font-bold text-indigo-200 text-sm" }, "\u00bfGuardas este CV en tu perfil?"),
    el("p", { class: "text-xs text-slate-400 mt-0.5" },
      "Si lo guardas, " + mathias + " prepara de una vez tus puntos fuertes a resaltar y un plan de entrevista, " +
      "y lo usar\u00e1 para reforzarte despu\u00e9s de practicar. Puedes borrarlo cuando quieras desde Busca empleo."),
    actionsRow, status, guideOut);
}
