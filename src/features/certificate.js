/**
 * features/certificate.js — Pantalla del CERTIFICADO DE NIVEL (#/certificado/:lang/:level).
 *
 * Se llega aqui desde features/passport.js cuando un nivel MCER queda 100%
 * sellado. NUNCA confia solo en la URL: vuelve a calcular la elegibilidad
 * desde el progreso real del usuario (alguien podria escribir la ruta a
 * mano para un nivel que no termino). Logica pura en core/certificate.js.
 */
import { getCourseProgress } from "../services/course.js";
import { getStudentProfile } from "../services/profiles.js";
import { unitsForLevel } from "../data/units/index.js";
import { buildPassport } from "../core/passport.js";
import { levelCertificateData } from "../core/certificate.js";
import { printCertificate } from "./certificate-document.js";
import { CEFR_INFO } from "../data/cefr.js";
import { languageName } from "../data/languages.js";
import { ICONS } from "../ui/icons.js";
import { el, mount } from "../ui/dom.js";
import { focusMainHeading } from "../ui/a11y.js";
import { backHome, screenHeader } from "../ui/hub-ui.js";
import { accentGrad } from "../ui/theme.js";
import { emptyState } from "../ui/empty-state.js";

/**
 * @param {HTMLElement} container
 * @param {{lang: string, level: string}} params - de la ruta
 * @param {object} user
 */
export async function renderCertificate(container, params, user) {
  mount(container, el("div", { class: "w-full" },
    el("p", { class: "text-slate-400 text-center py-10" }, "Verificando tu progreso...")));

  const { lang, level } = params;
  const [progress, profile] = await Promise.all([
    getCourseProgress(user.id), getStudentProfile(user.id),
  ]);
  // OJO: unitsForLevel (SIN fallback) -- unitsForCourse() si haria fallback a
  // OTRO nivel cuando el pedido no tiene contenido (pensado para "Mi curso",
  // nunca dejar esa pantalla vacia). Usar ese fallback aqui certificaria un
  // nivel con las unidades de OTRO nivel -- inaceptable para un certificado.
  const units = unitsForLevel(level, lang);
  const entries = buildPassport(units, progress);
  const data = levelCertificateData(entries);

  const info = CEFR_INFO[level] || {};
  const name = user.user_metadata?.full_name || profile?.full_name || "Estudiante";

  mount(container, el("div", { class: "space-y-6 max-w-2xl mx-auto" },
    backHome(),
    screenHeader({
      icon: ICONS.star, grad: accentGrad("reward"),
      title: "Certificado de nivel", subtitle: languageName(lang) + " \u00b7 " + level,
    }),
    data.earned ? earnedCard(data, name, lang, level, info) : notEarnedCard(level, info, data.unitCount)));
  focusMainHeading(container);
}

function earnedCard(data, name, lang, level, info) {
  return el("div", { class: "rounded-2xl bg-gradient-to-br from-indigo-600/20 to-fuchsia-600/10 border border-indigo-500/30 p-6 text-center" },
    el("div", { class: "w-16 h-16 mx-auto rounded-full bg-gradient-to-br from-indigo-500 to-fuchsia-600 grid place-items-center text-white" },
      el("span", { class: "w-8 h-8", html: ICONS.star })),
    el("h2", { class: "text-xl font-bold text-white mt-4" }, "\u00a1Completaste el nivel " + level + "!"),
    el("p", { class: "text-sm text-slate-300 mt-1" }, info.label || ""),
    typeof data.avgScore === "number"
      ? el("p", { class: "text-sm text-emerald-300 mt-2" }, "Promedio de tus ex\u00e1menes: " + data.avgScore + "%")
      : null,
    el("button", {
      type: "button",
      class: "mt-6 w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-gradient-to-r " +
        "from-indigo-500 to-fuchsia-500 text-white font-bold px-6 py-3 rounded-xl hover:brightness-110 " +
        "focus:outline focus:outline-2 focus:outline-indigo-300",
      onclick: () => printCertificate({
        studentName: name, lang, level, avgScore: data.avgScore, completedAt: data.completedAt,
      }),
    }, el("span", { class: "w-5 h-5", html: ICONS.download }), "Descargar certificado (PDF)"),
    el("p", { class: "mt-3 text-xs text-slate-500" },
      "Se abre el dialogo de impresi\u00f3n de tu navegador: elige \u201cGuardar como PDF\u201d."));
}

function notEarnedCard(level, info, unitCount) {
  return emptyState(
    unitCount
      ? "Todav\u00eda te faltan unidades del nivel " + level + " (" + (info.label || "") +
        ") para ganar este certificado. Sigue con tu plan."
      : "Este nivel todav\u00eda no tiene unidades para tu idioma.",
    null, { illustrated: true });
}
