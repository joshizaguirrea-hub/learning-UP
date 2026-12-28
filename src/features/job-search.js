/**
 * features/job-search.js — "Busca empleo" (#/buscar-empleo).
 *
 * Filtro de vacantes + match contra tu CV. Dos pasos:
 *  1) Filtros simples (puesto, ubicacion, modalidad) + CV opcional pegado o
 *     subido (ver ui/file-text.js, igual que cv-coach.js).
 *  2) Resultados de services/jobs.js (Worker -> JSearch), cada uno con un
 *     boton "Ver match" que usa core/job-match.js + askBymax (mode: "job-match")
 *     para puntuar la compatibilidad contra el CV pegado.
 *
 * PRIVACIDAD: el CV que pegues aqui es EFIMERO -- vive solo en memoria mientras
 * esta pantalla esta abierta, igual que en cv-coach.js. Nunca se guarda.
 */
import { el, mount } from "../ui/dom.js";
import { ICONS } from "../ui/icons.js";
import { backHome, screenHeader } from "../ui/hub-ui.js";
import { focusMainHeading, announce } from "../ui/a11y.js";
import { choicePill, paintPills } from "../ui/pills.js";
import { extractTextFromFile } from "../ui/file-text.js";
import { searchJobs } from "../services/jobs.js";
import { askBymax } from "../services/bymax-ai.js";
import { buildJobMatchPrompt, parseJobMatch } from "../core/job-match.js";

const PANEL = "bg-slate-900 border border-slate-800 rounded-2xl";
const MODALITIES = [
  { id: "", label: "Cualquiera" },
  { id: "remote", label: "Remoto" },
  { id: "hybrid", label: "Hibrido" },
  { id: "onsite", label: "Presencial" },
];

export async function renderJobSearch(container) {
  const state = { cvText: "", role: "", location: "", modality: "" };
  const resultsBox = el("div", { class: "space-y-4" });

  mount(container, el("div", { class: "space-y-6" },
    backHome("text-emerald-300 hover:text-emerald-200"),
    screenHeader({
      icon: ICONS.target, grad: "from-emerald-500 via-teal-600 to-teal-800",
      title: "Busca empleo", subtitle: "Vacantes reales + que tan bien te calzan segun tu CV",
    }),
    filtersCard(state, () => runSearch(state, resultsBox)),
    resultsBox));
  focusMainHeading(container);
}

/** Tarjeta de filtros: puesto, ubicacion, modalidad y CV opcional. */
function filtersCard(state, onSearch) {
  const roleInput = el("input", {
    type: "text", maxlength: "120", autocomplete: "off",
    class: "w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-slate-100 " +
      "placeholder:text-slate-500 focus:outline focus:outline-2 focus:outline-emerald-400",
    placeholder: "Puesto (ej. Asistente administrativo)",
  });
  const locationInput = el("input", {
    type: "text", maxlength: "120", autocomplete: "off",
    class: "w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-slate-100 " +
      "placeholder:text-slate-500 focus:outline focus:outline-2 focus:outline-emerald-400",
    placeholder: "Ciudad o pais (vacio = cualquiera, incluye remoto internacional)",
  });

  const modPills = MODALITIES.map((m) =>
    choicePill(m.label, m.id === state.modality, () => { state.modality = m.id; syncMods(); }));
  function syncMods() {
    modPills.forEach((p, i) => { p.dataset.on = String(MODALITIES[i].id === state.modality); });
    paintPills(modPills);
  }

  const cvInput = el("textarea", {
    rows: "5", maxlength: "12000",
    class: "w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-slate-100 " +
      "placeholder:text-slate-500 focus:outline focus:outline-2 focus:outline-emerald-400 resize-none",
    placeholder: "Opcional: pega tu CV o un resumen de tus habilidades. Con esto puedo calcular el match de cada vacante.",
    oninput: (e) => { state.cvText = e.target.value; },
  });
  const fileStatus = el("p", { class: "text-xs text-slate-500 mt-1" }, "");
  const fileInput = el("input", {
    type: "file", accept: ".pdf,.docx,.txt,.md", class: "sr-only",
    onchange: async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      fileStatus.textContent = "Leyendo " + file.name + "...";
      try {
        const text = await extractTextFromFile(file);
        cvInput.value = text;
        state.cvText = text;
        fileStatus.textContent = "Listo: " + file.name + " (" + text.length + " caracteres).";
      } catch (err) {
        fileStatus.textContent = err.message || "No pude leer el archivo.";
      }
    },
  });
  const uploadLabel = el("label", {
    class: "mt-2 inline-flex items-center gap-2 cursor-pointer text-xs border border-emerald-500/40 " +
      "bg-emerald-500/10 text-emerald-200 px-3 py-1.5 rounded-lg hover:bg-emerald-500/20 " +
      "focus-within:outline focus-within:outline-2 focus-within:outline-emerald-400",
  }, "Subir archivo de CV", fileInput);

  const err = el("p", { class: "text-rose-400 text-sm mt-1 hidden" }, "Escribe al menos el puesto.");

  const searchBtn = el("button", {
    type: "button",
    class: "mt-4 w-full px-5 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-semibold " +
      "hover:brightness-110 focus:outline focus:outline-2 focus:outline-emerald-300",
    onclick: () => {
      state.role = roleInput.value.trim();
      state.location = locationInput.value.trim();
      if (!state.role) { err.classList.remove("hidden"); roleInput.focus(); return; }
      err.classList.add("hidden");
      onSearch();
    },
  }, "Buscar vacantes \u2192");
  roleInput.addEventListener("keydown", (e) => { if (e.key === "Enter") searchBtn.click(); });

  return el("div", { class: PANEL + " p-5 sm:p-6 space-y-3" },
    el("label", { class: "block text-xs uppercase tracking-wide text-slate-500" }, "Puesto"),
    roleInput,
    el("label", { class: "block text-xs uppercase tracking-wide text-slate-500" }, "Ubicacion"),
    locationInput,
    err,
    el("p", { class: "text-xs uppercase tracking-wide text-slate-500" }, "Modalidad"),
    el("div", { class: "flex flex-wrap gap-2" }, ...modPills),
    el("label", { class: "block text-xs uppercase tracking-wide text-slate-500" }, "Tu CV (opcional, para el match)"),
    cvInput,
    el("div", { class: "flex items-center gap-3 flex-wrap" }, uploadLabel, fileStatus),
    searchBtn);
}

