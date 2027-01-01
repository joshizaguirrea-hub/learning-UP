/**
 * features/reading-lab.js — "Reading Lab": leer + ENTENDER + feedback.
 *
 * El POP de Reading del hub abre esto. A diferencia de reading-aloud.js (que
 * califica PRONUNCIACION), aqui se entrena la COMPRENSION lectora:
 *   1) LEER + ESCUCHAR el texto/cuento de la unidad (voz real, glosario tocable).
 *   2) Responder preguntas de comprension EN CAPAS con FEEDBACK inmediato:
 *      reusa las preguntas ya autoradas (content.check) + "palabra en contexto"
 *      autogenerada (core/reading-lab.js) -> DRY, deterministico, offline.
 *   3) Puntaje -> marca la leccion completada + cierre con dificultad
 *      (practiceEnd: felicita, pregunta si sigue y deja elegir nivel 1..10 de
 *      READING) + ofrece leer en voz alta.
 *
 * Reutiliza: speech (voz), practice-end (cierre + dificultad), mascota,
 * completeLesson, y openReadingAloud como capa opcional de pronunciacion.
 * Presentacion pura: la logica esta en core.
 */
import { el } from "../ui/dom.js";
import { speak, speakSequence, speakMono, speakButton } from "../ui/speech.js";
import { unitTts } from "../data/languages.js";
import { cancelCloud } from "../ui/cloud-tts.js";
import { ICONS } from "../ui/icons.js";
import { playCorrect, playWrong } from "../ui/sound.js";
import { teacherFace } from "../ui/bymax-mascot.js";
import { robotName } from "../ui/robot.js";
import { completeLesson } from "../services/course.js";
import { addToNotebook } from "../ui/notebook-store.js";
import { lessonForSkill } from "./skill-class.js";
import { openReadingAloud } from "./reading-aloud.js";
import { openWordPopover } from "./reading-vocab-popover.js";
import { splitTexts, buildQuestions, scorePct } from "../core/reading-lab.js";
import { zipJaReading } from "../core/ja-script.js";
import { practiceEnd } from "../ui/practice-end.js";
import { makeResumeKey, saveProgress, loadProgress, clearProgress, resumeCard } from "../ui/resume.js";

const PASS = 60; // % de comprension para aprobar

const OK_CLS = "border-emerald-400 bg-emerald-500/25 text-emerald-100";
const BAD_CLS = "border-rose-400 bg-rose-500/25 text-rose-100";

const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((z) => z[1]);

