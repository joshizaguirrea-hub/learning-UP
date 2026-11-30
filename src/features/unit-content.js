/**
 * features/unit-content.js — Hub de la unidad: Bymax al CENTRO, skills en POPs.
 *
 * Capa de feature (presentacion). Rediseno "vivo": la mascota de Bymax queda al
 * centro mirando al alumno, rodeada por las 6 competencias en POPs (grid 3x3).
 * Al tocar un POP, Bymax DA la clase de esa competencia con el contenido real de
 * la unidad (features/skill-class.js). Alrededor, POPs pequenos para el examen,
 * el cuento, la videollamada (llamada en vivo IA) y los bonos. Mas dinamico y personal.
 */
import { SKILL_META, skillLabel } from "../data/skill-meta.js";
import { uiLabel } from "../data/ui-labels.js";
import { getImmersion } from "../ui/prefs.js";
import { VOCAB_DECKS } from "../data/vocab-decks.js";
import { bonusDecksForLanguage, bonusDeckById } from "../data/bonus-decks.js";
import { requiredBonusDeckIds, BONUS_DONE_PREFIX } from "../core/unit-requirements.js";
import { ICONS } from "../ui/icons.js";
import { robotName, teacherPortraitSrc } from "../ui/robot.js";
import { bymaxMascot } from "../ui/bymax-mascot.js";
import { portraitImg } from "../ui/avatars.js";
import { el } from "../ui/dom.js";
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

// Orden de las 6 competencias ORBITANDO a Bymax, en el sentido del reloj desde
// arriba. Se posicionan con trigonometria sobre un circulo (ver orbit()).
const ORBIT = ["grammar", "vocabulary", "reading", "listening", "speaking", "writing"];
const ORBIT_RADIUS = 46; // radio en % del contenedor cuadrado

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
 * Bloque de contenido de la unidad: hub central con Bymax + POPs.
 * @param {object} unit - unidad del curso
 * @param {Object} progressMap - id de leccion -> { status }
 * @param {object} [user] - usuario actual
 * @param {Set<string>} [bonusDone] - ids "bonus:<deckId>" ya dominados (ver
 *   core/unit-requirements.js). Solo importa para unidades que exigen mazos
 *   Bonus como requisito; para las demas se ignora sin costo.
 */
