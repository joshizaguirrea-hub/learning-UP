/**
 * features/unit-content.js — Hub de la unidad: tarjetas BANNER por competencia.
 *
 * Capa de feature (presentacion). Rediseno estilo "catalogo de clases" (ver
 * ui/hub-ui.js::activityCard, la misma pieza que usa features/speaking-screen.js
 * -- DRY): una tarjeta PROTAGONISTA con el profe (toca para preguntar que
 * falta) y, debajo, TODO en CARRILES HORIZONTALES con flechas (ver
 * ui/carousel.js, pedido de Joshua: "tarjetas grandes que funcionen como
 * carril donde tenga flecha de derecha-izquierda", cada grupo en SU propio
 * carril con su titulo, SOLO dentro de la pantalla de unidad -- Inicio y
 * "Tu curso" no llevan ningun carril, solo el mosaico de unidades):
 *   1. "Tu unidad (<nombre>)" -- las 6 competencias (grammar, vocabulary...)
 *      + el EXAMEN FINAL como septima tarjeta, BLOQUEADA (candado, inerte,
 *      ver ui/hub-ui.js::activityBanner) hasta que las 6 anteriores esten
 *      "done" -- pedido de Joshua: "agregar el examen como una tarjeta mas,
 *      bloqueada hasta que se cumplan todas las competencias". Ya NO vive en
 *      una fila de burbujas circulares aparte.
 *   2. "Actividades extra" -- cuento, videollamada, input gramatical, etc.
 *   3. "Bonos" y "Verbos de este tema" -- tarjetas banner (mismo lenguaje
 *      visual que las competencias), no pastillas -- pedido de Joshua: "haz
 *      tarjetas estilo Netflix con estos tambien".
 * Al tocar una tarjeta, el profe DA la clase de esa competencia con el
 * contenido real de la unidad (features/skill-class.js).
 */
import { SKILL_META, skillLabel } from "../data/skill-meta.js";
import { uiLabel } from "../data/ui-labels.js";
import { getImmersion } from "../ui/prefs.js";
import { VOCAB_DECKS } from "../data/vocab-decks.js";
import { bonusDecksForLanguage, bonusDeckById } from "../data/bonus-decks.js";
import { requiredBonusDeckIds } from "../core/unit-requirements.js";
import { ICONS } from "../ui/icons.js";
import { robotName, teacherPortraitSrc } from "../ui/robot.js";
import { el } from "../ui/dom.js";
import { accentGrad } from "../ui/theme.js";
import { activityCard, activityBanner } from "../ui/hub-ui.js";
import { carousel } from "../ui/carousel.js";
import { openStory } from "./story.js";
import { openSkillClass, lessonForSkill } from "./skill-class.js";
import { coachBubble } from "./unit-coach.js";
import { openReadingLab } from "./reading-lab.js";
import { openSpeaking } from "./speaking.js";
import { openJaSpeaking } from "./speaking-ja.js";
import { openVoiceCall } from "./voice-call.js";
import { openListeningLab } from "./listening-lab.js";
import { openJaListeningLab } from "./listening-lab-ja.js";
import { openVocabClass } from "./vocab-class.js";
import { openWriting } from "./writing.js";
import { openJaWriting } from "./writing-ja.js";
import { openGrammarInput } from "./grammar-input.js";
import { openPronunciationLab, hasPronunciation } from "./pronunciation-lab.js";
import { openCheckpoint, hasCheckpoint } from "./checkpoint.js";
import { getCourseProgress } from "../services/course.js";
import { openUnitReport } from "./unit-report.js";
import { openNotebook } from "./notebook.js";
import { isUnitComplete } from "../core/unit-report.js";

// Bonos de verbos que se ofrecen en las unidades de INGLES (mazos en
// data/bonus-decks.js). Deben coincidir con lo que evalua el examen
// (data/test-gen.js). Los demas idiomas NO usan esta lista: piden sus
// propios mazos con bonusDecksForLanguage() -- ver mas abajo.
// NOTA: "past-time" e "idioms" se quitan de aqui para las unidades que los
// exigen como REQUISITO (ver requiredPops) -- no se listan dos veces.
const BONUS_LINKS = [
  { id: "irregular-verbs", label: "Verbos irregulares" },
  { id: "regular-past", label: "Pasado regular (-ed)" },
  { id: "past-time", label: "Expresiones de tiempo" },
  { id: "idioms", label: "Idioms (modismos)" },
];