/** Corre la busqueda y pinta resultados/estados en `box`. */
async function runSearch(state, box) {
  box.replaceChildren(el("p", { class: "text-slate-400 text-center py-6" }, "Buscando vacantes..."));
  announce("Buscando vacantes.");
  const { jobs, error } = await searchJobs({ role: state.role, location: state.location, modality: state.modality });
  if (error) {
    box.replaceChildren(el("div", { class: PANEL + " p-5 text-center" },
      el("p", { class: "text-amber-300 text-sm" }, error)));
    return;
  }
  if (!jobs.length) {
    box.replaceChildren(el("div", { class: PANEL + " p-5 text-center" },
      el("p", { class: "text-slate-400 text-sm" }, "No encontre vacantes con esos filtros. Prueba con otro puesto o ubicacion.")));
    return;
  }
  box.replaceChildren(
    el("p", { class: "text-sm text-slate-400" }, `${jobs.length} vacantes encontradas`),
    ...jobs.map((j) => jobCard(j, state)));
}

/** Tarjeta de una vacante, con match bajo demanda (no se calcula sola: cuesta IA). */
function jobCard(job, state) {
  const matchBox = el("div", { class: "mt-3" });
  const matchBtn = el("button", {
    type: "button",
    class: "text-sm font-semibold text-emerald-300 hover:text-emerald-200 underline underline-offset-2",
    onclick: () => runMatch(job, state, matchBox, matchBtn),
  }, "Ver match con mi CV");

  return el("div", { class: PANEL + " p-4 sm:p-5" },
    el("div", { class: "flex items-start justify-between gap-3 flex-wrap" },
      el("div", { class: "min-w-0" },
        el("h3", { class: "font-bold text-slate-100" }, job.title),
        el("p", { class: "text-sm text-slate-400" }, [job.company, job.location].filter(Boolean).join(" \u00b7 "))),
      job.isRemote ? el("span", { class: "shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30" }, "REMOTO") : null),
    el("div", { class: "mt-3 flex items-center gap-4 flex-wrap" },
      job.applyLink
        ? el("a", { href: job.applyLink, target: "_blank", rel: "noopener noreferrer", class: "text-sm font-semibold text-sky-300 hover:text-sky-200 underline underline-offset-2" }, "Ver vacante \u2192")
        : null,
      matchBtn),
    matchBox);
}

/** Pide el match a la IA (askBymax, mode: job-match) y pinta el resultado. */
async function runMatch(job, state, box, btn) {
  btn.disabled = true;
  box.replaceChildren(el("p", { class: "text-sm text-slate-400" }, "Analizando compatibilidad..."));
  const question = buildJobMatchPrompt({ jobTitle: job.title, jobDescription: job.description, cvText: state.cvText });
  const { answer, error } = await askBymax({ mode: "job-match", question, role: "interview" });
  btn.disabled = false;
  if (error || !answer) {
    box.replaceChildren(el("p", { class: "text-sm text-amber-300" }, "\u26a0\ufe0f " + (error || "No pude analizar esta vacante.")));
    return;
  }
  const m = parseJobMatch(answer);
  const toneCls = {
    emerald: "text-emerald-300 border-emerald-400/40 bg-emerald-500/10",
    amber: "text-amber-300 border-amber-400/40 bg-amber-500/10",
    rose: "text-rose-300 border-rose-400/40 bg-rose-500/10",
    slate: "text-slate-300 border-slate-600 bg-slate-800",
  }[m.tone] || "text-slate-300 border-slate-600 bg-slate-800";

  box.replaceChildren(el("div", { class: "border rounded-xl p-4 space-y-3 " + toneCls },
    el("div", { class: "flex items-center justify-between gap-3" },
      el("p", { class: "font-bold" }, `Match: ${m.score}%` + (m.level ? ` \u00b7 nivel ${m.level}` : "")),
      m.verdict ? el("span", { class: "text-xs font-bold uppercase" }, m.verdict) : null),
    m.have.length ? bulletList("Cumples", m.have) : null,
    m.missing.length ? bulletList("Te falta", m.missing) : null,
    m.advice ? el("p", { class: "text-sm" }, m.advice) : null));
}

function bulletList(title, items) {
  return el("div", {},
    el("p", { class: "text-xs font-bold uppercase tracking-wide opacity-80" }, title),
    el("ul", { class: "mt-1 text-sm list-disc list-inside space-y-0.5" },
      ...items.map((it) => el("li", {}, it))));
}
