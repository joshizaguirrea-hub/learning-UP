/**
 * features/job-search.js — "Busca empleo" (#/buscar-empleo).
 *
 * Filtro de vacantes + match contra tu CV. Dos pasos (mas "Recomiendame", que
 * arma las busquedas leyendo tu CV con core/job-queries.js):
 *  1) Filtros simples (puesto, ubicacion, modalidad) + CV opcional pegado o
 *     subido (ver ui/file-text.js, igual que cv-coach.js).
 *  2) Resultados de services/jobs.js (Worker -> JSearch).
 *
 * MATCH AUTOMATICO (pedido real: "esto sera clave para la aplicacion"): si
 * pegaste tu CV, la app analiza TODAS las vacantes encontradas contra tu CV y
 * las ordena de mejor a peor match SOLA -- no hace falta pedirlo vacante por
 * vacante. Sin CV pegado, las vacantes se muestran con el boton manual de siempre.
 *
 * PRIVACIDAD: el CV es EFIMERO por defecto (vive en memoria mientras la pantalla
 * esta abierta). Solo se guarda si el alumno pulsa "Guardar en mi cuenta"
 * (student_profiles.cv_text, RLS de solo dueno) y puede borrarlo cuando quiera.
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
import { buildJobQueriesPrompt, parseJobQueries } from "../core/job-queries.js";
import { externalSearchLinks } from "../core/job-links.js";
import { getStudentProfile, updateStudentProfile } from "../services/profiles.js";

const PANEL = "bg-slate-900 border border-slate-800 rounded-2xl";
const CV_BUTTON = "text-xs border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 px-3 py-1.5 rounded-lg " +
  "hover:bg-emerald-500/20 focus:outline focus:outline-2 focus:outline-emerald-400";
const MODALITIES = [
  { id: "", label: "Cualquiera" },
  { id: "remote", label: "Remoto" },
  { id: "hybrid", label: "Hibrido" },
  { id: "onsite", label: "Presencial" },
];

export async function renderJobSearch(container, user) {
  const profile = await getStudentProfile(user.id);
  const savedCv = profile?.cv_text || "";
  const state = { userId: user.id, cvText: savedCv, hasSaved: !!savedCv, role: "", location: "", modality: "" };
  const resultsBox = el("div", { class: "space-y-4" });

  mount(container, el("div", { class: "space-y-6" },
    backHome("text-emerald-300 hover:text-emerald-200"),
    screenHeader({
      icon: ICONS.target, grad: "from-emerald-500 via-teal-600 to-teal-800",
      title: "Busca empleo", subtitle: "Vacantes reales + que tan bien te calzan segun tu CV",
    }),
    filtersCard(state, () => runSearch(state, resultsBox), () => runRecommend(state, resultsBox)),
    resultsBox));
  focusMainHeading(container);
}

/** Tarjeta de filtros: puesto, ubicacion, modalidad y CV opcional. */
function filtersCard(state, onSearch, onRecommend) {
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
    placeholder: "Opcional: pega tu CV o un resumen de tus habilidades. Con esto ordeno las vacantes de mejor a peor match.",
    oninput: (e) => { state.cvText = e.target.value; },
  });
  cvInput.value = state.cvText;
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

  const cvStatus = el("p", { class: "text-xs text-slate-400" },
    state.hasSaved ? "Tu CV esta guardado en tu cuenta." : "");
  const saveBtn = el("button", {
    type: "button", class: CV_BUTTON,
    onclick: () => saveCv(state, cvInput, cvStatus),
  }, "Guardar en mi cuenta");
  const forgetBtn = el("button", {
    type: "button", class: CV_BUTTON,
    onclick: () => forgetCv(state, cvInput, cvStatus),
  }, "Borrar CV guardado");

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
  const recommendBtn = el("button", {
    type: "button",
    class: "mt-2 w-full px-5 py-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 font-semibold " +
      "hover:bg-emerald-500/20 focus:outline focus:outline-2 focus:outline-emerald-400",
    onclick: onRecommend,
  }, "Recomiendame vacantes con mi CV");
  roleInput.addEventListener("keydown", (e) => { if (e.key === "Enter") searchBtn.click(); });

  return el("div", { class: PANEL + " p-5 sm:p-6 space-y-3" },
    el("label", { class: "block text-xs uppercase tracking-wide text-slate-500" }, "Puesto"),
    roleInput,
    el("label", { class: "block text-xs uppercase tracking-wide text-slate-500" }, "Ubicacion"),
    locationInput,
    err,
    el("p", { class: "text-xs uppercase tracking-wide text-slate-500" }, "Modalidad"),
    el("div", { class: "flex flex-wrap gap-2" }, ...modPills),
    el("label", { class: "block text-xs uppercase tracking-wide text-slate-500" }, "Tu CV (opcional: con esto ordeno el match solo)"),
    cvInput,
    el("div", { class: "flex items-center gap-3 flex-wrap" }, uploadLabel, fileStatus),
    cvPrivacyNote(),
    el("div", { class: "flex items-center gap-3 flex-wrap" }, saveBtn, forgetBtn, cvStatus),
    searchBtn,
    recommendBtn);
}