// Orden de las 6 competencias en la lista de tarjetas banner.
const ORBIT = ["grammar", "vocabulary", "reading", "listening", "speaking", "writing"];

// TAMANO UNICO para TODAS las tarjetas grandes de la pantalla de unidad (Tu
// unidad, Actividades extra, Bonos, Verbos de este tema, Resumen de la
// unidad): pedido de Joshua, "las tarjetas de igual tamano, para que los
// carriles se vean bonitos" / "haz tarjetas estilo Netflix con estos
// tambien". Antes cada carril tenia su propio ancho/alto (competencias
// grandes, actividades chicas, Bonos/Verbos como pastillas de texto) y el
// conjunto se veia disparejo al bajar la pantalla.
const BIG_CARD_CLS = "shrink-0 w-80 sm:w-96 h-28 sm:h-32";

/**
 * Idioma en el que se escribe la NAVEGACION de esta unidad.
 * Con inmersion ON -> el idioma meta de la unidad. OFF -> espanol (L1).
 * Un solo sitio decide esto, para que ningun boton quede a medias.
 * @param {object} unit
 * @returns {string} codigo ISO
 */
function navLang(unit) {
  return getImmersion() ? (unit?.language || "en") : "es";
}

/**
 * Titulo de cada carril de la pantalla de unidad (Tu unidad, Actividades extra,
 * Bonos, Verbos de este tema, Resumen). Antes era texto gris chico (text-xs
 * slate-500) y casi no se leia. Ahora es un encabezado de verdad (h2, para el
 * lector de pantalla) con una barra de color a la izquierda. Un solo sitio
 * para el estilo: los cinco carriles lo usan (DRY).
 * Color: text-slate-100 es un TOKEN que se invierte solo en modo claro (ver
 * styles/app.css). text-white no se invierte y desaparecia sobre fondo claro.
 * @param {string} text
 */
function sectionTitle(text) {
  return el("div", { class: "flex items-center gap-2.5 px-0.5" },
    el("span", { class: "w-1 h-6 rounded-full bg-gradient-to-b from-amber-400 to-fuchsia-500", "aria-hidden": "true" }),
    el("h2", { class: "text-base sm:text-lg font-black uppercase tracking-wider text-slate-100" }, text));
}

/**
 * Bloque de contenido de la unidad: tarjeta del profe + mosaico de competencias.
 * @param {object} unit - unidad del curso
 * @param {Object} progressMap - id de leccion -> { status }
 * @param {object} [user] - usuario actual
 */
