/**
 * features/bymax-session.js — Motor compartido de sesiones con Bymax (chat IA).
 *
 * DRY: tanto la CONVERSACION libre como la CLASE 1 a 1 son el mismo modal (mascota
 * viva + microfono + voz bilingue + memoria de turnos). Lo unico que cambia es el
 * `mode` que viaja al Worker (elige el prompt) y los textos del encabezado. Cada
 * feature (conversation.js, class-tutor.js) solo llama a openBymaxSession(cfg).
 *
 * Sin dependencias raras: fetch nativo. La key vive en el Worker, no aqui.
 */
import { el } from "../ui/dom.js";
import { robotName } from "../ui/robot.js";
import { teacherVoice } from "../ui/robot-prefs.js";
import { setBymaxTalking } from "../ui/bymax-mascot.js";
import { mountTeacher } from "../ui/teacher-presenter.js";
import { bymaxEmote } from "../ui/avatars.js";
import { speakSmart, robotChirp } from "../ui/speech.js";
import { cancelCloud } from "../ui/cloud-tts.js";
import { speechSupported } from "../ui/mic.js";
import { createLiveMic } from "../ui/live-mic.js";
import { ICONS } from "../ui/icons.js";
import { micCode, languageName } from "../data/languages.js";
import { openVocabHelp } from "./vocab-help.js";
import { BYMAX_WORKER_URL, bymaxAiEnabled, multilingualEnabled } from "../config/bymax.js";
import { buildNotebookPrompt } from "../core/notebook.js";
import { parseFeedback, sectionBody } from "../core/feedback.js";
import { addToNotebook } from "../ui/notebook-store.js";
import { recordWritingScore } from "../core/writing-score.js";
import { recordSpeakingScore } from "../core/speaking-score.js";
import { recordSpeakingSession } from "../core/speaking-log.js";
import { sessionEnd } from "../ui/session-end.js";
import { difficultyPrompt, clampLevel, levelLabel, DEFAULT_LEVEL, makeSkillKey, getSkillLevel, setSkillLevel } from "../core/difficulty.js";
import { sessionTheme } from "../ui/session-theme.js";
import { getGrammarSidebarWidth, setGrammarSidebarWidth, GRAMMAR_SIDEBAR_LIMITS, getGrammarSidebarHeight, setGrammarSidebarHeight, GRAMMAR_SIDEBAR_H_LIMITS } from "../ui/prefs.js";
import { attachResizableSplit, trackVisualViewport } from "../ui/resizable-split.js";
import { buildWritingCanvas } from "./writing-canvas.js";

/** Tope de `topic` que acepta el Worker (lo corta a 700). */
const TOPIC_MAX = 700;

/** Burbuja de mensaje (alumno o Bymax). `who="sys"` = aviso centrado de la app.
 * `theme` decide el color (ver ui/session-theme.js); default = look de siempre.
 * `big` = sesion a PANTALLA COMPLETA (ver `fullscreen` en openBymaxSession):
 * burbujas mas espaciosas y con letra mas grande -- el "lienzo" que pidio
 * Joshua para que las clases se sientan amplias, no un modal apretado. */
function bubble(text, who, theme, big) {
  if (who === "sys") {
    return el("div", { class: "flex justify-center" },
      el("div", {
        class: "text-[11px] uppercase tracking-wider font-semibold text-violet-300 " +
          "bg-violet-500/10 border border-violet-500/30 rounded-full px-3 py-1",
      }, text));
  }
  const mine = who === "me";
  return el("div", { class: "flex " + (mine ? "justify-end" : "justify-start") },
    el("div", {
      class: (big
        ? "max-w-[75%] rounded-2xl px-5 py-3.5 text-base leading-relaxed"
        : "max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed") +
        " whitespace-pre-line " + (mine ? theme.bubbleMe : theme.bubbleBot),
    }, text));
}

/**
 * Abre una sesion con Bymax (conversacion o clase).
 * @param {object} cfg
 * @param {"conversation"|"class"} cfg.mode - modo que elige el prompt del Worker
 * @param {string} cfg.topic - tema (titulo de la unidad)
 * @param {string} cfg.level - nivel MCER (A1..C2)
 * @param {string} cfg.title - titulo del encabezado
 * @param {string} cfg.subtitle - subtitulo del encabezado
 * @param {string} [cfg.placeholder] - placeholder del input
 * @param {string} [cfg.ariaLabel] - etiqueta del dialogo
 * @param {object[]} [cfg.vocab] - glosario de la unidad. Si viene, aparece el POP
 *   "Palabras" con el lexico ya presentado (termino + traduccion + audio).
 * @param {string} [cfg.theme] - "grammar" para el look con banner de degradado
 *   (ver ui/session-theme.js). Sin esto, el look de siempre (DEFAULT).
 * @param {HTMLElement} [cfg.sidebar] - si viene, la sesion se abre a PANTALLA
 *   COMPLETA con este panel a la derecha (chat a la izquierda) en vez del
 *   modal centrado de siempre. Pensado para features/grammar-sidebar.js.
 * @param {boolean} [cfg.fullscreen] - PANTALLA COMPLETA sin panel lateral (a
 *   diferencia de cfg.sidebar, que TAMBIEN la activa): un lienzo amplio con
 *   burbujas y letra mas grandes, para clases que no necesitan guia a la
 *   derecha pero si mas espacio que el modal chico (pedido de Joshua: "un
 *   lienzo mas grande y bonito" para los ejercicios de Writing).
 * @param {(term:string, translation?:string) => void} [cfg.onVocabTaught] -
 *   se llama cada vez que la IA ensena una palabra NUEVA (protocolo "VOCAB:",
 *   ver worker/bymax-worker.js). Pensado para que features/grammar-sidebar.js
 *   agregue esa palabra a "Tu guia de clase" en vivo (ver skill-class.js).
 * @param {(text:string) => void} [cfg.onKeyPoint] - se llama con cada idea o
 *   consejo importante que la IA marque (protocolo "PUNTO_CLAVE:"). Pensado
 *   para features/speaking-sidebar.js ("Puntos clave de hoy").
 * @param {(text:string, apply:() => void) => void} [cfg.onPractice] - se llama
 *   cuando la IA sugiere un ejercicio concreto (protocolo "PRACTICA:"). `apply`
 *   llena el input del chat con ese texto y le da foco -- para un boton tipo
 *   "Practicar esto ahora" en el panel lateral.
 * @param {"cheerful"} [cfg.voiceStyle] - tono de entrega de la voz (solo OpenAI,
 *   ver worker/bymax-worker.js::OPENAI_STYLES). Sin esto, la voz suena neutra
 *   como siempre; pedido real para Mathias ("suena lineal, sin vida").
 */