/** Aviso de privacidad del CV (dato personal). Debe decir la verdad: lo que se
 * guarda y lo que sale a la IA. */
function cvPrivacyNote() {
  return el("p", { class: "text-xs text-slate-400" },
    "Privacidad: si guardas tu CV, queda en tu cuenta con tus datos de contacto y puedes borrarlo cuando quieras. " +
    "Para buscar vacantes, el correo, el telefono y los enlaces se ocultan antes de enviarlo a la IA.");
}

/** Guarda el CV en la cuenta del alumno. Solo al pulsar el boton (opt-in). */
async function saveCv(state, cvInput, status) {
  const text = cvInput.value.trim();
  if (!text) { status.textContent = "Pega o sube tu CV antes de guardarlo."; return; }
  const { ok, error } = await updateStudentProfile(state.userId, { cv_text: text });
  if (!ok) { status.textContent = "No pude guardar tu CV: " + error; return; }
  state.cvText = text;
  state.hasSaved = true;
  status.textContent = "Listo: tu CV quedo guardado en tu cuenta.";
  announce("CV guardado.");
}

/** Borra el CV guardado de la cuenta y limpia el cuadro. */
async function forgetCv(state, cvInput, status) {
  const { ok, error } = await updateStudentProfile(state.userId, { cv_text: null });
  if (!ok) { status.textContent = "No pude borrar tu CV: " + error; return; }
  state.cvText = "";
  state.hasSaved = false;
  cvInput.value = "";
  status.textContent = "Tu CV guardado se borro de tu cuenta.";
  announce("CV borrado.");
}

/** Corre la busqueda y pinta resultados/estados en `box`. */
async function runSearch(state, box) {
  box.replaceChildren(el("p", { class: "text-slate-400 text-center py-6" }, "Buscando vacantes..."));
  announce("Buscando vacantes.");
  const { jobs, error } = await searchJobs({ role: state.role, location: state.location, modality: state.modality });
  if (error) {
    box.replaceChildren(panelMessage(error, "text-amber-300"));
    return;
  }
  if (!jobs.length) {
    box.replaceChildren(
      panelMessage("No encontre vacantes con esos filtros. Prueba con otro puesto o ubicacion."),
      sourcesPanel([{ role: state.role, location: state.location }]));
    return;
  }

  await showJobs(state, box, jobs, { searches: [{ role: state.role, location: state.location }] });
}

/** Pinta las vacantes: con CV las ordena por match; sin CV solo las lista.
 * Opciones: `intro` va al inicio del resumen; `searches` son las busquedas para
 * los enlaces a otras fuentes. */