export function unitContent(unit, progressMap, user) {
  const name = robotName();

  // Al terminar la ULTIMA competencia de la unidad, abrimos el boletin solo.
  // Releemos el progreso fresco (para tener las notas recien guardadas).
  let reportShown = false;
  const onSkillDone = async () => {
    if (reportShown || !user?.id) return;
    reportShown = await maybeShowUnitReport(unit, user);
  };

  // coachBubble() necesita poder "clickear" la tarjeta de la competencia que
  // le falta al alumno (ver mas abajo, onGoSkill) -- por eso se crea ANTES de
  // `list`: su callback solo se ejecuta cuando el alumno toca la burbuja, y
  // para entonces `list` ya existe (closure). El fallo se REPORTA en vez de
  // morir en silencio: una tarjeta que no hace nada deja al alumno pensando
  // que la app esta rota.
  const coach = coachBubble(unit, progressMap, user, (skillId) => {
    const card = list && list.querySelector('[data-skill="' + skillId + '"]');
    if (card) { card.click(); return; }
    console.warn("[unit-coach] no encuentro la tarjeta de", skillId);
  });

  // Tarjeta PROTAGONISTA: el profe mirando al alumno. En modo humano (default)
  // muestra su RETRATO real de fondo (Megan, rol course, igual que Mathias en
  // features/speaking-screen.js -- DRY); en modo robot, cae al icono grande de
  // marca de agua (ver activityCard). Al tocarla, Megan dice QUE TE FALTA en
  // una burbuja (ver unit-coach.js), nunca abre una clase sin que el alumno elija.
  const hero = activityCard({
    grad: accentGrad("brand"), icon: ICONS.chat, featured: true,
    avatarSrc: teacherPortraitSrc("course"),
    badge: "NUEVO",
    title: "Tu clase con " + name,
    subtitle: "Toca para que " + name + " te diga que te falta, o elige una competencia abajo.",
    cta: "Preguntar a " + name,
    onClick: () => coach.mostrar(),
  });

  // Las 6 competencias como CARRIL HORIZONTAL con flechas (ver ui/carousel.js,
  // pedido de Joshua). Las tarjetas (ver ui/hub-ui.js::activityBanner) se
  // envuelven en BIG_CARD_CLS -- activityBanner es w-full por diseño (se usa
  // asi en ningun otro lado mas que aqui, ver grep), asi que w-full solo
  // necesita un contenedor con ancho propio para convertirse en tarjeta de
  // carril en vez de barra completa.
  // Examen final: SEPTIMA tarjeta del mismo carril (ver encabezado del
  // archivo). Bloqueada hasta que las 6 competencias esten "done" -- nunca se
  // agrega un boton/enlace que no hace nada, por eso sale sin href/onClick
  // mientras este bloqueada (activityBanner pinta el candado solo).
  const examLesson = (unit.lessons || []).find((l) => l.kind === "test");
  const examUnlocked = ORBIT.every((key) => isSkillDone(key, unit, progressMap));
  const examItem = examLesson
    ? el("div", { class: BIG_CARD_CLS }, examCard(unit, examLesson, examUnlocked, progressMap))
    : null;

  const list = el("section", { class: "space-y-2" },
    sectionTitle("Tu unidad (" + unit.title + ")"),
    carousel(
      [...ORBIT.map((key) => el("div", { class: BIG_CARD_CLS },
        skillCard(key, unit, progressMap, user, onSkillDone))), examItem].filter(Boolean),
      { ariaLabel: "Competencias de esta unidad" },
    ));

  // Carril de POPs pequenos (ver ui/carousel.js, mismo patron que las 6
  // competencias): cuento, videollamada, input gramatical y -si el idioma
  // tiene guia- pronunciacion/repaso. El examen vive ahora en el carril de
  // arriba como septima tarjeta (ver examItem), no aqui.
  const requiredDeckIds = requiredBonusDeckIds(unit);
  const extraPops = [
    miniPop(uiLabel("story", navLang(unit)), uiLabel("storyDesc", navLang(unit)), ICONS.book, "from-indigo-500 to-fuchsia-600", () => openStory(unit, user?.id)),
    miniPop(uiLabel("call", navLang(unit)), uiLabel("callDesc", navLang(unit)), SKILL_META.speaking.icon, "from-sky-500 to-cyan-600",
      () => openVoiceCall({ title: unit.title, level: unit.level, label: "Videollamada", targetLang: unit.language || "en", userId: user?.id })),
    grammarInputPop(unit, user),
  ];
  if (hasPronunciation(unit.language || "en")) {
    extraPops.push(miniPop(uiLabel("pronunciation", navLang(unit)), uiLabel("pronunciationDesc", navLang(unit)), ICONS.sound, "from-cyan-500 to-sky-600",
      () => openPronunciationLab(unit)));
  }
  if (hasCheckpoint(unit)) {
    extraPops.push(miniPop(uiLabel("review", navLang(unit)), uiLabel("reviewDesc", navLang(unit)), ICONS.target, "from-rose-500 to-pink-600",
      () => openCheckpoint(unit, { userId: user?.id })));
  }
  const extras = el("section", { class: "mt-5 space-y-2" },
    sectionTitle("Actividades extra"),
    carousel(
      extraPops.map((card) => el("div", { class: BIG_CARD_CLS }, card)),
      { ariaLabel: "Actividades extra de esta unidad" },
    ));

  // Bonos como carril de tarjetas banner (ver ui/carousel.js). En INGLES: la
  // lista curada (gramatica + vocabulario del nivel). En otros idiomas: sus
  // mazos propios (ej. portugues -> falsos amigos + verbos irregulares).
  // Los mazos que esta unidad ya exige como REQUISITO (requiredDeckIds) se
  // quitan de aqui -- no se listan dos veces como "opcional" Y "obligatorio".
  const lang = unit.language || "en";
  let bonusCards;
  if (lang === "en") {
    const vocabDecks = VOCAB_DECKS.filter((d) => d.level === unit.level);
    bonusCards = [
      ...BONUS_LINKS.filter((b) => !requiredDeckIds.includes(b.id)).map((b) => bonusCard(b.id, "amber")),
      ...vocabDecks.map((d) => bonusCard(d.id, "sky")),
    ].filter(Boolean);
  } else {
    bonusCards = bonusDecksForLanguage(lang).map((d) => bonusCard(d.id, "amber")).filter(Boolean);
  }
  const bonusPops = bonusCards.length ? el("section", { class: "mt-6 space-y-2" },
    sectionTitle("Bonos"),
    carousel(bonusCards.map((c) => el("div", { class: BIG_CARD_CLS }, c)), { ariaLabel: "Bonos de esta unidad" })) : null;

  // Verbos CONJUGADOS atados al TEMA de esta unidad (data/topic-verb-decks.js).
  // Si la unidad ya los exige como REQUISITO (requiredDeckIds, ver
  // core/unit-requirements.js), NO se repiten aqui como "opcionales": solo
  // aparecen sueltos en unidades que todavia no tienen ese requisito.
  const topicVerbDecks = (lang === "en" && !requiredDeckIds.length)
    ? bonusDecksForLanguage(lang).filter((d) => d.topic === unit.id)
    : [];
  const verbCards = topicVerbDecks.map((d) => bonusCard(d.id, "emerald")).filter(Boolean);
  const topicVerbsPops = verbCards.length ? el("section", { class: "mt-6 space-y-2" },
    sectionTitle("Verbos de este tema"),
    carousel(
      verbCards.map((c) => el("div", { class: BIG_CARD_CLS }, c)),
      { ariaLabel: "Verbos de este tema" },
    )) : null;

  // Boletin + Cuaderno, tambien en carril (mismo formato que los demas,
  // pedido de Joshua) y AL FINAL de la pantalla: son el cierre/repaso de la
  // unidad, no un tramite a mitad de camino. BIG_CARD_CLS (mismo tamano que
  // Tu unidad y Actividades extra): antes tenian su propio ancho/alto mas
  // chico y el conjunto de carriles se veia disparejo.
  const summary = el("section", { class: "mt-6 space-y-2" },
    sectionTitle("Resumen de la unidad"),
    carousel(
      [boletinButton(unit, progressMap, user), notebookButton(unit, user)]
        .map((btn) => el("div", { class: BIG_CARD_CLS }, btn)),
      { ariaLabel: "Resumen de la unidad" },
    ));

  return el("div", {},
    hero,
    coach.caja,
    list,
    extras,
    topicVerbsPops,
    bonusPops,
    summary);
}