export function openBymaxSession(cfg) {
  const { mode = "conversation", topic = "general", level = "B1" } = cfg || {};
  // PANTALLA COMPLETA: con panel lateral (cfg.sidebar, ej. Gramatica, ver
  // features/skill-class.js) O sin el (cfg.fullscreen, ej. Writing) -- ambas
  // formas usan el mismo "traje" amplio (ver `card`/`overlay` mas abajo) y las
  // burbujas mas grandes (ver bubble(), parametro `big`). Se calcula ARRIBA
  // de todo porque push()/turn() (mas abajo) ya necesitan saberlo para pintar
  // las burbujas del tamano correcto desde el primer mensaje.
  const hasSidebar = !!cfg?.sidebar;
  const fullscreen = hasSidebar || cfg?.fullscreen === true;
  // CANVAS ENRIQUECIDO (pedido de Joshua: "Completar espacios debe ser
  // distinto, estructura mejor, visualmente"): solo en pantalla completa SIN
  // sidebar (hoy, Writing) -- Gramatica ya tiene su propio panel lateral y no
  // se toca. Pinta la CONSIGNA actual de Megan en una tarjeta fija arriba (no
  // una burbuja mas perdida en el chat) y cambia el input de una linea a un
  // textarea de verdad (una carta o un ensayo no entra en una linea).
  const richCanvas = fullscreen && !hasSidebar;
  // Tema visual (ver ui/session-theme.js). Sin cfg.theme -> look de siempre,
  // identico en Conversacion/Entrevistas/las demas competencias. Solo cambia
  // cuando quien abre la sesion (ej. features/skill-class.js para Gramatica)
  // lo pide explicitamente.
  const theme = sessionTheme(cfg?.theme);
  // Listening (videollamada): Bymax HABLA pero NO se muestra su texto (ni tips),
  // para entrenar el oido. El alumno responde por voz o escribiendo.
  const hideBotText = cfg?.hideBotText === true;
  // onFinish: callback para MARCAR la clase como completada (progreso). El boton
  // "Terminar y guardar" arranca DESHABILITADO y solo se habilita cuando el alumno
  // completa la practica (finishGoal respuestas reales). NO se auto-completa: un
  // solo audio no debe cerrar la clase.
  const onFinish = typeof cfg?.onFinish === "function" ? cfg.onFinish : null;
  const finishGoal = Math.max(1, cfg?.finishGoal || 4);
  let finished = false;
  function finish() { if (finished) return; finished = true; try { onFinish && onFinish(); } catch (e) { console.error(e); } }
  // Marcadores internos: son ordenes para la IA, no respuestas del alumno.
  const MARKERS = ["[BEGIN]", "[MORE_PRACTICE]"];
  function userTurnCount() {
    return history.filter((h) => h.role === "user" && !MARKERS.includes(h.text)).length;
  }
  // Turnos que ya habia al empezar la ronda ACTUAL. Cada ronda extra vuelve a
  // exigir `finishGoal` respuestas, en vez de nacer ya completada.
  let roundBase = 0;
  function roundTurns() { return Math.max(0, userTurnCount() - roundBase); }
  function refreshFinish() {
    if (!finishBtn) return;
    const left = finishGoal - roundTurns();
    const ready = left <= 0;
    finishBtn.disabled = !ready;
    finishBtn.textContent = ready
      ? "Terminar y guardar \u2713"
      : "Completa la practica (faltan " + left + ")";
  }

  // --- RONDAS EXTRA: al terminar, el alumno decide si sigue y con que nivel ---
  // askMore=true (lo activa quien abre la sesion, ej. la clase de competencia).
  const askMore = cfg?.askMore === true;
  // La dificultad es POR COMPETENCIA: el alumno puede ir en 7 de Reading y en 3
  // de Listening. Se recuerda por (usuario, idioma, competencia) y se reusa la
  // proxima vez que entre a ESA competencia.
  const skillKey = (askMore && cfg?.skill)
    ? makeSkillKey(cfg.userId, cfg?.targetLang || "en", cfg.skill)
    : "";
  // 0 = sin escalon elegido -> NO se inyecta nada al prompt. Las sesiones que no
  // usan dificultad (conversacion, cuento, entrevista) se quedan igual que antes.
  let practiceLevel = 0;
  if (askMore) {
    const base = cfg?.level10 ? clampLevel(cfg.level10) : DEFAULT_LEVEL;
    // Si ya practico esta competencia antes, retoma SU nivel; si no, el sugerido.
    practiceLevel = skillKey ? getSkillLevel(skillKey, base) : base;
  } else if (cfg?.level10) {
    practiceLevel = clampLevel(cfg.level10);
  }
  let rounds = 0;

  /**
   * Cierre de la clase: guarda el progreso y, si la sesion lo pidio, ofrece
   * otra ronda con dificultad a elegir. Si el alumno acepta, NO se cierra el
   * modal: se le pide a la profe una tanda nueva con esa intensidad.
   */
  async function endClass() {
    if (finishBtn) finishBtn.disabled = true;
    finish();                    // marca la leccion completada (una sola vez)
    stopAudio();
    if (!askMore) { close(); return; }

    rounds++;
    const { again, level } = await sessionEnd({
      title: rounds === 1 ? "\u00a1Clase completada!" : "\u00a1Ronda " + rounds + " completada!",
      subtitle: (cfg?.endSubtitle || topic) + " \u00b7 " + roundTurns() + " respuestas",
      level: practiceLevel || DEFAULT_LEVEL,
      skill: cfg?.skill,
    });
    // Recuerda el nivel de ESTA competencia aunque el alumno se vaya: la
    // proxima vez que entre, arranca donde lo dejo.
    practiceLevel = skillKey ? setSkillLevel(skillKey, level) : clampLevel(level);
    if (!again) { close(); return; }

    roundBase = userTurnCount();  // la ronda nueva arranca su propio contador
    refreshFinish();
    push("\u2014 Nueva ronda \u00b7 dificultad " + practiceLevel + " de 10 (" +
      levelLabel(practiceLevel) + ") \u2014", "sys");
    send("[MORE_PRACTICE]", false);
  }
  const name = cfg?.teacher || robotName();
  const ttsVoice = teacherVoice(cfg?.role || "course"); // voz distinta por profe
  // Tono de entrega opcional (solo OpenAI, ver worker/bymax-worker.js::OPENAI_STYLES).
  // Pedido real: Mathias sonaba "lineal, sin vida" -- quien abre la sesion decide
  // si este profe habla con mas energia (ver features/speaking-assistant.js).
  const voiceStyle = cfg?.voiceStyle || undefined;
  const targetLang = cfg?.targetLang || "en";      // idioma META de la sesion
  const micLang = micCode(targetLang);             // STT en el idioma META
  const langLabel = languageName(targetLang).toLowerCase();
  const title = cfg?.title || (name + " \u00b7 " + topic);
  const subtitle = cfg?.subtitle || ("Practica en " + langLabel + " \u00b7 nivel " + level);
  const placeholder = cfg?.placeholder ||
    (bymaxAiEnabled ? "Escribe tu respuesta (o pide ayuda)..." : name + " no esta disponible aun");
  let vvCleanup = null; // limpieza del VisualViewport (teclado movil) -- se arma mas abajo, ya con `overlay`

  const close = () => {
    generateNotebook(); liveMic?.close(); stopAudio(); teacher?.dispose();
    split?.destroy(); // limpia los listeners de resize/orientacion del panel ajustable (si los hubo)
    vvCleanup?.();     // limpia los listeners del VisualViewport (teclado), si los hubo
    overlay.remove();
  };
  // Corta cualquier voz en curso (nube + navegador) al cerrar.
  function stopAudio() {
    cancelCloud();
    teacher ? teacher.setTalking(false) : setBymaxTalking(false);
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  }
  robotChirp();

  // El profe (robot Bymax o humano 3D) "habla" un rato proporcional al texto.
  let teacher = null; // se asigna al construir la tarjeta (mountTeacher)
  let talkTimer = null;
  function talkFor(text) {
    clearTimeout(talkTimer);
    teacher ? teacher.setTalking(true) : setBymaxTalking(true);
    const ms = Math.min(12000, Math.max(1600, (text ? text.length : 0) * 55));
    talkTimer = setTimeout(() => (teacher ? teacher.setTalking(false) : setBymaxTalking(false)), ms);
  }

  // MEMORIA: turnos previos { role:"user"|"model", text }. Cap 10 (5 intercambios).
  const history = [];
  // TRANSCRIPCION COMPLETA (para el cuaderno de errores): guarda TODOS los turnos
  // reales, no solo la ventana corta de `history`.
  const allTurns = [];
  const MAX_TURNS = 10;
  let busy = false;

  // --- CUADERNO DE ERRORES: al cerrar, la profe evalua la charla y guarda los
  // errores + vocabulario que le falto al alumno, por unidad (acumulativo).
  let notebookDone = false;
  // CHARLA LIBRE sin unidad fija (ej. Mathias, features/speaking-assistant.js):
  // misma evaluacion de cierre que las clases, pero en vez de ir al cuaderno de
  // la unidad, alimenta el Speaking Score real (antes solo lo subian la
  // Llamada y la Entrevista) y la "memoria entre charlas" del panel lateral
  // (ver core/speaking-log.js) -- pedido real: que "Habla con Mathias" cuente
  // de verdad para el progreso del alumno, no solo sea charla suelta.
  const isFreeChat = cfg?.mode === "assistant" && !cfg?.unitId;
  async function generateNotebook() {
    if (notebookDone) return;
    if (!cfg?.userId || !bymaxAiEnabled) return;
    if (!cfg?.unitId && !isFreeChat) return; // ni unidad ni charla libre: nada que anotar
    const userTurns = allTurns.filter((t) => t.role === "user" && t.text !== "[BEGIN]");
    if (userTurns.length < 2) return; // muy corta: no vale la pena molestar al Worker
    notebookDone = true;
    try {
      const res = await fetch(BYMAX_WORKER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode, topic, level, targetLang,
          teacher: name, // la IA debe firmar como Megan/Mathias/Susan, no como el motor
          immersive: false, // queremos la evaluacion en espanol, sin protocolo TIP
          question: buildNotebookPrompt(targetLang),
          history: allTurns.slice(-24),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (data && data.answer) {
        const parsed = parseFeedback(data.answer);
        if (cfg.unitId) {
          addToNotebook(cfg.userId, {
            unitId: cfg.unitId, title: cfg.unitTitle || topic, level, lang: targetLang,
            skill: cfg.skill || "", // competencia de esta sesion -> pestana del cuaderno
          }, parsed);
          // Writing Score: mismo puntaje que ya se calculo arriba para el cuaderno
          // (parseFeedback ya trae PUNTAJE) -- se reusa, no se pide nada nuevo a la
          // IA. Solo aplica a sesiones de Writing (ver features/writing.js::launch,
          // que es quien pasa skill:"writing"); grammar/vocab no tocan este marcador.
          if (cfg.skill === "writing" && typeof parsed.score === "number") {
            recordWritingScore(cfg.userId, parsed.score);
          }
        }
        if (isFreeChat) {
          if (typeof parsed.score === "number") recordSpeakingScore(cfg.userId, parsed.score);
          const weakAreas = (parsed.areas || []).filter((a) => (a.value ?? 100) < 70);
          recordSpeakingSession(cfg.userId, {
            advice: sectionBody(parsed.sections, "Consejo final"),
            vocabSuggested: parsed.vocabSuggested || [],
            weakAreas,
          });
        }
      }
    } catch (e) { console.warn("[Bymax] no se pudo generar el cuaderno:", e); }
  }

  const log = el("div", { class: "flex flex-col gap-2.5 px-1 py-2" });
  // Forma del lienzo (solo pantalla completa sin sidebar): campos, pistas, orden
  // de secciones y tamano de la caja. Ver features/writing-canvas.js.
  const canvas = richCanvas ? buildWritingCanvas(cfg.layout) : null;

  // richCanvas: TEXTAREA de verdad (una carta o un ensayo no entra en una
  // linea), Enter manda y Shift+Enter hace salto de linea (ver keydown mas
  // abajo). Sesiones chicas siguen con el <input> de una linea de siempre.
  const input = el(richCanvas ? "textarea" : "input", {
    ...(richCanvas ? { rows: "3" } : { type: "text" }),
    maxlength: "800", autocomplete: "off",
    placeholder,
    disabled: bymaxAiEnabled ? undefined : "true",
    class: "flex-1 rounded-xl bg-slate-800 border border-slate-700 text-slate-100 " +
      (canvas ? "resize-y " + canvas.inputClass : "") + " " +
      (fullscreen ? "px-5 py-3.5 text-base" : "px-4 py-3") +
      " focus:outline focus:outline-2 focus:outline-emerald-500 disabled:opacity-50",
  });

  const sendBtn = el("button", {
    type: "button",
    disabled: bymaxAiEnabled ? undefined : "true",
    class: "shrink-0 grid place-items-center w-12 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 " +
      "text-white text-lg hover:brightness-110 focus:outline focus:outline-2 focus:outline-emerald-400 disabled:opacity-50",
    "aria-label": "Enviar",
  }, "\u27A4");

  function push(text, who) {
    log.append(bubble(text, who, theme, fullscreen));
    log.scrollTop = log.scrollHeight;
  }

  // TARJETA DE CONSIGNA (solo richCanvas): la ULTIMA instruccion real de Megan
  // (la parte "say", ver splitSayTip mas abajo -- sin TIPs ni VOCAB, eso sigue
  // en el chat) fija arriba del todo, bien grande, para que el alumno sepa SIN
  // buscar que es lo que tiene que escribir AHORA. El historial completo sigue
  // abajo, sin recortar nada -- esto es un RESALTADO, no un reemplazo.
  const taskSlot = richCanvas ? el("div", {
    class: "rounded-2xl border-2 p-4 sm:p-5 mb-3 shrink-0 " + canvas.taskClass,
    "aria-live": "polite", "aria-label": "Tu consigna actual",
  }) : null;
  function updateTaskCard(text) {
    if (!taskSlot) return;
    taskSlot.replaceChildren(
      el("div", { class: "flex items-center justify-between gap-2 mb-2" },
        el("p", { class: "text-xs font-black uppercase tracking-widest text-emerald-300" }, "Tu consigna"),
        el("button", {
          type: "button", title: "Escuchar", "aria-label": "Escuchar la consigna",
          class: "shrink-0 w-9 h-9 grid place-items-center rounded-full text-emerald-300 hover:bg-emerald-500/20 " +
            "focus:outline focus:outline-2 focus:outline-emerald-400",
          onclick: () => speakSmart(text, { targetLang, ttsVoice, style: voiceStyle }), html: ICONS.sound,
        })),
      el("p", { class: "text-slate-100 text-base sm:text-lg leading-relaxed whitespace-pre-line" }, text));
  }

  /**
   * Separa la respuesta en lo que se DICE (voz, una sola voz fluida), lo que
   * se MUESTRA como ayuda/correccion (lineas "TIP:") y el VOCABULARIO nuevo
   * que Megan ensena sobre la marcha (lineas "VOCAB: palabra = traduccion",
   * ver el protocolo en worker/bymax-worker.js). Asi el audio nunca mezcla
   * idiomas -> fluidez estilo Lerna, y el vocabulario nunca se pierde en el
   * chat (ver cfg.onVocabTaught, llamado desde pushBot).
   */
  function splitSayTip(text) {
    const say = [];
    const tips = [];
    const vocabs = [];
    const keyPoints = [];
    const practices = [];
    for (const line of String(text).split(/\n/)) {
      const mTip = line.match(/^\s*(?:TIP|AYUDA|CORRECCION|CORRECCI\u00D3N)\s*:\s*(.*)$/i);
      const mVocab = line.match(/^\s*VOCAB\s*:\s*(.+?)\s*=\s*(.*)$/i);
      const mKeyPoint = line.match(/^\s*PUNTO_CLAVE\s*:\s*(.*)$/i);
      const mPractice = line.match(/^\s*PRACTICA\s*:\s*(.*)$/i);
      if (mVocab) { if (mVocab[1].trim()) vocabs.push({ term: mVocab[1].trim(), translation: mVocab[2].trim() }); }
      else if (mKeyPoint) { if (mKeyPoint[1].trim()) keyPoints.push(mKeyPoint[1].trim()); }
      else if (mPractice) { if (mPractice[1].trim()) practices.push(mPractice[1].trim()); }
      else if (mTip) { if (mTip[1].trim()) tips.push(mTip[1].trim()); }
      else if (line.trim()) say.push(line.trim());
    }
    return { say: say.join("\n"), tips, vocabs, keyPoints, practices };
  }

  /** Muestra la respuesta del bot con boton de audio (voz de una sola voz). */
  function pushBot(text) {
    const { say, tips, vocabs, keyPoints, practices } = splitSayTip(text);
    const speakText = say || text;
    updateTaskCard(speakText); // tarjeta fija arriba (ver nota en su definicion)

    // MODO LISTENING (videollamada): sin texto, solo indicador de audio + repetir.
    if (hideBotText) {
      const row = el("div", { class: "flex justify-start" },
        el("button", {
          type: "button",
          class: "inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 bg-slate-800/90 border " +
            "border-slate-700 text-emerald-200 text-sm hover:bg-slate-700 focus:outline focus:outline-2 focus:outline-emerald-400",
          "aria-label": "Escuchar de nuevo a " + name,
          onclick: () => speakSmart(speakText, { targetLang, ttsVoice, style: voiceStyle }),
        }, el("span", { class: "w-5 h-5 shrink-0", html: ICONS.sound }),
          name + " esta hablando... (toca para repetir)"));
      log.append(row);
      log.scrollTop = log.scrollHeight;
      speakSmart(speakText, { targetLang, ttsVoice, style: voiceStyle });
      bymaxEmote("happy");
      talkFor(speakText);
      return;
    }

    const row = el("div", { class: "flex items-start gap-2 justify-start" },
      bubble(say || text, "bot", theme, fullscreen),
      el("button", {
        type: "button",
        class: "shrink-0 mt-1 inline-flex items-center justify-center w-8 h-8 rounded-full text-emerald-300 hover:bg-emerald-500/20",
        "aria-label": "Escuchar respuesta", title: "Escuchar",
        onclick: () => speakSmart(speakText, { targetLang, ttsVoice, style: voiceStyle }), html: ICONS.sound,
      }));
    // En el lienzo la consigna ya vive arriba (taskSlot): no se repite en el chat.
    if (!canvas) log.append(row);
    // Correcciones/ayuda: TEXTO abajo (NO se hablan -> no rompen la fluidez).
    for (const tip of tips) {
      log.append(el("div", { class: "flex justify-start" },
        el("div", { class: "max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed flex items-start gap-2 " +
          theme.tipBox },
          el("span", { class: "shrink-0 font-black text-[10px] tracking-widest mt-0.5" }, "TIP"),
          el("span", {}, tip))));
    }
    // Vocabulario NUEVO (pedido real: "agrega al lado derecho el vocabulario
    // que vayamos a dar en la clase"). Se ve en el chat como un TIP (no se
    // habla) Y, si la sesion tiene panel lateral (Gramatica), se agrega ahi
    // tambien via cfg.onVocabTaught -- asi queda a mano aunque se suba el chat.
    for (const v of vocabs) {
      log.append(el("div", { class: "flex justify-start" },
        el("div", { class: "max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed flex items-start gap-2 " +
          "bg-emerald-500/10 border border-emerald-500/30 text-emerald-200" },
          el("span", { class: "shrink-0 font-black text-[10px] tracking-widest mt-0.5" }, "VOCAB"),
          el("span", {}, v.translation ? `${v.term} = ${v.translation}` : v.term))));
      try { cfg?.onVocabTaught?.(v.term, v.translation); } catch (e) { console.error(e); }
    }
    // Puntos clave e ideas de practica (pedido real: que la guia lateral no se
    // quede vacia en charlas sin tema fijo, ej. Habla con Mathias). Se ven en
    // el chat como un TIP mas (no se hablan) y, si hay panel lateral, se
    // agregan ahi via cfg.onKeyPoint/cfg.onPractice (ver features/speaking-sidebar.js).
    for (const kp of keyPoints) {
      log.append(el("div", { class: "flex justify-start" },
        el("div", { class: "max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed flex items-start gap-2 " +
          "bg-amber-500/10 border border-amber-500/30 text-amber-200" },
          el("span", { class: "shrink-0 font-black text-[10px] tracking-widest mt-0.5" }, "IDEA"),
          el("span", {}, kp))));
      try { cfg?.onKeyPoint?.(kp); } catch (e) { console.error(e); }
    }
    for (const pr of practices) {
      try { cfg?.onPractice?.(pr, () => { input.value = pr; input.focus(); }); } catch (e) { console.error(e); }
    }
    log.scrollTop = log.scrollHeight;
    // speakSmart: una sola voz fluida (multilingue Azure si esta activa, o mono).
    speakSmart(speakText, { targetLang, ttsVoice, style: voiceStyle });
    // La mascota reacciona: brinco corto de alegria + boca en movimiento.
    bymaxEmote("happy");
    talkFor(speakText);
  }

  /**
   * Envia un turno al Worker.
   * @param {string} q - texto del alumno ("[BEGIN]" para arrancar)
   * @param {boolean} show - si se pinta la burbuja del alumno
   */
  async function send(q, show) {
    if (!q || busy) return;
    if (show) push(q, "me");
    busy = true;
    sendBtn.disabled = true;
    const thinking = bubble(name + " is thinking...", "bot", theme, fullscreen);
    log.append(thinking);
    log.scrollTop = log.scrollHeight;
    bymaxEmote("think"); // la mascota se pone pensativa mientras carga

    // SOLO el fetch decide si hubo error de RED. Todo lo demas (pintar, hablar)
    // va aparte para NO disfrazar un bug de UI/voz como "sin internet".
    let data = null;
    let netError = null;
    // La dificultad elegida viaja DENTRO del topic: asi no hace falta redeploy
    // del Worker para que la profe ajuste la intensidad. OJO: el Worker corta
    // el topic a 700 chars, asi que le RESERVAMOS sitio a la dificultad y
    // recortamos el tema base -> la instruccion nunca se pierde en el tijeretazo.
    let topicNow = topic;
    if (practiceLevel) {
      const diff = difficultyPrompt(practiceLevel, cfg?.skill);
      topicNow = topic.slice(0, Math.max(0, TOPIC_MAX - diff.length - 1)) + "\n" + diff;
    }
    // [MORE_PRACTICE] no es texto del alumno: es la orden de abrir otra tanda.
    const question = q === "[MORE_PRACTICE]"
      ? "[MORE_PRACTICE] El alumno ya termino la clase y PIDIO SEGUIR PRACTICANDO " +
        "con dificultad " + practiceLevel + " de 10. No vuelvas a saludar ni repitas " +
        "la teoria: da directamente un ejercicio nuevo del mismo tema, con la " +
        "intensidad indicada, y pide UNA sola cosa concreta."
      : q;
    try {
      const res = await fetch(BYMAX_WORKER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode, topic: topicNow, level,
          targetLang: cfg?.targetLang || "en", // idioma META (en | pt...)
          teacher: name, // quien habla: Megan (clases), Mathias (speaking), Susan...
          immersive: !multilingualEnabled(), // inmersion salvo que Azure este activo
          question, history: history.slice(-MAX_TURNS),
        }),
      });
      data = await res.json().catch(() => ({}));
      if (!res.ok && data) data._status = res.status;
    } catch (err) {
      netError = err;
      console.error("[Bymax] fallo de red al contactar el Worker:", err);
    }
    thinking.remove();

    if (netError) {
      bymaxEmote("sad");
      push("\u26A0\uFE0F No pude conectar con " + name + ". Revisa tu conexion o " +
        "intenta en un momento. (Detalle en consola F12).", "bot");
    } else if (!data || !data.answer) {
      bymaxEmote("sad");
      const why = [data && data.error, data && data.detail, data && data._status]
        .filter(Boolean).join(" | ");
      push(why ? ("\u26A0\uFE0F " + why) : "Ups, no pude responder ahora. Intenta de nuevo.", "bot");
    } else {
      try { pushBot(data.answer); }
      catch (e) { console.error("[Bymax] error al pintar/hablar la respuesta:", e); push(data.answer, "bot"); }
      history.push({ role: "user", text: q }, { role: "model", text: data.answer });
      allTurns.push({ role: "user", text: q }, { role: "model", text: data.answer });
      if (history.length > MAX_TURNS) history.splice(0, history.length - MAX_TURNS);
      // Habilita "Terminar y guardar" solo cuando se completa la practica.
      refreshFinish();
    }
    busy = false;
    sendBtn.disabled = false;
    input.focus();
  }

  // Lo que se ENVIA: en un lienzo con campos (Para, Asunto...) se arma con ellos;
  // sin lienzo, es el texto de siempre.
  const outgoing = (typed) => (canvas ? canvas.compose(typed) : String(typed).trim());
  const ask = () => {
    const q = outgoing(input.value);
    if (!q) return;
    input.value = "";
    canvas?.setText("");
    send(q, true);
  };
  sendBtn.onclick = ask;
  if (canvas) input.addEventListener("input", () => canvas.setText(input.value));
  input.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    if (richCanvas && e.shiftKey) return; // Shift+Enter = salto de linea (textarea)
    e.preventDefault();
    ask();
  });

  // --- MICROFONO (speech-to-text): habla en ingles y se transcribe -----------
  const MIC_IDLE = "shrink-0 grid place-items-center w-12 rounded-xl bg-slate-800 border border-slate-700 " +
    "text-emerald-300 hover:bg-slate-700 focus:outline focus:outline-2 focus:outline-emerald-400 disabled:opacity-50";
  const MIC_LIVE = "shrink-0 grid place-items-center w-12 rounded-xl bg-red-500 text-white " +
    "animate-pulse focus:outline focus:outline-2 focus:outline-red-300";
  let listening = false;
  let liveMic = null;
  const micBtn = el("button", {
    type: "button",
    disabled: bymaxAiEnabled ? undefined : "true",
    class: MIC_IDLE, "aria-label": "Hablar (microfono)", title: "Hablar", html: ICONS.mic,
  });

  function setMic(on) {
    listening = on;
    micBtn.className = on ? MIC_LIVE : MIC_IDLE;
    micBtn.setAttribute("aria-label", on ? "Detener microfono" : "Hablar (microfono)");
    micBtn.innerHTML = on ? ICONS.micOff : ICONS.mic;
    input.placeholder = on ? ("Escuchando... habla en " + langLabel) : placeholder;
  }

  // Microfono EN VIVO (ui/live-mic.js): se abre al tocarlo y NO se corta en
  // la primera pausa natural -- junta lo que dices y cierra el turno con un
  // silencio real (~1.2s). Antes usaba una dictation de una sola toma que
  // Chrome cortaba de golpe ("se corta rapido", reportado por un alumno real).
  function startMic() {
    if (busy) return;
    stopAudio(); // que el microfono NO capture la voz de Bymax
    if (!liveMic) {
      liveMic = createLiveMic({
        lang: micLang,
        onOpen: () => setMic(true),
        onPartial: (t) => { input.value = t; },
        onTurn: (text) => {
          setMic(false);
          const q = outgoing(text);
          if (q) { input.value = ""; send(q, true); }
        },
        onBlocked: () => {
          setMic(false);
          push("No tengo permiso para el microfono. Tocalo en el candado de la barra de direcciones (Chrome) y permite el microfono.", "bot");
        },
      });
    }
    liveMic.open();
  }

  micBtn.onclick = () => {
    if (!bymaxAiEnabled) return;
    if (listening) { liveMic?.close(); setMic(false); }
    else startMic();
  };

  // Boton de ayuda rapida: pide una mano en espanol sin escribir.
  const helpBtn = el("button", {
    type: "button",
    disabled: bymaxAiEnabled ? undefined : "true",
    class: "text-xs px-3 py-1.5 rounded-full " + theme.pill +
      " focus:outline focus:outline-2 focus:outline-emerald-400 disabled:opacity-50",
    onclick: () => send("I'm stuck. Can you help me in Spanish and give me an example answer?", true),
  }, "Ayuda (en espanol)");

  // POP de vocabulario: las palabras que la unidad YA presento, con audio. En un
  // idioma nuevo el alumno se atora por LEXICO que nadie le dio, no por la regla
  // que esta practicando. Tenerlo a la vista evita romper el ritmo de la clase.
  // Solo aparece si la unidad trae glosario (en conversacion libre no hay).
  const vocabBtn = (cfg?.vocab || []).length ? el("button", {
    type: "button",
    class: "text-xs px-3 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/40 text-indigo-200 " +
      "hover:bg-indigo-500/20 focus:outline focus:outline-2 focus:outline-indigo-400 " +
      "inline-flex items-center gap-1",
    onclick: () => openVocabHelp(cfg.vocab, cfg.targetLang || "en", cfg.unitTitle),
    "aria-label": "Ver las palabras que puedes usar en esta clase",
  }, el("span", { class: "w-3.5 h-3.5", html: ICONS.book }), "Palabras") : null;

  // Boton para marcar la clase como completada. Arranca DESHABILITADO; se habilita
  // cuando el alumno completa la practica (finishGoal respuestas). Un audio suelto
  // NO la completa. El color "listo" sale del tema (theme.finishPillReady); el
  // estado deshabilitado (opacity-40) es igual en cualquier tema.
  const finishBtn = onFinish ? el("button", {
    type: "button",
    disabled: "true",
    class: "text-xs px-3 py-1.5 rounded-full " + theme.finishPillReady +
      " focus:outline focus:outline-2 focus:outline-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed",
    onclick: () => { if (finishBtn.disabled) return; endClass(); },
  }, "Completa la practica (faltan " + finishGoal + ")") : null;

  // Arranque: la IA saluda y hace la primera pregunta (no mostramos "[BEGIN]").
  if (bymaxAiEnabled) {
    send("[BEGIN]", false);
  } else {
    push(name + " todavia no esta disponible. Cuando el administrador conecte el Worker (ver carpeta /worker), podras practicar aqui.", "bot");
  }

  const teacherSlot = el("div", { class: "shrink-0" });
  teacher = mountTeacher(teacherSlot, {
    size: fullscreen ? "lg" : "md", role: cfg?.role || "course",
    // stageClass: tamano del CANVAS 3D (modo humano, el default) -- opts.size
    // de arriba solo aplica al fallback robot SVG; sin esto, el profe humano
    // se quedaba chico aunque el resto del lienzo creciera.
    stageClass: fullscreen ? "w-24 h-28" : undefined,
  });

  // Encabezado: banner con degradado (tema "grammar", ver ui/session-theme.js)
  // o la fila plana de siempre (DEFAULT) -- mismo contenido, distinto "traje".
  const closeBtn = el("button", {
    class: "grid place-items-center w-9 h-9 rounded-full text-lg shrink-0 " + theme.closeBtn,
    "aria-label": "Cerrar", onclick: close,
  }, "\u2715");
  const headerRow = el("div", {
    class: "flex items-center gap-3" + (theme.headerBanner ? " rounded-2xl p-3 " + theme.headerBanner : ""),
  },
    teacherSlot,
    el("div", { class: "flex-1 min-w-0" },
      el("p", { class: theme.headerTitle + (fullscreen ? " text-lg sm:text-xl" : "") }, title),
      el("p", { class: theme.headerSubtitle + (fullscreen ? " text-sm" : "") }, subtitle)),
    closeBtn);

  // Boton "Volver" (pedido de Joshua): en pantalla completa ya no hay un
  // backdrop oscuro insinuando "hay algo detras" como en el modal chico, asi
  // que se agrega el mismo patron "< Volver" que ya usan las pantallas de
  // verbos (ver features/bonus.js). Mismo destino que la X: cerrar la sesion
  // (vuelve a la unidad de donde salio). Solo en pantalla completa -- el
  // modal clasico ya tiene su X de siempre, no hace falta duplicar ahi.
  const backBtn = fullscreen ? el("button", {
    type: "button",
    class: "block text-sm text-indigo-300 hover:text-indigo-200 font-semibold mb-2 " +
      "focus:outline focus:outline-2 focus:outline-indigo-400 rounded",
    onclick: close,
  }, "\u2190 Volver") : null;

  // Piezas del cuerpo de la tarjeta (el orden final lo decide el lienzo).
  const logPane = el("div", { class: "mt-3 border-t border-slate-800 pt-2 flex-1 min-h-0 overflow-y-auto" }, log);
  const actionRow = el("div", { class: "mt-2 flex justify-between gap-2" },
    finishBtn || el("span"),
    el("div", { class: "flex gap-2" }, vocabBtn || el("span"), helpBtn));
  const composerRow = el("div", { class: "mt-2 flex gap-2" }, ...(speechSupported() ? [micBtn] : []), input, sendBtn);

  // TRES formatos de "lienzo" (pedido de Joshua: "lienzo mas grande y bonito,
  // espacioso"):
  //   1) hasSidebar -> pantalla completa CON panel lateral (Gramatica).
  //   2) fullscreen sin sidebar -> pantalla completa SIN panel, chat centrado
  //      y ancho (Writing y cualquier otra clase que pida cfg.fullscreen).
  //   3) ninguno -> modal chico de siempre (Conversacion/Entrevistas/etc).
  const card = el("div", {
    class: (hasSidebar
      ? "robot-pop flex-1 min-h-0 min-w-0 " + theme.card + " rounded-none lg:rounded-2xl lg:m-3 p-4 sm:p-6 flex flex-col"
      : fullscreen
        ? "robot-pop w-full " + (richCanvas ? "max-w-6xl" : "max-w-5xl") + " min-h-0 " + theme.card + " rounded-none sm:rounded-3xl p-4 sm:p-6 lg:p-8 flex flex-col " +
          "h-[100dvh] sm:h-auto sm:max-h-[88dvh]"
        : "robot-pop w-full " + theme.card + " rounded-2xl p-4 sm:p-6 flex flex-col max-h-[92dvh] min-h-0") +
      (theme.card.includes("shadow") ? "" : " shadow-2xl"), // DEFAULT no trae sombra propia -> la de siempre
    role: "dialog", "aria-label": cfg?.ariaLabel || ("Sesion con " + name), "aria-modal": "true",
  },
    backBtn,
    headerRow,
    ...(canvas
      ? canvas.arrange({ taskSlot, logPane, actionRow, composerRow })
      : [logPane, actionRow, composerRow]));

  // Modal clasico (centrado, con backdrop) o pantalla completa con panel
  // lateral de referencia -- ver nota de `hasSidebar` arriba.
  //
  // MARGENES AJUSTABLES en CUALQUIER dispositivo (pedido de Joshua: "el
  // celular debe poder ajustar margenes y el modo horizontal/vertical, no
  // solo la PC"). El quiebre lado-a-lado/apilado vive en CSS puro
  // (.grammar-split, ver styles/app.css) y depende de la ORIENTACION, no solo
  // del ancho: lado a lado en escritorio Y en cualquier celular en horizontal;
  // apilado en celular vertical. La logica de arrastre (generica, sin nada de
  // Bymax/chat) vive en ui/resizable-split.js -- aqui solo se conecta.
  let sidebarAside = null;
  let split = null;
  if (hasSidebar) {
    split = attachResizableSplit({
      getOverlay: () => overlay,
      width: { get: getGrammarSidebarWidth, set: setGrammarSidebarWidth, limits: GRAMMAR_SIDEBAR_LIMITS },
      height: { get: getGrammarSidebarHeight, set: setGrammarSidebarHeight, limits: GRAMMAR_SIDEBAR_H_LIMITS },
    });
    sidebarAside = el("aside", {
      class: "grammar-split-aside",
      "aria-label": "Guia de referencia de la clase",
    }, cfg.sidebar);
  }

  const overlay = hasSidebar
    ? el("div", { class: "fixed inset-x-0 top-0 h-[100dvh] z-50 bg-slate-950 grammar-split overflow-hidden" },
        card, split.hHandle, split.vHandle, sidebarAside)
    : fullscreen
      ? el("div", { class: "fixed inset-0 z-50 bg-slate-950 flex items-stretch sm:items-center justify-center sm:p-6 overflow-y-auto" }, card)
      : el("div", {
          class: "fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4",
          onclick: (e) => { if (e.target === overlay) close(); },
        }, card);
  if (hasSidebar) split.applyInitial(); // primer pintado, ya con los limites de ESTA pantalla

  // TECLADO MOVIL (pedido de Joshua: "el teclado tapa casi toda la pantalla,
  // que se ajusten los margenes solos"). Aplica a CUALQUIER pantalla completa
  // (con o sin sidebar) -- Writing tiene el MISMO problema del teclado que
  // Gramatica apenas se le dio su propio lienzo. Logica generica (sin nada de
  // Bymax/chat) en ui/resizable-split.js -- aqui solo se conecta.
  if (fullscreen) vvCleanup = trackVisualViewport(overlay, { kbOpenClass: "grammar-split-kb-open" });

  document.body.append(overlay);
  if (bymaxAiEnabled) input.focus();
}
