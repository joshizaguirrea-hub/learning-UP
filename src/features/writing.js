/**
 * features/writing.js — Hub de ESCRITURA con Bymax (perrito robot).
 *
 * ESTRUCTURA (de arriba a abajo, pensada para CERO paralisis de decision):
 *   1) TU LECCION DE ESTA UNIDAD: la leccion guionada que YA trae cada unidad
 *      del curso (lesson-player.js, paso a paso con el vocabulario/gramatica
 *      propios) -- antes era inalcanzable desde aqui (el hub saltaba directo
 *      al catalogo generico), ahora es la accion PRINCIPAL: un click, cero
 *      decisiones, cumple de verdad "sin miedo a la hoja en blanco".
 *   2) Tu progreso en Writing (puntaje, ver core/writing-score.js).
 *   3) Practica rapida (<details>, colapsada): drills deterministas que NO estan
 *      ya en el grupo 1 (asociar, trampa, caza-errores), offline y autocorregidos.
 *   4) Dictado (<details>, colapsada): escucha y escribe.
 *   5) Con Megan (guiado por IA): familias de ejercicios en <details>, solo
 *      la mas avanzada que el alumno ya maneja se abre sola; el resto se
 *      explora si se quiere, sin abrumar con ~20 botones de una.
 *   El grupo 1 mezcla: ejercicios deterministas (con `drill`, interfaz propia
 *   por tipo, sin IA) y ejercicios de produccion libre (con `instr`, por chat).
 *
 * Cada tipo de la seccion 5 abre una sesion con Bymax donde el da UNA consigna,
 * espera el texto del alumno y lo corrige (lineas TIP:). El idioma de la guia
 * se adapta al nivel. DRY: la sesion reutiliza openBymaxSession (mode "class")
 * con onFinish para el progreso; el PUNTAJE que esa sesion ya calcula para el
 * cuaderno de errores se reusa tal cual para el Writing Score (cero llamadas
 * nuevas a la IA, ver bymax-session.js::generateNotebook).
 */
import { el } from "../ui/dom.js";
import { teacherFace } from "../ui/bymax-mascot.js";
import { robotName } from "../ui/robot.js";
import { isAtLeast, cefrRank } from "../data/cefr.js";
import { completeLesson } from "../services/course.js";
import { openBymaxSession } from "./bymax-session.js";
import { levelFromCefr } from "../core/difficulty.js";
import { lessonForSkill } from "./skill-class.js";
import { DRILL_TYPES } from "../data/writing-drills.js";
import { openDrillDeck } from "./writing-drills-player.js";
import { openDictogloss } from "./dictogloss.js";
import { unitTts } from "../data/languages.js";
import { go } from "../ui/router.js";
import { ICONS } from "../ui/icons.js";
import { getWritingScore } from "../core/writing-score.js";

// Como debe comportarse Bymax en CUALQUIER ejercicio de escritura. {LANG} se
// reemplaza por el idioma META de la unidad (Italian/Portuguese/English...) para
// que las consignas y ejemplos NO salgan siempre en ingles.
const BEHAVIOR =
  "You are {TEACHER}, a warm, encouraging writing coach for a Spanish-speaking learner who is learning {LANG}. " +
  "Run the writing exercise described below. Give ONE short, clear task at a time using the unit topic. " +
  "EVERY task, example sentence, and the text the student must write MUST be in {LANG} (never English unless {LANG} is English). " +
  "Wait for the student's written answer. Then reply: (1) a brief praise, (2) each correction on its own " +
  "line starting with 'TIP:' (grammar, vocabulary, spelling, style). Keep guidance in SPANISH if the level " +
  "is A1-B2, and in {LANG} if the level is C1-C2. End by offering the next task. Be concise and kind.";