/**
 * Lanza DIRECTO la actividad real de una competencia para una unidad dada.
 * UNICA fuente de verdad de "que pantalla corresponde a cada competencia"
 * -- antes esto vivia SOLO adentro de skillCard() (el mosaico del hub); ahora
 * tambien lo usa el coach del dia (features/daily-guide.js) para que su
 * boton "Empezar la clase" abra la actividad de una vez, en vez de mandar a
 * una pantalla generica que ni siquiera sabe en que unidad estabas (ver
 * docs/ROADMAP.md, P1: "Coach Empezar la clase lanza DIRECTO la actividad").
 * @param {object} unit
 * @param {string} skill - uno de SKILL_META (grammar/vocabulary/reading/...)
 * @param {{userId?: string, lessonId?: string, onComplete?: Function}} [opts]
 */
export function openSkillActivity(unit, skill, opts = {}) {
  const { userId, lessonId, onComplete } = opts;
  const markDone = () => onComplete?.();

  // Reading = lectura en voz alta con feedback de pronunciacion de Bymax.
  // Speaking = escucha y repite (Bymax dice, tu repites; autoevaluacion sin mic).
  // El resto de competencias = clase interactiva con Bymax.
  if (skill === "reading") {
    openReadingLab(unit, { userId, progressId: lessonId, onComplete: markDone });
  } else if (skill === "speaking") {
    // Japones: de palabras sueltas ya conocidas a frases completas (ver
    // ADR-008 y features/speaking-ja.js) -- arrancar directo en frases con
    // particulas/conjugacion es tirar al alumno a la alberca honda.
    if (unit.language === "ja") openJaSpeaking(unit, { userId, progressId: "speaking-" + unit.id, onComplete: markDone });
    else openSpeaking(unit, { repeat: true, userId, progressId: "speaking-" + unit.id, onComplete: markDone });
  } else if (skill === "listening") {
    // Japones: la historia libre de IA examina con material nuevo que nadie
    // puede entender todavia (ver ADR-008). Primero se entrena el oido con
    // vocabulario YA visto (features/listening-lab-ja.js); la historia con
    // IA queda ahi mismo como reto opcional/avanzado.
    if (unit.language === "ja") openJaListeningLab(unit, { userId, onComplete: markDone });
    else openListeningLab(unit, { userId, onComplete: markDone });
  } else if (skill === "writing") {
    // Japones: el hub generico de Writing asume que el alumno ya TECLEA el
    // idioma meta (ensayos, correos...) -- no aplica si todavia no sabe leer
    // kana. Se manda al puente propio (ver features/writing-ja.js), nunca al
    // mismo menu de ensayos libres que usan los demas idiomas.
    if (unit.language === "ja") openJaWriting(unit, { userId, onComplete: markDone });
    else openWriting(unit, { userId, onComplete: markDone });
  } else if (skill === "vocabulary") {
    openVocabClass(unit, { userId, progressId: lessonId, onComplete: markDone });
  } else {
    openSkillClass(unit, skill, { userId, onComplete: markDone });
  }
}