async function showJobs(state, box, jobs, { intro = "", searches = [] } = {}) {
  const prefix = intro ? `${intro} \u00b7 ` : "";
  const cvText = state.cvText.trim();
  if (!cvText) {
    // Sin CV: nada que ordenar. Cada vacante con su boton manual de siempre.
    box.replaceChildren(
      el("p", { class: "text-sm text-slate-400" }, `${prefix}${jobs.length} vacantes encontradas`),
      ...jobs.map((j) => jobCard(j, state)),
      sourcesPanel(searches));
    return;
  }

  // CON CV: match AUTOMATICO de TODAS las vacantes encontradas, ordenadas de
  // mejor a peor. (Periodo de prueba: sin tope; el cupo real lo cuida el Worker.)
  box.replaceChildren(el("p", { class: "text-slate-400 text-center py-6" },
    `Analizando compatibilidad de ${jobs.length} vacantes con tu CV...`));
  const scored = await Promise.all(jobs.map((j) => scoreJob(j, cvText)));
  scored.sort((a, b) => (b.match ? b.match.score : -1) - (a.match ? a.match.score : -1));

  box.replaceChildren(
    el("p", { class: "text-sm text-slate-400" },
      `${prefix}${jobs.length} vacantes encontradas \u00b7 ordenadas de mejor a peor match`),
    ...scored.map(({ job, match, error: e }) => jobCard(job, state, { match, error: e })),
    sourcesPanel(searches));
}

/** Busca una de las busquedas de la IA. Si la ciudad no trae nada (JSearch casi
 * no tiene vacantes locales de todos los paises), repite en remoto internacional. */
async function searchWithFallback(q) {
  const first = await searchJobs({ role: q.role, location: q.location, modality: q.modality });
  if ((first.jobs && first.jobs.length) || !q.location) return first;
  return searchJobs({ role: q.role, location: "", modality: "remote" });
}

/** "Recomiendame vacantes": la IA lee tu CV y arma 2 busquedas; juntamos los
 * resultados sin repetidos y luego corre el mismo match automatico de siempre. */
async function runRecommend(state, box) {
  const cvText = state.cvText.trim();
  if (!cvText) {
    box.replaceChildren(panelMessage("Sube o pega tu CV para que te recomiende vacantes."));
    return;
  }
  box.replaceChildren(el("p", { class: "text-slate-400 text-center py-6" }, "Leyendo tu CV para elegir las mejores busquedas..."));
  announce("Leyendo tu CV.");
  const { answer, error } = await askBymax({ mode: "job-queries", question: buildJobQueriesPrompt({ cvText }), role: "interview" });
  const queries = error || !answer ? [] : parseJobQueries(answer);
  if (!queries.length) {
    box.replaceChildren(panelMessage(error || "No pude armar busquedas con tu CV ahora. Prueba el buscador manual."));
    return;
  }

  box.replaceChildren(el("p", { class: "text-slate-400 text-center py-6" }, "Buscando vacantes para tu perfil..."));
  const results = await Promise.all(queries.map(searchWithFallback));
  const jobs = mergeJobs(results.flatMap((r) => r.jobs || []));
  if (!jobs.length) {
    const firstError = results.find((r) => r.error)?.error;
    box.replaceChildren(
      panelMessage(firstError || `No encontre vacantes para: ${queries.map((q) => q.role).join(" + ")}. Prueba el buscador manual.`),
      sourcesPanel(queries));
    return;
  }
  await showJobs(state, box, jobs, {
    intro: `Busquedas: ${queries.map((q) => q.role).join(" + ")}`,
    searches: queries,
  });
}