// Familias de ejercicios (con nivel recomendado minimo y sus tipos).
const GROUPS = [
  {
    title: "1. Guiados y estructurados",
    note: "Base gramatical y vocabulario sin la presion de la hoja en blanco.",
    min: "A1", color: "from-sky-500 to-blue-600",
    items: [
      // Los ejercicios con `drill` NO usan IA: son el generador determinista de
      // data/writing-drills.js con SU interfaz (hueco con opciones, banco de
      // palabras, reconstruccion). Correccion exacta, al instante, sin red.
      { label: "Completar espacios", desc: "Elige la palabra que falta en cada oraci\u00f3n.", drill: "completar" },
      { label: "Reordenar oraciones", desc: "Arma la oraci\u00f3n tocando las palabras en orden.", drill: "reordenar" },
      // Estos SI necesitan produccion libre -> Megan por chat (lienzo enriquecido).
      { label: "Transformar oraciones", desc: "Reescribe cambiando la estructura, mismo significado.",
        instr: "Sentence transformation: give a sentence and a target change (active/passive, synonym, tense); student rewrites it." },
      { label: "Unir oraciones", desc: "Combina dos frases con because, although, however...",
        instr: "Sentence joining: give two simple sentences; the student combines them using a suitable connector." },
      { label: "Traducir frases", desc: "Reconstruye en ingl\u00e9s una frase del espa\u00f1ol.", drill: "traduccion" },
      { label: "Escalera de oraciones", desc: "De 1 palabra a un mini-p\u00e1rrafo, paso a paso.",
        instr: "Sentence ladder scaffold: advance ONE rung per turn using the unit vocabulary -> (1) ask for ONE word, (2) a short phrase with it, (3) a full sentence, (4) combine two sentences with a connector (because/although/however), (5) a 2-3 sentence mini-paragraph. Praise and correct softly at each rung." },
    ],
  },
  {
    title: "2. Funcional y practica",
    note: "Contextos reales del dia a dia y del trabajo.",
    min: "A2", color: "from-emerald-500 to-teal-600",
    items: [
      { label: "Correos y cartas", layout: "letter", desc: "E-mails formales (empleo, quejas) e informales.",
        instr: "Emails/letters: assign a realistic email or letter task (formal or informal) related to the unit topic." },
      { label: "Mensajes y notas", layout: "message", desc: "Avisos, invitaciones cortas, notas de agradecimiento.",
        instr: "Short messages/notes: ask for a brief note, invitation, or thank-you message." },
      { label: "Resenas", layout: "review", desc: "Opiniones sobre pelicula, libro, restaurante o producto.",
        instr: "Reviews: ask the student to write a short review with an opinion and a recommendation." },
      { label: "Carta de presentacion", layout: "cover", desc: "Destaca tu experiencia para un puesto especifico (cover letter).",
        instr: "Cover letter: assign a short cover letter for a specific job opening related to the unit topic, highlighting relevant experience and motivation." },
      { label: "Formulario o solicitud", layout: "form", desc: "Completa los datos de una solicitud o formulario formal.",
        instr: "Form/application: give a realistic form (job application, visa, membership...) with fields; the student writes short formal answers for each field." },
    ],
  },
  {
    title: "3. Creativa e imaginativa",
    note: "Fluidez, creatividad y lenguaje descriptivo.",
    min: "A2", color: "from-fuchsia-500 to-pink-600",
    items: [
      { label: "Diario", layout: "journal", desc: "Escribe sobre tu rutina, pensamientos o experiencias.",
        instr: "Journaling: prompt a short diary entry about the student's day, thoughts, or a recent experience." },
      { label: "Historia con imagen", layout: "scene", desc: "Describe una escena o cuenta lo que sucede.",
        instr: "Picture description/storytelling: describe an imagined scene/photo in words and ask the student to write what is happening." },
      { label: "Relato corto", layout: "story", desc: "Continua una historia a partir de un inicio dado.",
        instr: "Short story: give an opening line (e.g. 'That Tuesday, the phone rang at 3:00 AM...') and the student continues it." },
    ],
  },
  {
    title: "4. Academica y argumentativa",
    note: "Ideas complejas con tono formal (niveles avanzados/examenes).",
    min: "B2", color: "from-indigo-500 to-violet-600",
    items: [
      { label: "Ensayo argumentativo", layout: "essay", desc: "Argumenta a favor o en contra de un tema.",
        instr: "Argumentative essay: give a debatable topic and ask for a short opinion/discursive paragraph with reasons." },
      { label: "Informe o propuesta", layout: "report", desc: "Analiza datos y propon soluciones con estructura formal.",
        instr: "Report/proposal: give a situation; ask for a formal short report (intro, findings, recommendation)." },
      { label: "Resumen", layout: "summary", desc: "Sintetiza las ideas clave con tus propias palabras.",
        instr: "Summarizing: provide a short passage and ask the student to summarize its key ideas in their own words (paraphrasing)." },
      { label: "Comparar y contrastar", layout: "compare", desc: "Senala semejanzas y diferencias entre dos opciones.",
        instr: "Compare and contrast essay: give two related options/items from the unit topic; ask for a short paragraph comparing similarities and differences with a conclusion." },
    ],
  },
  {
    title: "5. Edicion y correccion",
    note: "Detectar fallos es de las mejores formas de mejorar.",
    min: "B1", color: "from-amber-500 to-orange-600",
    items: [
      { label: "Buscar errores", layout: "errors", desc: "Identifica y corrige faltas en un texto dado.",
        instr: "Error correction: give a short text with 3-5 mistakes; the student rewrites it correctly." },
      { label: "Parafrasear", layout: "paraphrase", desc: "Reescribe un parrafo cambiando vocabulario y estructura.",
        instr: "Paraphrasing: give a short paragraph; the student rewrites it keeping the meaning but changing words and structure." },
    ],
  },
];