/**
 * Si la unidad ya quedo completa, abre su boletin. Compartido entre el hub
 * (que ademas evita repetirlo con `reportShown`, ver onSkillDone arriba) y
 * el coach del dia, que lanza la actividad SIN pasar por el hub.
 * @returns {Promise<boolean>} true si el boletin se abrio
 */
export async function maybeShowUnitReport(unit, user) {
  if (!user?.id) return false;
  const fresh = await getCourseProgress(user.id);
  if (isUnitComplete(unit, fresh)) { openUnitReport(unit, fresh, user); return true; }
  return false;
}

/** Boton "Cuaderno de la unidad": errores acumulados + vocabulario + pronombres
 * del capitulo (repaso y estudio). La profe lo llena al terminar cada clase. */
function notebookButton(unit, user) {
  return el("button", {
    type: "button",
    class: "w-full h-full flex items-center justify-center gap-2 rounded-2xl px-4 py-3 font-semibold text-white shadow-lg " +
      "bg-gradient-to-r from-emerald-600 to-teal-700 hover:brightness-110 focus:outline focus:outline-2 focus:outline-white/70",
    onclick: () => openNotebook(unit, user),
    "aria-label": "Abrir el cuaderno de la unidad (errores, vocabulario y pronombres)",
  },
    el("span", { class: "w-6 h-6", html: ICONS.book }),
    el("span", {}, uiLabel("notebook", navLang(unit))));
}

/** Boton "Boletin de la unidad": abre el resumen/calificacion. Relee el progreso
 * fresco para reflejar lo recien hecho. Se resalta si la unidad ya esta completa. */
