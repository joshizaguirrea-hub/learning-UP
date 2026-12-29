/**
 * features/interview.js — ENTREVISTA DE TRABAJO con IA (el diferenciador estrella).
 *
 * Bymax hace de RECLUTADOR experimentado: el usuario detalla el puesto y la
 * empresa, y la IA conduce una entrevista SERIA en ingles para prepararlo.
 * Al terminar, entrega un FEEDBACK en espanol con puntaje (Speaking Score),
 * fortalezas, areas de mejora y frases modelo.
 *
 * Reutiliza el motor de voz (askBymax + createDictation + speakBilingual) y el
 * motor anti-spanglish, igual que la Llamada con Bymax. Soporta voz y texto.
 *
 * PLAN DE PREPARACION CON EL CV (pedido de Joshua): antes de empezar, el
 * alumno puede pedirle a Susan (misma profe de la entrevista) un plan armado
 * con su CV guardado en "Busca empleo" (student_profiles.cv_text) o uno
 * pegado al momento -- fortalezas a resaltar, preguntas probables, historias
 * STAR y temas a repasar (ver core/interview-plan.js::buildInterviewPlanPrompt
 * y renderSetup() mas abajo). Reusa el mismo bloque de resultado que CV Coach
 * (features/ai-result-block.js::buildResultBlock) para no duplicar UI.
 */
import { el } from "../ui/dom.js";
import { teacherName } from "../ui/robot.js";
import { teacherVoice } from "../ui/robot-prefs.js";
import { bymaxEmote } from "../ui/avatars.js";
import { speakBilingual } from "../ui/speech.js";
import { cancelCloud, cloudSpeak } from "../ui/cloud-tts.js";
import { mountTeacher } from "../ui/teacher-presenter.js";
import { speechSupported } from "../ui/mic.js";
import { createLiveMic } from "../ui/live-mic.js";
import { askBymax } from "../services/bymax-ai.js";
import { bymaxAiEnabled } from "../config/bymax.js";
import { getStudentProfile } from "../services/profiles.js";
import { buildInterviewPlanPrompt } from "../core/interview-plan.js";
import { buildResultBlock, stripMd } from "./ai-result-block.js";
import { ICONS } from "../ui/icons.js";
import { recordSpeakingScore } from "../core/speaking-score.js";
import { recordInterview, setNextAppointment, downloadIcs, lastImprovements } from "../core/interview-log.js";
import { buildFeedbackPrompt, parseFeedback, sectionBody } from "../core/feedback.js";
import { buildFeedbackDashboard } from "./feedback-dashboard.js";
import { openSpeakingAssistant } from "./speaking-assistant.js";
import { choicePill, paintPills } from "../ui/pills.js";

const MAX_TURNS = 12; // memoria: ultimos turnos que viajan al Worker

/**
 * Abre el simulador de entrevista.
 * @param {object} [opts]
 * @param {string} [opts.level] - nivel MCER (def B1)
 * @param {string} [opts.userId] - para guardar el Speaking Score
 */