export function unitContent(unit, progressMap, user, bonusDone = new Set()) {
  const name = robotName();

  // Al terminar la ULTIMA competencia de la unidad, abrimos el boletin solo.
  // Releemos el progreso fresco (para tener las notas recien guardadas).
  let reportShown = false;
  const onSkillDone = async () => {
    if (reportShown || !user?.id) return;
    reportShown = await maybeShowUnitReport(unit, user);
  };

  // POP central: el profe mirando al alumno. En modo humano (default) llena el
  // circulo con su RETRATO (Megan, rol course); en modo robot, la mascota Bymax.
  // Al tocarlo, Megan dice QUE TE FALTA en una burbuja (ver unit-coach.js).
  //
  // Se crea aqui, antes del boton, porque el onclick lo necesita. La burbuja
  // en si no se pinta hasta que el alumno toca: nada de abrumar al entrar.
  // Megan guia desde la PROPIA pantalla (ver unit-coach.js). Se crea ANTES
  // del boton porque su onclick la necesita; el callback usa `ring`, que se
  // declara mas abajo, y eso es correcto porque solo se ejecuta cuando el
  // alumno pulsa, con todo ya construido.
  //
  // El fallo se REPORTA en vez de morir en silencio: si el POP no aparece, un
  // boton que no hace nada deja al alumno pensando que la app esta rota.
  const coach = coachBubble(unit, progressMap, user, (skillId) => {
    const pop = ring && ring.querySelector('[data-skill="' + skillId + '"]');
    if (pop) { pop.click(); return; }
    console.warn("[unit-coach] no encuentro el POP de", skillId);
  });

  const faceSrc = teacherPortraitSrc("course");
  const face = faceSrc
    ? el("div", { class: "w-full h-full" }, portraitImg(faceSrc))
    : el("div", { class: "translate-y-1" }, bymaxMascot("lg"));
  const center = el("button", {
    type: "button",
    class: "grid place-items-center rounded-full overflow-hidden w-[150px] h-[150px] sm:w-[176px] sm:h-[176px] " +
      "bg-[radial-gradient(circle_at_50%_42%,rgba(167,139,250,0.35),rgba(139,92,246,0.12)_62%,transparent_72%)] " +
      "ring-2 ring-violet-400/40 hover:ring-violet-300/70 " +
      "focus:outline focus:outline-2 focus:outline-white/80",
    onclick: () => coach.mostrar(),
    "aria-label": "Preguntar a " + name + " que me falta en esta unidad",
  }, face);

  // Las 6 competencias ORBITANDO a Bymax en un circulo real (posicion absoluta
  // calculada con seno/coseno). Contenedor cuadrado y responsivo.
  const ring = orbit(center,
    ORBIT.map((key) => skillPop(key, unit, progressMap, user, onSkillDone)));

  // Fila de POPs pequenos (tarjeta rectangular): cuento, videollamada, input
  // gramatical y -si el idioma tiene guia- pronunciacion/repaso. El examen y
  // los REQUISITOS (verbos del tema/idioms/expresiones) ya NO viven aqui: son
  // burbujas circulares, ver requiredPopsRow() -- misma familia visual que las
  // 6 competencias, no un tramite rectangular aparte.
  const requiredDeckIds = requiredBonusDeckIds(unit);
  const extraPops = [
    miniPop(uiLabel("story", navLang(unit)), uiLabel("storyDesc", navLang(unit)), ICONS.book, "from-indigo-500 to-fuchsia-600", () => openStory(unit)),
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
  const extras = el("div", { class: "mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3" }, ...extraPops);

  // Bonos como POPs pequenos tipo pastilla. En INGLES: la lista curada
  // (gramatica + vocabulario del nivel). En otros idiomas: sus mazos propios
  // (ej. portugues -> falsos amigos + verbos irregulares).
  // Los mazos que esta unidad ya exige como REQUISITO (requiredDeckIds) se
  // quitan de aqui -- no se listan dos veces como "opcional" Y "obligatorio".
  const lang = unit.language || "en";
  let pills;
  if (lang === "en") {
    const vocabDecks = VOCAB_DECKS.filter((d) => d.level === unit.level);
    pills = [
      ...BONUS_LINKS.filter((b) => !requiredDeckIds.includes(b.id)).map((b) => bonusPill(b.id, b.label, "amber")),
      ...vocabDecks.map((d) => bonusPill(d.id, d.title, "sky")),
    ];
  } else {
    pills = bonusDecksForLanguage(lang).map((d) => bonusPill(d.id, d.title, "amber"));
  }
  const bonusPops = pills.length ? el("section", { class: "mt-6" },
    el("p", { class: "text-xs uppercase tracking-wide text-slate-500 mb-2" }, "Bonos"),
    el("div", { class: "flex flex-wrap gap-2" }, ...pills)) : null;

  // Verbos CONJUGADOS atados al TEMA de esta unidad (data/topic-verb-decks.js).
  // Si la unidad ya los exige como REQUISITO (ver requiredPopsRow, arriba en
  // el return), NO se repiten aqui como "opcionales": solo aparecen sueltos en
  // unidades que todavia no tienen ese requisito (ver core/unit-requirements.js).
  const topicVerbDecks = (lang === "en" && !requiredDeckIds.length)
    ? bonusDecksForLanguage(lang).filter((d) => d.topic === unit.id)
    : [];
  const topicVerbsPops = topicVerbDecks.length ? el("section", { class: "mt-6" },
    el("p", { class: "text-xs uppercase tracking-wide text-slate-500 mb-2" }, "Verbos de este tema"),
    el("div", { class: "flex flex-wrap gap-2" },
      ...topicVerbDecks.map((d) => bonusPill(d.id, d.title, "emerald")))) : null;

  // Burbujas circulares "Para pasar esta unidad": el examen + (si la unidad
  // los exige) los mazos requeridos. Flotan con su propio ritmo (.robot-float
  // + delay escalonado) para sentirse vivas, no una lista de tramites.
  const requiredRow = requiredPopsRow(unit, progressMap, bonusDone, requiredDeckIds);

  return el("div", {},
    el("div", { class: "flex items-center gap-2 mb-3" },
      el("h2", { class: "font-bold text-lg" }, "Tu clase con " + name),
      el("span", { class: "text-[10px] font-black tracking-widest bg-violet-500/20 text-violet-300 px-2 py-0.5 rounded-full" }, "NUEVO")),
    el("p", { class: "text-sm text-slate-400 mb-4" },
      "Toca a " + name + " para que te diga que te falta, o elige una competencia y te la explica al momento."),
    ring,
    coach.caja,
    requiredRow,
    extras,
    boletinButton(unit, progressMap, user),
    notebookButton(unit, user),
    topicVerbsPops,
    bonusPops);
}

/**
 * Lanza DIRECTO la actividad real de una competencia para una unidad dada.
 * UNICA fuente de verdad de "que pantalla corresponde a cada competencia"
 * -- antes esto vivia SOLO adentro de skillPop() (la rueda del hub); ahora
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
    class: "mt-3 w-full flex items-center justify-center gap-2 rounded-2xl px-4 py-3 font-semibold text-white shadow-lg " +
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
    class: "mt-5 w-full flex items-center justify-center gap-2 rounded-2xl px-4 py-3 font-semibold text-white shadow-lg " +
      "hover:brightness-110 focus:outline focus:outline-2 focus:outline-white/70 " +
      (complete ? "bg-gradient-to-r from-emerald-500 to-teal-600" : "bg-gradient-to-r from-sky-600 to-indigo-700"),
    onclick: open,
    "aria-label": "Ver el boletin de resultados de la unidad",
  },
    el("span", { class: "w-6 h-6", html: ICONS.star }),
    el("span", {}, complete ? uiLabel("reportDone", navLang(unit)) : uiLabel("report", navLang(unit))));
}

/**
 * Coloca los POPs de competencia en un CIRCULO real alrededor del centro.
 * Contenedor cuadrado y responsivo; cada POP se posiciona con seno/coseno.
 * @param {HTMLElement} center - POP central (Bymax)
 * @param {HTMLElement[]} pops - POPs de competencia (en orden horario desde arriba)
 */
function orbit(center, pops) {
  const n = pops.length;
  const placed = pops.map((pop, i) => {
    // Arranca arriba (-90 grados) y avanza en sentido horario.
    const ang = (-90 + (360 / n) * i) * (Math.PI / 180);
    const x = 50 + ORBIT_RADIUS * Math.cos(ang);
    const y = 50 + ORBIT_RADIUS * Math.sin(ang);
    return el("div", {
      class: "absolute -translate-x-1/2 -translate-y-1/2",
      style: `left:${x.toFixed(2)}%;top:${y.toFixed(2)}%`,
    }, pop);
  });
  const centerWrap = el("div", {
    class: "absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2",
  }, center);
  return el("div", { class: "relative mx-auto w-full max-w-[460px] aspect-square my-2" },
    centerWrap, ...placed);
}

/**
 * POP de una competencia. Al tocarlo, Bymax da la clase de esa skill con el
 * contenido real de la unidad. Muestra un check si ya se completo su leccion.
 */
function skillPop(key, unit, progressMap, user, onSkillDone) {
  const meta = SKILL_META[key];
  // Nombre de la competencia. Sigue el MISMO interruptor que el resto de la
  // navegacion: o toda la pantalla esta en inmersion, o ninguna parte lo esta.
  const name = skillLabel(key, navLang(unit));
  const lesson = lessonForSkill(unit, key);
  // Check: speaking usa id sintetico; el resto, el id de su leccion.
  const doneId = key === "speaking" ? "speaking-" + unit.id : lesson?.id;
  const done = doneId ? progressMap[doneId]?.status === "done" : false;
  const check = el("span", { class: "absolute top-1 right-1 w-5 h-5 text-white bg-emerald-600/80 rounded-full p-0.5" + (done ? "" : " hidden"), html: ICONS.check });

  const onclick = () => openSkillActivity(unit, key, {
    userId: user?.id, lessonId: lesson?.id,
    // Al terminar una competencia: dispara el enganche de la unidad (revisa si
    // ya esta completa para abrir el boletin). Sin esto, el clic moria con
    // ReferenceError (markDone no existia) -> "no pasa nada".
    onComplete: () => onSkillDone?.(),
  });

  return el("button", {
    type: "button",
    // data-skill: lo usa la burbuja de Megan (unit-coach.js) para llevarte
    // directo a la competencia que te falta, reusando ESTE mismo onclick en
    // vez de duplicar la logica de apertura de cada lab.
    "data-skill": key,
    class: `relative flex flex-col items-center justify-center gap-0.5 rounded-full ` +
      `w-[84px] h-[84px] sm:w-[104px] sm:h-[104px] px-1 text-center ` +
      `bg-gradient-to-br ${meta.gradient} shadow-lg text-white ` +
      "hover:brightness-110 hover:scale-105 transition-transform " +
      "focus:outline focus:outline-2 focus:outline-white/80",
    onclick,
    "aria-label": (key === "reading" ? "Reading Lab (comprensi\u00f3n) de " : key === "speaking" ? "Escucha y repite: " : key === "listening" ? "Listening Lab (escucha una historia): " : key === "writing" ? "Escritura: " : key === "vocabulary" ? "Vocab Lab: " : "Clase de ") + meta.subtitle + " con " + robotName(),
  },
    check,
    el("span", { class: "w-6 h-6 sm:w-8 sm:h-8 rounded-lg bg-white/15 grid place-items-center", html: meta.icon }),
    el("span", { class: "font-bold text-[10px] sm:text-xs leading-tight max-w-full break-words hyphens-auto" }, name));
}

// Etiqueta CORTA y icono de cada mazo requerido, para que quepan dentro de una
// burbuja circular (como las 6 competencias: una palabra, no un titulo largo).
// El titulo completo sigue disponible en el aria-label, nada se pierde.
const REQUIRED_LABELS = { idioms: "Idioms", "past-time": "Expresiones" };
const REQUIRED_ICONS = { idioms: ICONS.chat, "past-time": ICONS.calendar };

/**
 * Burbuja circular "flotante" de un requisito de la unidad (examen, verbos del
 * tema, idioms, expresiones). Mismo lenguaje visual EXACTO que las 6 POPs de
 * competencia que orbitan a Bymax (circulo + check superpuesto al dominarlo),
 * en vez de la tarjeta rectangular de antes: se siente parte de la MISMA
 * familia divertida, no un tramite aparte pegado abajo.
 *
 * La clase .robot-float (ya existe en app.css para la mascota) + un delay
 * distinto por burbuja logra que floten cada una a su propio ritmo -- vivas,
 * no sincronizadas como una maquina.
 */
function floatingPop({ href, label, ariaLabel, icon, done, delayMs = 0 }) {
  const grad = done ? "from-emerald-500 to-teal-600" : "from-amber-500 to-orange-600";
  const check = el("span", {
    class: "absolute top-1 right-1 w-5 h-5 text-white bg-emerald-600/90 rounded-full p-0.5" + (done ? "" : " hidden"),
    html: ICONS.check,
  });
  return el("a", {
    href,
    class: "relative flex flex-col items-center justify-center gap-0.5 rounded-full " +
      "w-[84px] h-[84px] sm:w-[104px] sm:h-[104px] px-1 text-center robot-float " +
      `bg-gradient-to-br ${grad} shadow-lg text-white ` +
      "hover:brightness-110 hover:scale-105 transition-transform " +
      "focus:outline focus:outline-2 focus:outline-white/80",
    style: `animation-delay: ${delayMs}ms`,
    "aria-label": ariaLabel,
  },
    check,
    el("span", { class: "w-6 h-6 sm:w-8 sm:h-8 rounded-lg bg-white/15 grid place-items-center", html: icon }),
    el("span", { class: "font-bold text-[10px] sm:text-xs leading-tight max-w-full break-words hyphens-auto" }, label));
}

/**
 * Fila "Para pasar esta unidad": el examen SIEMPRE, mas (si la unidad lo
 * exige, ver core/unit-requirements.js) los mazos requeridos. Burbujas
 * centradas, flotando con delay escalonado -- ver floatingPop().
 */
function requiredPopsRow(unit, progressMap, bonusDone, requiredDeckIds) {
  const items = [];
  const test = (unit.lessons || []).find((l) => l.kind === "test");
  if (test) {
    const done = progressMap[test.id]?.status === "done";
    items.push(floatingPop({
      href: `#/leccion/${test.id}`,
      label: uiLabel("exam", navLang(unit)),
      ariaLabel: done ? "Examen de unidad aprobado, repasar" : "Examen de unidad, necesario para pasar",
      icon: ICONS.star,
      done,
      delayMs: 0,
    }));
  }
  requiredDeckIds.forEach((id, i) => {
    const deck = bonusDeckById(id);
    if (!deck) return;
    const done = bonusDone.has(BONUS_DONE_PREFIX + id);
    items.push(floatingPop({
      href: `#/bonus/${id}`,
      label: REQUIRED_LABELS[id] || (deck.topic ? "Verbos" : deck.title),
      ariaLabel: done ? deck.title + ", dominado" : deck.title + ", necesario para pasar",
      icon: REQUIRED_ICONS[id] || (deck.topic ? ICONS.clock : ICONS.star),
      done,
      delayMs: (i + 1) * 350,
    }));
  });
  if (!items.length) return null;
  return el("section", { class: "mt-6" },
    el("div", { class: "flex items-center justify-center gap-1.5 mb-3" },
      el("span", { class: "w-4 h-4 text-amber-400", html: ICONS.star }),
      el("p", { class: "text-sm font-bold text-slate-200" }, "Para pasar esta unidad")),
    el("div", { class: "flex flex-wrap justify-center gap-4 sm:gap-6" }, ...items));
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
    class: `flex flex-col items-center justify-center gap-1 rounded-2xl p-3 min-h-[92px] text-white shadow-lg ` +
      `bg-gradient-to-br ${gradient} hover:brightness-110 focus:outline focus:outline-2 focus:outline-white/70 text-center`,
    onclick,
    "aria-label": label + ": " + sub,
  },
    el("span", { class: "w-7 h-7", html: icon }),
    el("span", { class: "font-bold text-sm leading-tight" }, label),
    el("span", { class: "text-[10px] text-white/80 leading-tight" }, sub));
}

/** Pastilla de bono (verbos genericos = ambar, vocabulario = azul, verbos del tema = esmeralda). */
function bonusPill(id, label, tone) {
  const tones = {
    amber: "bg-amber-500/15 text-amber-200 border-amber-500/30 hover:bg-amber-500/25 focus:outline-amber-400",
    sky: "bg-sky-500/15 text-sky-200 border-sky-500/30 hover:bg-sky-500/25 focus:outline-sky-400",
    emerald: "bg-emerald-500/15 text-emerald-200 border-emerald-500/30 hover:bg-emerald-500/25 focus:outline-emerald-400",
  };
  return el("a", {
    href: `#/bonus/${id}`,
    class: "text-sm px-4 py-2 rounded-full border focus:outline focus:outline-2 " + (tones[tone] || tones.amber),
  }, label);
}