function boletinButton(unit, progressMap, user) {
  const complete = isUnitComplete(unit, progressMap);
  const open = async () => {
    const fresh = user?.id ? await getCourseProgress(user.id) : progressMap;
    openUnitReport(unit, fresh, user);
  };
  return el("button", {
    type: "button",
    class: "w-full h-full flex items-center justify-center gap-2 rounded-2xl px-4 py-3 font-semibold text-white shadow-lg " +
      "hover:brightness-110 focus:outline focus:outline-2 focus:outline-white/70 " +
      (complete ? "bg-gradient-to-r from-emerald-500 to-teal-600" : "bg-gradient-to-r from-sky-600 to-indigo-700"),
    onclick: open,
    "aria-label": "Ver el boletin de resultados de la unidad",
  },
    el("span", { class: "w-6 h-6", html: ICONS.star }),
    el("span", {}, complete ? uiLabel("reportDone", navLang(unit)) : uiLabel("report", navLang(unit))));
}

/**
 * Id de progreso de una competencia: speaking usa un id sintetico, el resto
 * el id de su leccion. Unica fuente de verdad -- la reusa tambien examCard()
 * para saber si ya se puede desbloquear el examen (ver mas abajo).
 */
function skillProgressId(key, unit) {
  return key === "speaking" ? "speaking-" + unit.id : lessonForSkill(unit, key)?.id;
}

/** True si esa competencia ya esta "done" en el progreso guardado. */
function isSkillDone(key, unit, progressMap) {
  const id = skillProgressId(key, unit);
  return id ? progressMap[id]?.status === "done" : false;
}

/**
 * Tarjeta BANNER del EXAMEN FINAL (ver ui/hub-ui.js::activityBanner), como
 * SEPTIMA tarjeta del carril "Tu unidad" -- pedido de Joshua: "agregar este
 * examen final como una tarjeta mas, solo que bloqueada hasta que se cumplan
 * todas las competencias de la unidad". Antes vivia aparte, en una fila de
 * burbujas circulares; ahora es una tarjeta mas, bloqueada (candado, inerte,
 * sin href/onClick) hasta que `unlocked` sea true.
 */
function examCard(unit, examLesson, unlocked, progressMap) {
  const lang = navLang(unit);
  const done = progressMap[examLesson.id]?.status === "done";
  return activityBanner({
    href: unlocked ? `#/leccion/${examLesson.id}` : undefined,
    locked: !unlocked,
    grad: "from-amber-500 to-orange-600",
    icon: ICONS.star,
    title: uiLabel("exam", lang),
    subtitle: unlocked ? uiLabel("examReadyDesc", lang) : uiLabel("examLockedDesc", lang),
    cta: done ? "Repasar" : "Empezar",
    done,
    ariaLabel: !unlocked
      ? uiLabel("exam", lang) + ": " + uiLabel("examLockedDesc", lang)
      : done ? "Examen de unidad aprobado, repasar" : "Examen de unidad, demuestra lo aprendido",
  });
}

/**
 * Tarjeta BANNER de una competencia (ver ui/hub-ui.js::activityBanner), ahora
 * dentro de un carril horizontal con flechas (ver ui/carousel.js). Al tocarla,
 * el profe da la clase de esa skill con el contenido real de la unidad.
 * Muestra un check verde si ya se completo.
 */
function skillCard(key, unit, progressMap, user, onSkillDone) {
  const meta = SKILL_META[key];
  // Nombre de la competencia. Sigue el MISMO interruptor que el resto de la
  // navegacion: o toda la pantalla esta en inmersion, o ninguna parte lo esta.
  const name = skillLabel(key, navLang(unit));
  const lesson = lessonForSkill(unit, key);
  const done = isSkillDone(key, unit, progressMap);

  const onclick = () => openSkillActivity(unit, key, {
    userId: user?.id, lessonId: lesson?.id,
    // Al terminar una competencia: dispara el enganche de la unidad (revisa si
    // ya esta completa para abrir el boletin). Sin esto, el clic moria con
    // ReferenceError (markDone no existia) -> "no pasa nada".
    onComplete: () => onSkillDone?.(),
  });

  const card = activityBanner({
    grad: meta.gradient, icon: meta.icon,
    title: name, subtitle: meta.subtitle,
    cta: done ? "Repasar" : "Empezar",
    done,
    onClick: onclick,
    ariaLabel: (key === "reading" ? "Reading Lab (comprensi\u00f3n) de " : key === "speaking" ? "Escucha y repite: " : key === "listening" ? "Listening Lab (escucha una historia): " : key === "writing" ? "Escritura: " : key === "vocabulary" ? "Vocab Lab: " : "Clase de ") + meta.subtitle + " con " + robotName(),
  });
  // data-skill: lo usa la burbuja de Megan (unit-coach.js) para llevarte
  // directo a la competencia que te falta, reusando ESTE mismo onclick en vez
  // de duplicar la logica de apertura de cada lab.
  card.dataset.skill = key;
  return card;
}