/** Quita vacantes repetidas (misma id, o mismo titulo + empresa + lugar). */
function mergeJobs(list) {
  const seen = new Set();
  return list.filter((job) => {
    const key = job.id || `${job.title}|${job.company}|${job.location}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Aviso dentro de una tarjeta (vacio, error...). */
function panelMessage(text, tone = "text-slate-400") {
  return el("div", { class: PANEL + " p-5 text-center" },
    el("p", { class: `${tone} text-sm` }, text));
}

/** Enlaces a otras fuentes (Google Jobs, LinkedIn, Indeed, Computrabajo). Solo
 * abren la busqueda en pestana nueva: no scrapeamos esos sitios. */
function sourcesPanel(searches) {
  const groups = searches
    .map((search) => ({ search, links: externalSearchLinks(search) }))
    .filter((group) => group.links.length);
  if (!groups.length) return el("span", { hidden: "" });
  return el("div", { class: PANEL + " p-5 space-y-4" },
    el("p", { class: "text-xs uppercase tracking-wide text-slate-500" },
      "Busca tambien en otras fuentes (se abren en pestana nueva)"),
    ...groups.map(({ search, links }) => el("div", { class: "space-y-2" },
      el("p", { class: "text-sm text-slate-300" },
        search.role + (search.location ? ` \u00b7 ${search.location}` : " \u00b7 cualquier lugar")),
      el("ul", { class: "flex flex-wrap gap-2" }, ...links.map((link) => el("li", {},
      el("a", {
        href: link.url, target: "_blank", rel: "noopener noreferrer",
        class: "inline-block text-sm border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 " +
          "px-3 py-1.5 rounded-lg hover:bg-emerald-500/20 focus:outline focus:outline-2 focus:outline-emerald-400",
      }, link.label)))))))
}

/** Pide el match a la IA (puro, sin tocar el DOM) -- usado por el modo
 * automatico (runSearch) y por el boton manual (runMatch). */
async function scoreJob(job, cvText) {
  const question = buildJobMatchPrompt({ jobTitle: job.title, jobDescription: job.description, cvText });
  const { answer, error } = await askBymax({ mode: "job-match", question, role: "interview" });
  if (error || !answer) return { job, error: error || "No pude analizar esta vacante." };
  return { job, match: parseJobMatch(answer) };
}

/** Tarjeta de una vacante.
 * @param {object} [precomputed] - { match } | { error } si ya se calculo el
 *   match automatico (runSearch); sin esto, se pinta el boton manual de siempre. */
function jobCard(job, state, precomputed) {
  const matchBox = el("div", { class: "mt-3" });
  let matchBtn = null;
  if (precomputed?.match) {
    matchBox.replaceChildren(renderMatchPanel(precomputed.match));
  } else if (precomputed?.error) {
    matchBox.replaceChildren(el("p", { class: "text-sm text-amber-300" }, "\u26a0\ufe0f " + precomputed.error));
  } else {
    matchBtn = el("button", {
      type: "button",
      class: "text-sm font-semibold text-emerald-300 hover:text-emerald-200 underline underline-offset-2",
      onclick: () => runMatch(job, state, matchBox, matchBtn),
    }, "Ver match con mi CV");
  }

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

/** Boton manual (vacantes fuera del tope automatico, o sin CV al buscar). */
async function runMatch(job, state, box, btn) {
  btn.disabled = true;
  box.replaceChildren(el("p", { class: "text-sm text-slate-400" }, "Analizando compatibilidad..."));
  const { match, error } = await scoreJob(job, state.cvText);
  btn.disabled = false;
  if (!match) {
    box.replaceChildren(el("p", { class: "text-sm text-amber-300" }, "\u26a0\ufe0f " + error));
    return;
  }
  box.replaceChildren(renderMatchPanel(match));
}

/** Pinta el panel de resultado de un match (score, nivel, cumples/te falta, consejo). */
function renderMatchPanel(m) {
  const toneCls = {
    emerald: "text-emerald-300 border-emerald-400/40 bg-emerald-500/10",
    amber: "text-amber-300 border-amber-400/40 bg-amber-500/10",
    rose: "text-rose-300 border-rose-400/40 bg-rose-500/10",
    slate: "text-slate-300 border-slate-600 bg-slate-800",
  }[m.tone] || "text-slate-300 border-slate-600 bg-slate-800";

  return el("div", { class: "border rounded-xl p-4 space-y-3 " + toneCls },
    el("div", { class: "flex items-center justify-between gap-3" },
      el("p", { class: "font-bold" }, `Match: ${m.score}%` + (m.level ? ` \u00b7 nivel ${m.level}` : "")),
      m.verdict ? el("span", { class: "text-xs font-bold uppercase" }, m.verdict) : null),
    m.have.length ? bulletList("Cumples", m.have) : null,
    m.missing.length ? bulletList("Te falta", m.missing) : null,
    m.advice ? el("p", { class: "text-sm" }, m.advice) : null);
}

function bulletList(title, items) {
  return el("div", {},
    el("p", { class: "text-xs font-bold uppercase tracking-wide opacity-80" }, title),
    el("ul", { class: "mt-1 text-sm list-disc list-inside space-y-0.5" },
      ...items.map((it) => el("li", {}, it))));
}