/** Ids de los drills que ya viven en el grupo guiado -> no se repiten en Practica rapida. */
const GUIDED_DRILL_IDS = new Set(GROUPS.flatMap((g) => g.items.map((i) => i.drill)).filter(Boolean));
const drillById = (id) => DRILL_TYPES.find((t) => t.id === id);

/**
 * Abre el hub de escritura para una unidad.
 * @param {object} unit - unidad { title, level, lessons }
 * @param {object} [opts] - { userId, onComplete } para marcar la leccion de writing
 */
export function openWriting(unit, opts = {}) {
  const name = robotName();
  const level = unit?.level || "B1";
  const title = unit?.title || "general";
  const lesson = lessonForSkill(unit, "writing");
  const close = () => overlay.remove();

  // Marca la leccion de writing como completa (compartido por drills e IA).
  const markDone = () => {
    if (lesson?.id && opts.userId) {
      completeLesson(opts.userId, lesson.id, 100).catch(() => {});
    }
    if (typeof opts.onComplete === "function") opts.onComplete();
  };

  // NIVEL 1-2: practica DETERMINISTA (sin IA, gratis, offline). Genera la baraja
  // del contenido real de la unidad y la corre en el player instantaneo.
  function launchDrills(type) {
    const drills = type.gen(unit);
    if (!drills.length) return;
    close();
    openDrillDeck({
      title: name + " \u00b7 " + type.label,
      subtitle: title + " \u00b7 nivel " + level,
      drills,
      resumeKey: "writingdrill-" + type.label + "-" + unit.id + "-" + (opts.userId || "anon"),
      lang: unitTts(unit),
      onFinish: markDone,
    });
  }

  // DICTADO (dictogloss): escuchar y ESCRIBIR lo que oyes. Es escritura guiada
  // por el oido -> vive aqui en Writing. Marca la leccion de writing al terminar.
  function launchDictado() {
    close();
    openDictogloss(unit, { userId: opts.userId, progressId: lesson?.id, onComplete: markDone });
  }

  function launch(item) {
    // Idioma META de la unidad: el prompt (BEHAVIOR) y el Worker (targetLang)
    // deben saberlo para no generar ejercicios en ingles por defecto.
    const targetLang = unit?.language || "en";
    const langEn = { en: "English", es: "Spanish", pt: "Portuguese", fr: "French", it: "Italian", ja: "Japanese" }[targetLang] || "English";
    // {TEACHER} lo sustituye el Worker con el nombre real del profe (Megan por
    // defecto, o como lo haya renombrado el alumno) -> la IA nunca se presenta
    // con el nombre interno del motor.
    const behavior = BEHAVIOR.replaceAll("{LANG}", langEn).replaceAll("{TEACHER}", name);
    const topic = (`${behavior}\nUnit: "${title}" (level ${level}).\n` +
      `EXERCISE: ${item.label} - ${item.instr}`).slice(0, 695);
    const onFinish = markDone;
    close();
    openBymaxSession({
      mode: "class",
      topic, level, targetLang,
      unitId: unit?.id, unitTitle: unit?.title, userId: opts.userId, // -> cuaderno de errores
      skill: "writing", // competencia -> pestana Writing del cuaderno
      askMore: true,    // al terminar: felicita + "\u00bfseguir?" + nivel 1..10 de Writing
      level10: levelFromCefr(level),
      endSubtitle: item.label,
      onFinish,
      finishGoal: 3,
      layout: item.layout, // forma del lienzo (ver data/writing-layouts.js)
      fullscreen: true, // lienzo amplio (pedido de Joshua): nada de modal chico para escribir
      title: name + " \u00b7 Writing: " + item.label,
      subtitle: title + " \u00b7 escribe y " + name + " te corrige \u00b7 nivel " + level,
      placeholder: "Escribe tu respuesta aqui...",
      ariaLabel: "Ejercicio de escritura (" + item.label + ") con " + name,
    });
  }

  // Grupo recomendado: el que tenga el `min` MAS ALTO que el alumno ya puede
  // manejar (por RANGO de CEFR, no por posicion en el arreglo -- los grupos NO
  // estan ordenados estrictamente por dificultad, ej. "Edicion" (B1) viene
  // DESPUES de "Academica" (B2)). Ese grupo se abre solo; el resto queda
  // colapsado (<details>) para no tirarle ~20 botones de una (pedido de
  // Joshua: menos opciones a la vista de entrada, sin esconder nada -- se
  // puede explorar).
  let recommendedGroupIdx = 0;
  let bestRank = -1;
  GROUPS.forEach((g, i) => {
    if (isAtLeast(level, g.min) && cefrRank(g.min) > bestRank) { bestRank = cefrRank(g.min); recommendedGroupIdx = i; }
  });

  // Un ejercicio determinista solo aparece si la unidad tiene contenido para
  // generarlo (ej. "Reordenar" necesita oraciones de 4-9 palabras en la gramatica).
  const itemAvailable = (item) => !item.drill || drillById(item.drill).gen(unit).length > 0;

  const list = el("div", { class: "mt-2 space-y-3" }, ...GROUPS.map((g, i) => {
    const rec = isAtLeast(level, g.min);
    return el("details", { class: "group/det rounded-xl bg-slate-800/40 border border-slate-700 overflow-hidden", open: i === recommendedGroupIdx ? "" : null },
      el("summary", { class: "cursor-pointer select-none p-3 flex items-center gap-2 hover:bg-slate-800/70" },
        el("span", { class: "w-4 h-4 text-slate-400 shrink-0 transition group-open/det:rotate-180", html: ICONS.chevron }),
        el("span", { class: "font-bold text-slate-100 text-sm" }, g.title),
        rec ? el("span", { class: "text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-200" }, "Ideal para tu nivel") : null),
      el("div", { class: "px-3 pb-3" },
        el("p", { class: "text-xs text-slate-400 mb-2" }, g.note),
        el("div", { class: "grid sm:grid-cols-2 gap-2" }, ...g.items.filter(itemAvailable).map((item) =>
          el("button", {
            type: "button",
            class: `text-left rounded-xl p-3 bg-gradient-to-br ${g.color} text-white shadow ` +
              "hover:brightness-110 focus:outline focus:outline-2 focus:outline-white/80 transition",
            onclick: () => (item.drill ? launchDrills(drillById(item.drill)) : launch(item)),
            "aria-label": "Ejercicio: " + item.label,
          },
            el("p", { class: "font-semibold text-sm" }, item.label),
            item.drill ? el("span", { class: "inline-block mt-1 text-[10px] font-bold bg-white/20 px-2 py-0.5 rounded-full" }, "\u26A1 Sin IA \u00b7 al instante") : null,
            el("p", { class: "text-xs text-white/85 mt-0.5 leading-snug" }, item.desc))))));
  }));

  // NIVEL 1-2: practica DETERMINISTA (arriba, acceso rapido). Solo muestra los
  // tipos con contenido disponible y que NO estan ya en el grupo guiado.
  const available = DRILL_TYPES
    .filter((t) => !GUIDED_DRILL_IDS.has(t.id))
    .map((t) => ({ t, count: t.gen(unit).length }))
    .filter((x) => x.count);
  const drillsSection = available.length ? el("details", { class: "group/det mt-4 rounded-xl bg-slate-800/40 border border-slate-700 overflow-hidden" },
    el("summary", { class: "cursor-pointer select-none p-3 flex items-center gap-2 hover:bg-slate-800/70" },
      el("span", { class: "w-4 h-4 text-slate-400 shrink-0 transition group-open/det:rotate-180", html: ICONS.chevron }),
      el("span", { class: "w-5 h-5 text-slate-300 shrink-0", html: ICONS.grid }),
      el("span", { class: "font-bold text-slate-100 text-sm" }, "Pr\u00e1ctica r\u00e1pida"),
      el("span", { class: "text-[10px] px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-500/40 text-sky-200" }, "Sin conexi\u00f3n \u00b7 instant\u00e1neo")),
    el("div", { class: "px-3 pb-3" },
      el("p", { class: "text-xs text-slate-400 mb-2" }, "Autocorregidos con el vocabulario y la gram\u00e1tica de la unidad."),
      el("div", { class: "grid sm:grid-cols-2 gap-2" }, ...available.map(({ t, count }) =>
        el("button", {
          type: "button",
          class: "text-left rounded-xl p-3 bg-gradient-to-br from-slate-700 to-slate-800 border border-slate-600 " +
            "text-white shadow hover:brightness-110 focus:outline focus:outline-2 focus:outline-white/80 transition",
          onclick: () => launchDrills(t),
          "aria-label": "Pr\u00e1ctica: " + t.label,
        },
          el("p", { class: "font-semibold text-sm" }, t.label + "  \u00b7  " + count),
          el("p", { class: "text-xs text-white/80 mt-0.5 leading-snug" }, t.desc)))))) : null;

  // TARJETA PRINCIPAL: la leccion de escritura GUIONADA de esta unidad (ya
  // existe en TODAS las unidades del curso -- vocabulario/gramatica propios,
  // paso a paso con lesson-player.js) -- hallazgo real: antes era inalcanzable,
  // el hub saltaba directo al catalogo generico de IA y la dejaba huerfana.
  // Ahora es la PRIMERA accion (resuelve "sin miedo a la hoja en blanco" de
  // verdad: un solo click, cero decisiones) y el resto queda como refuerzo.
  const hasScriptedLesson = !!(lesson && lesson.activities && lesson.activities.length);
  const scriptedHero = hasScriptedLesson ? el("button", {
    type: "button",
    class: "w-full text-left rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-700 " +
      "text-white shadow-lg hover:brightness-110 focus:outline focus:outline-2 focus:outline-white/80 transition",
    onclick: () => { close(); go("/leccion/" + lesson.id); },
    "aria-label": "Tu lecci\u00f3n de escritura de esta unidad: " + lesson.title,
  },
    el("span", { class: "text-[10px] font-black tracking-widest bg-white/20 px-2 py-0.5 rounded-full" }, "TU LECCI\u00d3N DE ESTA UNIDAD"),
    el("p", { class: "font-black text-lg mt-2" }, lesson.title),
    el("p", { class: "text-sm text-white/90 mt-1 leading-snug" },
      "Paso a paso, con el vocabulario y la gram\u00e1tica de " + title + ". Ideal para empezar sin pensarlo."),
    el("span", { class: "mt-3 inline-flex items-center gap-1 font-bold text-sm bg-white/15 px-3 py-1.5 rounded-full" },
      "Empezar lecci\u00f3n", el("span", { class: "w-3.5 h-3.5 -rotate-90", html: ICONS.chevron }))) : null;

  // Puntaje de Writing (sesiones con IA, ver core/writing-score.js): solo se
  // muestra si ya hay al menos 1 sesion -- antes de eso seria una tira vacia.
  const wscore = opts.userId ? getWritingScore(opts.userId) : null;
  const scoreStrip = (wscore && wscore.sessions > 0) ? el("div", {
    class: "flex items-center gap-4 text-xs text-slate-300 bg-slate-800/50 border border-slate-700 rounded-xl px-3 py-2",
    "aria-label": "Tu progreso en Writing",
  },
    el("span", { class: "w-4 h-4 text-amber-300 shrink-0", html: ICONS.star }),
    el("span", {}, el("b", { class: "text-emerald-300" }, String(wscore.best)), " mejor"),
    el("span", {}, el("b", { class: "text-sky-300" }, String(wscore.avg)), " promedio"),
    el("span", {}, el("b", { class: "text-slate-100" }, String(wscore.sessions)), " sesi\u00f3n" + (wscore.sessions === 1 ? "" : "es"))) : null;

  const card = el("div", {
    class: "robot-pop max-w-2xl w-full bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col max-h-[92dvh] overflow-hidden",
    role: "dialog", "aria-label": "Escritura con " + name, "aria-modal": "true",
  },
    el("div", { class: "flex items-center gap-3 p-4 sm:p-5 border-b border-slate-800" },
      el("div", { class: "w-12 shrink-0" }, teacherFace("sm")),
      el("div", { class: "flex-1" },
        el("p", { class: "font-bold text-indigo-300" }, "Writing con " + name),
        el("p", { class: "text-xs text-slate-400" }, "Elige un tipo de ejercicio \u00b7 " + title + " \u00b7 nivel " + level)),
      el("button", { class: "grid place-items-center w-9 h-9 rounded-full bg-white/5 text-slate-300 hover:bg-white/10 text-lg", "aria-label": "Cerrar", onclick: close }, "\u2715")),
    el("div", { class: "p-4 sm:p-5 overflow-y-auto space-y-3" },
      el("p", { class: "text-sm text-slate-300" },
        name + " te dar\u00e1 una consigna, escribes tu respuesta y \u00e9l te corrige con tips. \u00a1Sin miedo a la hoja en blanco!"),
      scriptedHero,
      scoreStrip,
      drillsSection,
      el("details", { class: "group/det rounded-xl bg-slate-800/40 border border-slate-700 overflow-hidden" },
        el("summary", { class: "cursor-pointer select-none p-3 flex items-center gap-2 hover:bg-slate-800/70" },
          el("span", { class: "w-4 h-4 text-slate-400 shrink-0 transition group-open/det:rotate-180", html: ICONS.chevron }),
          el("span", { class: "w-5 h-5 text-cyan-300 shrink-0", html: ICONS.sound }),
          el("span", { class: "font-bold text-slate-100 text-sm" }, "Dictado (escucha y escribe)"),
          el("span", { class: "text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-500/40 text-cyan-200" }, "Oye \u00b7 escribe")),
        el("div", { class: "px-3 pb-3" },
          el("p", { class: "text-xs text-slate-400 mb-2" }, name + " dice una frase (texto oculto) y t\u00fa escribes lo que o\u00edste; te corrige palabra por palabra."),
          el("button", {
            type: "button",
            class: "w-full text-left rounded-xl p-3 bg-gradient-to-br from-sky-600 to-cyan-700 text-white shadow hover:brightness-110 focus:outline focus:outline-2 focus:outline-white/80 transition",
            onclick: launchDictado,
            "aria-label": "Dictado: escucha y escribe con " + name,
          },
            el("p", { class: "font-semibold text-sm" }, "Empezar dictado"),
            el("p", { class: "text-xs text-white/85 mt-0.5 leading-snug" }, "Comprensi\u00f3n auditiva + ortograf\u00eda del vocabulario de la unidad.")))),
      el("div", { class: "flex items-center gap-2 mt-2" },
        el("span", { class: "w-5 h-5 text-violet-300", html: ICONS.bulb }),
        el("h3", { class: "font-bold text-slate-100" }, "Con " + name + " (guiado por IA)")),
      list));

  const overlay = el("div", {
    class: "fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4",
    onclick: (e) => { if (e.target === overlay) close(); },
  }, card);

  document.body.append(overlay);
}