export function openInterview(opts = {}) {
  const name = teacherName("interview");
  const level = opts.level || "B1";
  const userId = opts.userId || "anon";

  let ended = false;
  let mic = null; // micro en vivo: se crea al empezar la entrevista
  let teacher = null; // profe 3D ANIMADO del rol entrevista; se monta al iniciar

  const stopAudio = () => { cancelCloud(); teacher?.setTalking(false); if ("speechSynthesis" in window) window.speechSynthesis.cancel(); };
  const close = () => { ended = true; mic?.close(); stopAudio(); teacher?.dispose(); overlay.remove(); };

  const heading = el("p", { class: "font-bold text-sky-300" }, "Entrevista con " + name);
  // PANTALLA COMPLETA: la entrevista es inmersiva (avatar 3D grande). El header
  // con la X queda fijo arriba y el contenido scrollea/se acomoda debajo.
  const body = el("div", { class: "flex-1 min-h-0 overflow-y-auto flex flex-col px-4 sm:px-6 pb-4" });

  const card = el("div", {
    class: "w-full h-full flex flex-col bg-slate-950",
    role: "dialog", "aria-label": "Entrevista de trabajo con " + name, "aria-modal": "true",
  },
    el("div", { class: "flex items-center gap-3 px-4 sm:px-6 pt-4 pb-3 border-b border-slate-800 shrink-0" },
      el("div", { class: "w-11 h-11 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-700 grid place-items-center text-white", html: ICONS.briefcase || ICONS.teachers || ICONS.chat }),
      el("div", { class: "flex-1 min-w-0" },
        heading,
        el("p", { class: "text-xs text-slate-400" }, "Simulador de entrevista laboral \u00b7 nivel " + level)),
      el("button", { class: "grid place-items-center w-9 h-9 rounded-full bg-white/5 text-slate-300 hover:bg-white/10 text-lg", "aria-label": "Cerrar", onclick: close }, "\u2715")),
    body);

  const overlay = el("div", {
    class: "fixed inset-0 z-[60] bg-slate-950 flex flex-col",
  }, card);
  document.body.append(overlay);

  if (!bymaxAiEnabled) {
    body.replaceChildren(el("p", { class: "text-slate-300 text-sm py-6 text-center" },
      "La entrevista necesita la IA activa (Worker). Vuelve pronto."));
    return;
  }

  renderSetup();

  // ---- Paso 1: configurar la entrevista ------------------------------------
  function renderSetup() {
    const input = (id, ph, req) => el("input", {
      id, type: "text", maxlength: "80", autocomplete: "off",
      class: "w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-slate-100 " +
        "placeholder:text-slate-500 focus:outline focus:outline-2 focus:outline-sky-400",
      placeholder: ph, ...(req ? { required: "" } : {}),
    });
    const roleInput = input("iv-role", "Puesto (ej. Asistente administrativo)", true);
    const companyInput = input("iv-company", "Empresa (opcional, ej. Amazon)");

    const canVoice = speechSupported();
    let modeVoice = canVoice;
    const voiceBtn = choicePill("\uD83C\uDF99\ufe0f Hablar (voz)", modeVoice, () => { modeVoice = true; syncMode(); });
    const textBtn = choicePill("\u2328\ufe0f Escribir (texto)", !modeVoice, () => { modeVoice = false; syncMode(); });
    function syncMode() {
      voiceBtn.dataset.on = String(modeVoice);
      textBtn.dataset.on = String(!modeVoice);
      paintPills([voiceBtn, textBtn]);
    }

    const err = el("p", { class: "text-rose-400 text-sm mt-1 hidden" }, "Escribe al menos el puesto.");

    // Seniority: calibra la profundidad de las preguntas.
    const SENIORITIES = ["Junior", "Semi-senior", "Senior", "Gerencial"];
    let seniority = "Semi-senior";
    const senPills = SENIORITIES.map((s) => {
      const p = choicePill(s, s === seniority, () => { seniority = s; syncSen(); });
      return p;
    });
    function syncSen() {
      senPills.forEach((p, i) => { p.dataset.on = String(SENIORITIES[i] === seniority); });
      paintPills(senPills);
    }

    // Descripcion de la vacante (opcional): oro puro para preguntas especificas.
    const detailsInput = el("textarea", {
      id: "iv-details", rows: "3", maxlength: "600",
      class: "w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-slate-100 " +
        "placeholder:text-slate-500 focus:outline focus:outline-2 focus:outline-sky-400 resize-none",
      placeholder: "Opcional: pega la descripci\u00f3n de la vacante o responsabilidades clave. Cuanto m\u00e1s detalle, m\u00e1s realista la entrevista.",
    });

    // ---- Plan de preparacion con tu CV (pedido de Joshua) --------------------
    // Reusa el CV guardado en "Busca empleo" (student_profiles.cv_text) o uno
    // pegado al momento (efimero, no se guarda) + el puesto/empresa/seniority/
    // detalles de ARRIBA -- cero campos nuevos que repetir. Lo arma Susan
    // misma (el coach de entrevistas), ANTES de empezar el simulacro.
    const cvPasteInput = el("textarea", {
      id: "iv-cv-paste", rows: "5", maxlength: "8000",
      class: "w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-slate-100 " +
        "placeholder:text-slate-500 focus:outline focus:outline-2 focus:outline-emerald-400 resize-none hidden",
      placeholder: "No encontr\u00e9 un CV guardado: pega aqu\u00ed el tuyo (solo para este plan, no se guarda).",
    });
    const planStatus = el("p", { class: "mt-2 text-xs text-slate-500 min-h-[1rem]", role: "status" }, "");
    const planOut = el("div", { class: "mt-3" });
    const planBtn = el("button", {
      type: "button",
      class: "mt-3 w-full px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-semibold " +
        "hover:brightness-110 focus:outline focus:outline-2 focus:outline-emerald-300 disabled:opacity-50",
      onclick: generatePlan,
    }, "\uD83D\uDCDD Generar mi plan de entrevista con mi CV");

    async function generatePlan() {
      const role = roleInput.value.trim();
      if (!role) { err.classList.remove("hidden"); roleInput.focus(); return; }
      if (!bymaxAiEnabled) { planStatus.textContent = "La IA no est\u00e1 activa ahora."; return; }

      planBtn.disabled = true;
      planOut.replaceChildren();
      let cvText = cvPasteInput.value.trim();
      if (!cvText) {
        planStatus.textContent = "Buscando tu CV guardado...";
        const profile = await getStudentProfile(userId).catch(() => null);
        cvText = profile?.cv_text || "";
      }
      if (!cvText) {
        planBtn.disabled = false;
        cvPasteInput.classList.remove("hidden");
        planStatus.textContent = "No encontr\u00e9 un CV guardado (Busca empleo). Pega el tuyo arriba y vuelve a intentar.";
        cvPasteInput.focus();
        return;
      }

      planStatus.textContent = name + " est\u00e1 armando tu plan (puede tardar unos segundos)...";
      const question = buildInterviewPlanPrompt({
        role, company: companyInput.value.trim(), seniority, details: detailsInput.value.trim(), cvText,
      });
      const { answer, error } = await askBymax({ mode: "chat", topic: "cv", level, question, role: "interview" });
      planBtn.disabled = false;
      if (error || !answer) { planStatus.textContent = error || "No pude generar el plan ahora. Intenta de nuevo."; return; }
      planStatus.textContent = "Listo. Rev\u00edsalo y luego empieza tu entrevista.";
      planOut.replaceChildren(buildResultBlock(stripMd(answer)));
    }

    const planSection = el("div", { class: "mt-4 rounded-2xl bg-emerald-500/5 border border-emerald-500/25 p-4" },
      el("p", { class: "font-bold text-emerald-200 text-sm" }, "\uD83C\uDFAF Prep\u00e1rate con tu CV"),
      el("p", { class: "text-xs text-slate-400 mt-0.5" },
        "Usa tu CV guardado en Busca empleo (o pega uno) para ver fortalezas a resaltar, preguntas " +
        "probables, historias STAR y temas a repasar antes de empezar."),
      cvPasteInput, planBtn, planStatus, planOut);

    // Modo preguntas trampa: activa las clasicas dificiles de descarte.
    let curveballs = false;
    const curveToggle = el("button", {
      type: "button",
      "aria-pressed": "false",
      onclick: () => { curveballs = !curveballs; syncCurve(); },
    }, "");
    function syncCurve() {
      curveToggle.setAttribute("aria-pressed", String(curveballs));
      curveToggle.className = "w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-left transition " +
        (curveballs ? "bg-amber-500/15 border-amber-400/50" : "bg-white/5 border-white/15 hover:bg-white/10");
      curveToggle.replaceChildren(
        el("span", { class: "text-2xl", "aria-hidden": "true" }, curveballs ? "\uD83D\uDD25" : "\uD83E\uDDCA"),
        el("span", { class: "flex-1" },
          el("span", { class: "block font-semibold text-slate-100" }, "Preguntas trampa"),
          el("span", { class: "block text-xs text-slate-400" }, "Debilidades, expectativa salarial, \u201c\u00bfpor qu\u00e9 t\u00fa?\u201d y m\u00e1s")),
        el("span", { class: "text-xs font-bold " + (curveballs ? "text-amber-300" : "text-slate-500") }, curveballs ? "ON" : "OFF"));
    }

    const startBtn = el("button", {
      type: "button",
      class: "mt-5 w-full px-5 py-3 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 text-white font-semibold hover:brightness-110 focus:outline focus:outline-2 focus:outline-sky-300",
      onclick: () => {
        const role = roleInput.value.trim();
        if (!role) { err.classList.remove("hidden"); roleInput.focus(); return; }
        startInterview({
          role, company: companyInput.value.trim(), seniority,
          details: detailsInput.value.trim(), curveballs, useVoice: modeVoice && canVoice,
        });
      },
    }, "Comenzar entrevista \u2192");

    roleInput.addEventListener("keydown", (e) => { if (e.key === "Enter") companyInput.focus(); });

    body.replaceChildren(el("div", { class: "w-full pt-4" },
      el("p", { class: "text-sm text-slate-400" },
        "Cu\u00e9ntame a qu\u00e9 puesto aspiras. " + name + " har\u00e1 de reclutador senior y te entrevistar\u00e1 en ingl\u00e9s, en serio y a la medida del puesto y la empresa."),
      el("label", { class: "block mt-4 text-xs uppercase tracking-wide text-slate-500 mb-1" }, "Puesto"),
      roleInput,
      el("label", { class: "block mt-3 text-xs uppercase tracking-wide text-slate-500 mb-1" }, "Empresa"),
      companyInput,
      err,
      el("p", { class: "mt-3 text-xs uppercase tracking-wide text-slate-500 mb-1" }, "Nivel del puesto"),
      el("div", { class: "flex flex-wrap gap-2" }, ...senPills),
      el("label", { class: "block mt-3 text-xs uppercase tracking-wide text-slate-500 mb-1" }, "Detalles de la vacante"),
      detailsInput,
      planSection,
      el("div", { class: "mt-3" }, curveToggle),
      el("p", { class: "mt-4 text-xs uppercase tracking-wide text-slate-500 mb-1" }, "\u00bfC\u00f3mo quieres responder?"),
      el("div", { class: "flex gap-2" }, voiceBtn, textBtn),
      canVoice ? null : el("p", { class: "mt-1 text-xs text-amber-300" }, "Tu navegador no permite micr\u00f3fono; usar\u00e1s texto. (Chrome en PC/Android para voz.)"),
      startBtn));
    setTimeout(() => roleInput.focus(), 50);
    syncMode();
    syncSen();
    syncCurve();
  }

  // ---- Paso 2: la entrevista ------------------------------------------------
  function startInterview(cfg) {
    const { role, company, seniority, details, curveballs, useVoice } = cfg;
    const history = [];
    // El coach retoma tus debilidades de la entrevista anterior (rol de entrenador).
    const prevFocus = lastImprovements(userId);
    const topic = "Puesto: " + role +
      (company ? " | Empresa: " + company : "") +
      (seniority ? " | Seniority: " + seniority : "") +
      (details ? " | Detalles de la vacante: " + details : "") +
      (curveballs ? " | PREGUNTAS TRAMPA: si" : "") +
      (prevFocus ? " | NOTA DEL COACH (entrevista anterior, areas a mejorar): " + prevFocus +
        ". Al inicio mencionalo en una frase y durante la entrevista verifica si mejoro en eso." : "") +
      " | Objetivo: simulacro de entrevista de trabajo REAL y exigente, especifica del puesto y la empresa, para preparar al candidato.";

    let paused = false;
    let waiting = false; // esperando respuesta de la IA
    let greeted = false; // saludo con la mano solo la 1a vez

    const transcript = el("div", {
      class: "mt-1 space-y-3 overflow-y-auto pr-1", style: "max-height: 38vh",
      role: "log", "aria-live": "polite", "aria-label": "Transcripci\u00f3n de la entrevista",
    });
    const status = el("p", { class: "mt-3 text-sm text-slate-300 min-h-[1.25rem] text-center", role: "status" }, "");
    const heard = el("p", { class: "mt-0.5 text-xs text-slate-500 italic min-h-[1rem] text-center" }, "");

    function bubble(text, who) {
      const mine = who === "me";
      return el("div", { class: "flex " + (mine ? "justify-end" : "justify-start") },
        el("div", {
          class: "max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed " +
            (mine ? "bg-indigo-600 text-white rounded-br-sm" : "bg-slate-800 text-slate-100 rounded-bl-sm border border-slate-700"),
        }, text));
    }
    function addMsg(text, who) {
      transcript.append(bubble(text, who));
      transcript.scrollTop = transcript.scrollHeight;
    }

    // Hace "hablar" al profe: voz de nube (lip-sync REAL por amplitud via el
    // analyser compartido) + boca animada. onDone se llama al terminar el audio.
    function say(text, onDone) {
      if (!greeted) { greeted = true; teacher?.greet(); } // saluda con la mano al inicio
      teacher?.setTalking(true);
      const finish = () => { teacher?.setTalking(false); if (!ended) onDone && onDone(); };
      cloudSpeak(text, "en", { gender: "F", ttsVoice: teacherVoice("interview") })
        .then(finish)
        .catch(() => speakBilingual(text, finish)); // sin nube: cae a voz del navegador
    }

    async function turn(q, showMine) {
      if (ended) return;
      if (showMine) addMsg(showMine, "me");
      waiting = true;
      status.textContent = name + " est\u00e1 pensando...";
      bymaxEmote("think");
      const { answer, error } = await askBymax({ mode: "interview", topic, level, question: q, history: history.slice(-MAX_TURNS), role: "interview" });
      waiting = false;
      if (ended) return;
      if (error || !answer) { status.textContent = "\u26a0\ufe0f " + (error || "No pude responder."); return; }
      history.push({ role: "user", text: q }, { role: "model", text: answer });
      if (history.length > MAX_TURNS) history.splice(0, history.length - MAX_TURNS);
      addMsg(answer, "them");
      status.textContent = name + " habla...";
      bymaxEmote("happy");
      // El profe SIEMPRE habla (el avatar se anima), tanto en modo voz como texto.
      say(answer, () => {
        if (ended || paused) return;
        if (useVoice) { status.textContent = ""; listen(); }
        else status.textContent = "Tu turno: escribe tu respuesta.";
      });
    }

    // --- Entrada por VOZ: micro EN VIVO (ui/live-mic.js) ---
    // Se abre solo cuando te toca hablar, junta tu turno y responde al verte
    // callar. Sin botones entre turnos.
    mic = createLiveMic({
      lang: "en-US",
      onOpen: () => { if (!waiting) status.textContent = "Te escucho... habla cuando quieras"; },
      onPartial: (t) => { heard.textContent = t; },
      onTurn: (q) => { heard.textContent = ""; if (!ended && !paused) turn(q, q); },
      onBlocked: () => { status.textContent = "Da permiso al micr\u00f3fono y toca Hablar."; },
    });
    function listen() {
      if (ended || paused || waiting) return;
      stopAudio();
      mic.open();
    }

    // --- Controles ---
    const controls = el("div", { class: "mt-4 flex items-center justify-center gap-2 flex-wrap" });

    const finishBtn = el("button", {
      type: "button",
      class: "px-4 py-2.5 rounded-xl bg-amber-500 text-slate-900 font-semibold hover:brightness-110 focus:outline focus:outline-2 focus:outline-amber-300",
      onclick: requestFeedback,
    }, "Terminar y ver feedback");

    const exitBtn = el("button", {
      type: "button",
      class: "px-4 py-2.5 rounded-xl bg-red-500/90 text-white font-semibold hover:bg-red-500 focus:outline focus:outline-2 focus:outline-red-300",
      onclick: close,
    }, "Salir");

    if (useVoice) {
      const talkBtn = el("button", {
        type: "button",
        class: "px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 text-white font-semibold hover:brightness-110 focus:outline focus:outline-2 focus:outline-sky-300",
        onclick: () => { if (history.length) listen(); },
      }, "\uD83C\uDF99\ufe0f Hablar");
      const pauseBtn = el("button", {
        type: "button",
        class: "px-4 py-2.5 rounded-xl border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10 focus:outline focus:outline-2 focus:outline-white",
        onclick: () => {
          paused = !paused;
          pauseBtn.textContent = paused ? "Reanudar" : "Pausar";
          if (paused) { mic?.close(); stopAudio(); status.textContent = "En pausa"; }
          else listen();
        },
      }, "Pausar");
      controls.append(talkBtn, pauseBtn, finishBtn, exitBtn);
    } else {
      const answerInput = el("input", {
        type: "text", maxlength: "400", autocomplete: "off",
        class: "flex-1 min-w-0 bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-slate-100 " +
          "placeholder:text-slate-500 focus:outline focus:outline-2 focus:outline-sky-400",
        placeholder: "Escribe tu respuesta en ingl\u00e9s...",
      });
      const sendBtn = el("button", {
        type: "button",
        class: "px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 text-white font-semibold hover:brightness-110 focus:outline focus:outline-2 focus:outline-sky-300",
        onclick: send,
      }, "Enviar");
      function send() {
        const q = answerInput.value.trim();
        if (!q || waiting) return;
        answerInput.value = "";
        turn(q, q);
      }
      answerInput.addEventListener("keydown", (e) => { if (e.key === "Enter") send(); });
      controls.append(
        el("div", { class: "w-full flex gap-2" }, answerInput, sendBtn),
        el("div", { class: "flex gap-2 mt-1" }, finishBtn, exitBtn));
    }

    async function requestFeedback() {
      if (history.length < 2) { status.textContent = "Responde al menos una pregunta antes de terminar."; return; }
      mic?.close(); stopAudio(); paused = true;
      renderFeedbackLoading();
      const { answer, error } = await askBymax({ mode: "interview", topic, level, question: buildFeedbackPrompt("interview"), history: history.slice(-MAX_TURNS), role: "interview" });
      if (ended) return;
      if (error || !answer) { status.textContent = "\u26a0\ufe0f No pude generar el feedback: " + (error || ""); return; }
      renderFeedback(answer, cfg, () => startInterview(cfg));
    }

    // Escenario del avatar 3D ANIMADO del profe. En modo robot cae a la mascota.
    const teacherStage = el("div", { class: "w-full flex justify-center pt-3" });
    teacher = mountTeacher(teacherStage, { role: "interview", size: "lg", stageClass: "w-full max-w-sm h-[42vh] mx-auto" });

    body.replaceChildren(el("div", { class: "w-full flex-1 min-h-0 flex flex-col" },
      teacherStage,
      status,
      heard,
      el("details", { class: "mt-1" },
        el("summary", { class: "text-xs text-slate-400 cursor-pointer select-none" }, "Ver transcripci\u00f3n"),
        transcript),
      controls));

    // Arranca: el profe saluda y hace la primera pregunta.
    turn("[BEGIN]");
  }

  function renderFeedbackLoading() {
    body.replaceChildren(el("div", { class: "text-center py-10" },
      el("div", { class: "w-10 h-10 mx-auto border-4 border-slate-700 border-t-sky-400 rounded-full", style: "animation: spin 1s linear infinite" }),
      el("p", { class: "mt-4 text-slate-300" }, name + " est\u00e1 evaluando tu entrevista...")));
  }

  // ---- Paso 3: feedback + Speaking Score + entrenador -----------------------
  function renderFeedback(raw, cfg, onRetry) {
    const parsed = parseFeedback(raw);
    const { score, sections } = parsed;
    const saved = recordSpeakingScore(userId, score);
    const improvements = sectionBody(sections, "A mejorar");
    const tip = sectionBody(sections, "Consejo final");
    const { prev } = recordInterview(userId, {
      role: cfg.role, company: cfg.company, seniority: cfg.seniority,
      score, areas: parsed.areas, improvements, tip,
      errors: parsed.errors, vocabSuggested: parsed.vocabSuggested,
    });

    body.replaceChildren(el("div", { class: "w-full pt-4" }, buildFeedbackDashboard({
      parsed,
      title: "Feedback de tu entrevista",
      stats: { best: saved.best, avg: saved.avg, sessions: saved.sessions },
      prev: (prev && typeof prev.score === "number") ? prev : null,
      extra: el("div", { class: "space-y-4" }, coachHandoffBox(), appointmentBox(cfg, improvements)),
      onRetry,
      onClose: close,
    })));

    /** Caja "Mathias ya sabe en que fallaste": lo lleva directo al coach de
     * Speaking, que retoma estos MISMOS errores (ver speaking-assistant.js,
     * que lee core/interview-log.js::lastCoachMaterial). Un solo click: no
     * hace falta explicarle a Mathias nada de nuevo. */
    function coachHandoffBox() {
      return el("div", { class: "rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-4" },
        el("p", { class: "font-bold text-emerald-200" }, "\uD83C\uDFAF Refuerza esto con Mathias"),
        el("p", { class: "text-xs text-slate-400 mt-0.5" },
          "Mathias ya tiene tus errores y areas flojas de esta entrevista. Te espera para trabajarlas con material, estructura y practica."),
        el("button", { type: "button",
          class: "mt-3 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-semibold hover:brightness-110 focus:outline focus:outline-2 focus:outline-emerald-300",
          onclick: () => { close(); openSpeakingAssistant({ level, userId }); },
        }, "Practicar con Mathias \u2192"));
    }
  }

  /** Caja "Agenda tu proxima cita de entrenamiento" (coach personal). */
  function appointmentBox(cfg, improvements) {
    const box = el("div", { class: "mt-5 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 p-4" });
    const confirm = el("p", { class: "mt-2 text-sm text-emerald-300 hidden" }, "");

    const schedule = (days, label) => {
      const d = new Date();
      d.setDate(d.getDate() + days);
      d.setHours(18, 0, 0, 0); // 6pm por defecto
      const iso = d.toISOString();
      setNextAppointment(userId, iso);
      downloadIcs({
        startIso: iso,
        title: "Entrenamiento de entrevista con " + teacherName("interview") + (cfg.role ? " (" + cfg.role + ")" : ""),
        description: "Tu cita de practica de entrevista en Learning UP. A trabajar en: " +
          (improvements || "tus areas de mejora") + ". Abre la app -> Coach de Habla -> Entrevista.",
      });
      confirm.textContent = "\u2705 Cita agendada para " + fmtDate(iso) + ". Descargamos tu recordatorio (.ics).";
      confirm.classList.remove("hidden");
    };

    const pill = (days, label) => el("button", {
      type: "button",
      class: "px-3 py-2 rounded-xl border border-indigo-400/40 bg-white/5 text-indigo-100 text-sm font-semibold hover:bg-indigo-500/20 focus:outline focus:outline-2 focus:outline-indigo-300",
      onclick: () => schedule(days, label),
    }, label);

    box.append(
      el("p", { class: "font-bold text-indigo-200" }, "\uD83D\uDCC5 Agenda tu pr\u00f3xima cita"),
      el("p", { class: "text-xs text-slate-400 mt-0.5" }, "Como un coach: te recordamos volver a practicar y medimos tu progreso."),
      el("div", { class: "mt-3 flex flex-wrap gap-2" }, pill(1, "Ma\u00f1ana"), pill(3, "En 3 d\u00edas"), pill(7, "En 1 semana")),
      confirm);
    return box;
  }
}

// --------------------------------------------------------------------------
// Helpers
/** Formatea una fecha ISO a algo legible en espanol. */
function fmtDate(iso) {
  try {
    return new Date(iso).toLocaleDateString("es-MX", {
      weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit",
    });
  } catch {
    return iso;
  }
}