/** POP de INPUT ESTRUCTURADO (Structured Input, VanPatten): procesar la forma
 * para captar el significado. Determinista (core/grammar-si.js). Si la unidad no
 * da variedad suficiente, cae a la clase de gramática con Bymax. */
function grammarInputPop(unit, user) {
  const grammarLesson = lessonForSkill(unit, "grammar");
  const onclick = () => {
    const ok = openGrammarInput(unit, { userId: user?.id, progressId: grammarLesson?.id });
    if (!ok) openSkillClass(unit, "grammar", { userId: user?.id });
  };
  return miniPop(uiLabel("grammarInput", navLang(unit)), uiLabel("grammarInputDesc", navLang(unit)), ICONS.grid, "from-violet-500 to-purple-600", onclick);
}

/** POP pequeno generico (cuento, conversacion, anti-errores). */
function miniPop(label, sub, icon, gradient, onclick) {
  return el("button", {
    type: "button",
    class: `w-full h-full flex flex-col items-center justify-center gap-1 rounded-2xl p-3 min-h-[92px] text-white shadow-lg ` +
      `bg-gradient-to-br ${gradient} hover:brightness-110 focus:outline focus:outline-2 focus:outline-white/70 text-center`,
    onclick,
    "aria-label": label + ": " + sub,
  },
    el("span", { class: "w-7 h-7", html: icon }),
    el("span", { class: "font-bold text-sm leading-tight" }, label),
    el("span", { class: "text-[10px] text-white/80 leading-tight" }, sub));
}

// Icono + gradiente por defecto de cada "familia" de bono (si el mazo no trae
// su propio `gradient`, ver data/bonus-decks.js). amber = verbos genericos,
// sky = vocabulario, emerald = verbos del tema.
const BONUS_TONE_ICON = { amber: ICONS.star, sky: ICONS.book, emerald: ICONS.clock };
const BONUS_TONE_GRAD = {
  amber: "from-amber-500 to-orange-600",
  sky: "from-sky-500 to-cyan-600",
  emerald: "from-emerald-500 to-teal-600",
};

/**
 * Tarjeta BANNER de un mazo Bonus (ver ui/hub-ui.js::activityBanner) -- antes
 * era una pastilla de texto (ui/badge.js::chip), pedido de Joshua: "haz
 * tarjetas estilo Netflix con estos tambien". Usa el gradiente propio del
 * mazo si lo trae (cada mazo en data/*-decks.js ya tiene el suyo); si no, cae
 * al color de su familia (tone). Si el id no existe, no hay tarjeta rota: se
 * devuelve null y el llamador lo filtra (misma regla del resto del archivo).
 */
function bonusCard(id, tone = "amber") {
  const deck = bonusDeckById(id);
  if (!deck) return null;
  return activityBanner({
    href: `#/bonus/${id}`,
    grad: deck.gradient || BONUS_TONE_GRAD[tone] || BONUS_TONE_GRAD.amber,
    icon: BONUS_TONE_ICON[tone] || ICONS.star,
    title: deck.title,
    subtitle: deck.subtitle || "",
    cta: "Ver mazo",
    ariaLabel: deck.subtitle ? deck.title + ": " + deck.subtitle : deck.title,
  });
}