/** Divide un pasaje en frases para leerlo con pausas naturales. */
function toSentences(text) {
  return String(text)
    .split(/\n+/)
    .flatMap((line) => line.split(/(?<=[.!?])\s+/))
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Abre el Reading Lab de una unidad.
 * @param {object} unit - { title, level, vocab, lessons }
 * @param {object} [opts] - { userId, progressId, onComplete }
 */
export function openReadingLab(unit, opts = {}) {
  const { userId, onComplete } = opts;
  const tts = unitTts(unit); // idioma META (en usa el motor bilingue; pt usa mono)
  const lesson = lessonForSkill(unit, "reading");
  const progressId = opts.progressId || lesson?.id;
  const passages = splitTexts(lesson?.content?.reading);
  const name = robotName();
  const rkey = makeResumeKey(userId, unit.id, "readinglab");

  // Cierre con dificultad: lee el nivel guardado de READING (no uno global).
  const ending = practiceEnd({ skill: "reading", unit, userId });

  // Las preguntas se RECONSTRUYEN en cada ronda porque el nivel manda cuantos
  // distractores mostrar: en facil se descartan opciones, en dificil van todas.
  // Cada opcion es {text, correct} (ver core/reading-lab.js).
  let questions = [];
  function buildRound() {
    const { maxOptions } = ending.shape;
    questions = buildQuestions(lesson, unit).map((q) => {
      const right = q.options.filter((o) => o.correct);
      const wrong = shuffle(q.options.filter((o) => !o.correct))
        .slice(0, Math.max(1, maxOptions - right.length));
      // Nunca se recorta la(s) correcta(s): solo se quitan distractores.
      return { ...q, options: shuffle([...right, ...wrong]) };
    });
  }
  buildRound();

  const stopAudio = () => { cancelCloud(); if ("speechSynthesis" in window) window.speechSynthesis.cancel(); };
  const close = () => { stopAudio(); overlay.remove(); };

  const stage = el("div", { class: "mt-3 flex-1 min-h-0 overflow-y-auto pr-1" });
  const progress = el("div", { class: "w-full bg-black/25 rounded-full h-2 mt-3" },
    el("div", { class: "bg-gradient-to-r from-indigo-400 to-fuchsia-500 h-2 rounded-full transition-all", style: "width:0%" }));

  let qIdx = 0;
  let correct = 0;

  // -------- FASE 1: leer + escuchar --------
  function readPassages() {
    if (tts === "en") {
      const items = passages.flatMap((p) => toSentences(p.body).map((s) => ({ text: s, lang: "en-US", opts: { rate: 0.95 } })));
      if (items.length) speakSequence(items);
    } else {
      // Idioma no bilingue (pt...): el motor bilingue es solo es/en, asi que
      // leemos el pasaje en voz MONO del idioma META.
      const full = passages.map((p) => p.body).join(". ");
      if (full.trim()) speakMono(full, tts, { rate: 0.95 });
    }
  }

  /**
   * Parrafo donde CADA PALABRA es tocable: toca una palabra -> ventanita con
   * traduccion instantanea + "Guardar a mi repaso" (ver features/
   * reading-vocab-popover.js). Pedido de Joshua (diferenciador "lectura
   * interactiva"): antes solo las 12 palabras del glosario eran tocables;
   * ahora CUALQUIER palabra del texto lo es. Japones queda fuera a proposito
   * (jaPassageBlock ya tiene su propio renderizado romaji/kana, ver ADR-008 --
   * tocar silabas sueltas no tiene el mismo sentido que tocar palabras).
   * Separa en tokens de "letra" vs "todo lo demas" (espacios, puntuacion):
   * solo los primeros se vuelven <span> tocables, el resto queda como texto
   * plano para no alterar el espaciado ni la puntuacion visible.
   */
  function tappableParagraph(text, lang, userIdForSave) {
    const tokens = text.split(/([A-Za-z\u00C0-\u024f']+)/);
    return el("p", { class: "text-slate-100 leading-relaxed mt-1" },
      ...tokens.map((tok) => {
        if (!/[A-Za-z\u00C0-\u024f]/.test(tok)) return tok;
        return el("span", {
          class: "cursor-pointer rounded hover:bg-indigo-500/25 hover:text-indigo-200 " +
            "focus:outline focus:outline-2 focus:outline-indigo-400 transition-colors",
          tabindex: "0",
          role: "button",
          "aria-label": "Traducir \"" + tok + "\"",
          onclick: () => openWordPopover({ word: tok, lang, example: text, userId: userIdForSave, unit }),
          onkeydown: (e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              openWordPopover({ word: tok, lang, example: text, userId: userIdForSave, unit });
            }
          },
        }, tok);
      }));
  }

  function renderRead() {
    saveProgress(rkey, { phase: "read", qIdx: 0, correct: 0 });
    progress.firstChild.style.width = "0%";
    const glossary = (unit.vocab || []).slice(0, 12);
    const isJa = unit.language === "ja";
    stage.replaceChildren(
      el("p", { class: "text-xs uppercase tracking-wide text-slate-500" }, "Paso 1 \u00b7 Lee y escucha"),
      el("div", { class: "mt-2 flex flex-wrap gap-2" },
        el("button", {
          type: "button",
          class: "inline-flex items-center gap-2 bg-gradient-to-r from-indigo-500 to-fuchsia-500 text-white font-semibold px-4 py-2.5 rounded-xl hover:brightness-110 focus:outline focus:outline-2 focus:outline-indigo-400",
          onclick: readPassages,
        }, el("span", { class: "w-5 h-5", html: ICONS.sound }), "Escuchar texto"),
        el("button", {
          type: "button",
          class: "inline-flex items-center gap-2 border border-white/15 bg-white/5 text-slate-200 px-3 py-2.5 rounded-xl hover:bg-white/10 focus:outline focus:outline-2 focus:outline-indigo-400",
          onclick: stopAudio,
        }, "Detener")),
      ...passages.map((p) => el("div", { class: "mt-4 rounded-2xl bg-white/5 border border-white/10 p-4" },
        p.title ? el("p", { class: "font-bold text-indigo-300 mb-1" }, p.title) : null,
        isJa
          ? jaPassageBlock(p.body, lesson?.content?.readingEs)
          : el("div", {}, ...p.body.split(/\n+/).map((para) => tappableParagraph(para, unit.language || "en", userId))))),
      glossary.length ? el("div", { class: "mt-4" },
        el("p", { class: "text-xs text-slate-500 mb-1" }, "Glosario (toca para o\u00edr):"),
        el("div", { class: "flex flex-wrap gap-2" }, ...glossary.map((v) => glossaryChip(v)))) : null,
      el("button", {
        type: "button",
        class: "mt-5 w-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-semibold px-5 py-3 rounded-xl hover:brightness-110 focus:outline focus:outline-2 focus:outline-emerald-300",
        onclick: () => { stopAudio(); renderQuestion(); },
      }, questions.length ? "Entend\u00ed, ir a las preguntas \u2192" : "Terminar"));

    setTimeout(readPassages, 350); // arranca la lectura sola
  }

  /**
   * Pasaje JAPONES: romaji GRANDE (se lee de inmediato), kana chiquito de
   * referencia (igual que Gramatica/Vocabulario, ver ui/bilingual-term.js) y
   * la TRADUCCION al espanol siempre visible -- pedido real de un alumno:
   * "no hago nada leyendo japones sin saber que es". Sin traduccion en los
   * datos (`content.readingEs` ausente), se sigue mostrando kana+romaji para
   * no perder informacion, pero sin bloquear nada.
   */
  function jaPassageBlock(body, translations) {
    const lines = zipJaReading(body, translations || []);
    return el("div", { class: "space-y-2" },
      ...lines.map((l) => l.blank
        ? el("div", { class: "h-2" })
        : el("div", { class: "rounded-xl bg-slate-900/40 border border-white/10 p-3 flex items-start gap-2" },
            speakButton(l.jp, { lang: "ja" }),
            el("div", { class: "min-w-0 flex-1" },
              el("p", { class: "font-bold text-slate-100 leading-snug" }, l.romaji || l.jp),
              l.romaji ? el("p", { class: "text-xs text-slate-500 mt-0.5" }, l.jp) : null,
              l.es ? el("p", { class: "text-sm text-emerald-300 mt-1" }, l.es) : null))));
  }

  /** Chip del glosario: termino + TRADUCCION VISIBLE (antes solo iba en el
   * `title` -- un tooltip que en celular nunca se ve, asi que la palabra
   * quedaba sin significado para el alumno). Toca para oirla. */
  function glossaryChip(v) {
    return el("button", {
      type: "button",
      class: "text-left rounded-xl px-3 py-2 bg-white/5 border border-white/10 hover:bg-white/10 transition",
      onclick: () => speakMono(v.term, tts, { rate: 0.9 }),
    },
      el("p", { class: "text-xs font-semibold text-slate-200" }, v.term),
      v.translation ? el("p", { class: "text-[11px] text-slate-400 mt-0.5" }, v.translation) : null);
  }

  // -------- FASE 2: preguntas con feedback --------
  function renderQuestion() {
    if (qIdx >= questions.length) return renderDone();
    saveProgress(rkey, { phase: "q", qIdx, correct }); // autosave: retomas aunque salgas
    progress.firstChild.style.width = Math.round((qIdx / questions.length) * 100) + "%";
    const q = questions[qIdx];
    let selected = null;
    let done = false;
    const feedback = el("div");

    const btns = q.options.map((opt) => {
      const b = el("button", {
        type: "button",
        class: "block w-full text-left px-4 py-3 rounded-xl border border-white/10 bg-white/5 text-slate-200 mt-2 hover:bg-white/10 transition focus:outline focus:outline-2 focus:outline-indigo-400",
        onclick: () => {
          if (done) return;
          selected = opt;
          btns.forEach((x) => x.classList.remove("border-indigo-400", "bg-indigo-500/25"));
          b.classList.add("border-indigo-400", "bg-indigo-500/25");
        },
      }, opt.text);
      b._opt = opt;
      return b;
    });

    const checkBtn = el("button", {
      type: "button",
      class: "ml-auto px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-500 focus:outline focus:outline-2 focus:outline-white/70",
      onclick: () => {
        if (done || !selected) return;
        done = true;
        const ok = !!selected.correct;
        if (ok) { correct++; playCorrect(); }
        else {
          playWrong();
          // Al cuaderno, pestana Reading. El `why` usa la explicacion REAL de
          // la pregunta: un "error de comprension lectora" generico no le
          // ensena nada al alumno cuando lo relea.
          addToNotebook(userId, {
            unitId: unit.id, title: unit.title, level: unit.level, lang: tts, skill: "reading",
          }, {
            errors: [{
              wrong: selected.text,
              right: q.options.find((o) => o.correct)?.text || "",
              why: q.explain || "Error de comprension lectora",
            }],
            score: null,
          });
        }
        btns.forEach((b) => {
          if (b._opt.correct) b.className += " " + OK_CLS;
          else if (b._opt === selected) b.className += " " + BAD_CLS;
          b.disabled = true;
        });
        feedback.replaceChildren(el("p", {
          class: "mt-3 text-sm font-medium " + (ok ? "text-emerald-300" : "text-rose-300"),
        }, (ok ? "\u2714 \u00a1Correcto! " : "\u2717 Casi. ") + (q.explain || "")));
        checkBtn.replaceWith(nextBtn());
      },
    }, "Comprobar");

    function nextBtn() {
      return el("button", {
        type: "button",
        class: "ml-auto px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-500 focus:outline focus:outline-2 focus:outline-white/70",
        onclick: () => { qIdx++; renderQuestion(); },
      }, qIdx === questions.length - 1 ? "Ver resultado" : "Siguiente \u2192");
    }

    stage.replaceChildren(
      el("p", { class: "text-xs uppercase tracking-wide text-slate-500" },
        "Pregunta " + (qIdx + 1) + " de " + questions.length + (q.kind === "vocab" ? " \u00b7 palabra en contexto" : " \u00b7 comprensi\u00f3n")),
      el("p", { class: "font-semibold text-slate-100 text-lg mt-1" }, q.q),
      el("div", { class: "mt-2" }, ...btns),
      feedback,
      el("div", { class: "mt-4 flex" }, checkBtn));
  }

  // -------- FASE 3: resultado --------
  async function renderDone() {
    clearProgress(rkey);
    progress.firstChild.style.width = "100%";
    const pct = scorePct(correct, questions.length);
    if (userId && progressId) completeLesson(userId, progressId, pct).catch(() => {});
    if (typeof onComplete === "function") onComplete(pct);

    // Mientras el alumno ve el cierre, que no le siga hablando el pasaje.
    stopAudio();

    const again = await ending.show({
      title: pct >= PASS ? "\u00a1Bien le\u00eddo!" : "Sigue practicando",
      subtitle: "Entendiste " + correct + " de " + questions.length + " (" + pct + "%).",
      pct,
      party: pct >= PASS,
    });

    if (again) {
      // Nueva ronda CON el nivel recien elegido: buildRound relee ending.shape.
      qIdx = 0; correct = 0;
      buildRound();
      renderRead();
      return;
    }

    // No quiere otra ronda: se queda la pantalla de siempre, con la puerta a
    // leer en voz alta (es otra competencia, no una repeticion de esta).
    stage.replaceChildren(el("div", { class: "text-center py-6" },
      el("div", { class: "w-24 mx-auto" }, teacherFace("lg")),
      el("h3", { class: "text-xl font-bold text-slate-100 mt-2" }, pct >= PASS ? "\u00a1Bien le\u00eddo!" : "Sigue practicando"),
      el("p", { class: "mt-2 text-slate-300" }, "Entendiste " + correct + " de " + questions.length + " (" + pct + "%)."),
      el("div", { class: "mt-5 flex flex-col sm:flex-row gap-2 justify-center" },
        el("button", {
          class: "bg-gradient-to-r from-indigo-500 to-fuchsia-500 text-white font-semibold px-5 py-3 rounded-xl hover:brightness-110",
          onclick: () => { qIdx = 0; correct = 0; buildRound(); renderRead(); },
        }, "Leer otra vez"),
        el("button", {
          class: "border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 font-semibold px-5 py-3 rounded-xl hover:bg-emerald-500/20",
          onclick: () => { close(); openReadingAloud(unit, { userId, progressId }); },
        }, "Ahora l\u00e9elo en voz alta \u2192"))));
  }

  const card = el("div", {
    class: "robot-pop w-full bg-slate-900 border border-slate-700 rounded-2xl p-4 sm:p-6 shadow-2xl flex flex-col max-h-[92dvh] min-h-0",
    role: "dialog", "aria-label": "Reading Lab con " + name, "aria-modal": "true",
  },
    el("div", { class: "flex items-center gap-3" },
      el("div", { class: "w-12 shrink-0" }, teacherFace("sm")),
      el("div", { class: "flex-1" },
        el("p", { class: "font-bold text-indigo-300" }, "Reading Lab \u00b7 " + (unit.title || "")),
        el("p", { class: "text-xs text-slate-400" }, "Lee, entiende y responde \u00b7 nivel " + (unit.level || ""))),
      el("button", { class: "grid place-items-center w-9 h-9 rounded-full bg-white/5 text-slate-300 hover:bg-white/10 text-lg", "aria-label": "Cerrar", onclick: close }, "\u2715")),
    progress, stage);

  const overlay = el("div", {
    class: "fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4",
    onclick: (e) => { if (e.target === overlay) close(); },
  }, card);

  document.body.append(overlay);

  if (!passages.length) {
    stage.replaceChildren(el("p", { class: "text-slate-400 py-6 text-center" }, "Esta unidad aun no tiene un texto de lectura."));
  } else {
    const saved = loadProgress(rkey);
    if (saved && saved.phase === "q" && saved.qIdx > 0 && saved.qIdx < questions.length) {
      stage.replaceChildren(resumeCard({
        step: saved.qIdx + 1, total: questions.length, accent: "indigo",
        onResume: () => { qIdx = saved.qIdx; correct = saved.correct || 0; renderQuestion(); },
        onRestart: () => { clearProgress(rkey); renderRead(); },
      }));
    } else {
      renderRead();
    }
  }
}
