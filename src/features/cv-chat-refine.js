/**
 * features/cv-chat-refine.js — Chat de ajustes para el CV recien generado
 * (pedido de Joshua: "si veo que no se agrego mi nombre o mi correo, poder
 * decirselo a la IA, igual que hablo contigo").
 *
 * Se monta DEBAJO del resultado del CV Pro (features/cv-coach.js::showPro()).
 * El alumno escribe pedidos puntuales ("no veo mi nombre", "agrega mi
 * LinkedIn", "hazlo mas corto"...) y la IA devuelve el CV COMPLETO
 * actualizado -- no un parche de texto suelto, porque el CV se vuelve a
 * mostrar entero y a veces se convierte en PDF/Word (ver
 * features/ai-result-block.js), asi que tiene que quedar siempre completo y
 * coherente, listo para guardar (features/cv-save-guide.js).
 *
 * Cada turno es AUTOCONTENIDO: manda el CV ACTUAL completo + el pedido nuevo,
 * en vez de un historial largo de turnos. Mas simple y confiable -- evita que
 * la IA "olvide" un ajuste anterior si el hilo de correcciones crece.
 */
import { el } from "../ui/dom.js";
import { askBymax } from "../services/bymax-ai.js";
import { bymaxAiEnabled } from "../config/bymax.js";
import { getTeacherName } from "../ui/robot-prefs.js";

const MARKER = "CV_ACTUALIZADO:";

/** Prompt autocontenido: CV actual + el pedido puntual del alumno. */
function buildAdjustPrompt(cv, request) {
  return (
    "Actua como un coach experto de CV y reclutamiento para hispanohablantes que buscan empleo en ingles. " +
    "El contenido del CV va en INGLES. Sin markdown ni asteriscos.\n\n" +
    "Aqui esta el CV que ya armaste:\n" + cv + "\n\n" +
    "El alumno pide este ajuste puntual: \"" + request + "\"\n\n" +
    "Aplica SOLO ese ajuste (agrega, corrige o quita lo que pide), manten el resto del CV igual, " +
    "y responde EXACTAMENTE asi:\n" +
    "NOTA: <una frase en espanol confirmando que ajustaste>\n" +
    MARKER + "\n<el CV COMPLETO actualizado, mismo formato de siempre>"
  );
}

/**
 * Separa la nota corta (espanol) del CV completo actualizado.
 *
 * Si la IA no sigue el formato pedido (pasa, aunque sea raro), `cv` vuelve
 * `null` A PROPOSITO: es mas seguro mostrarle al alumno la respuesta cruda y
 * dejar su CV actual INTACTO que arriesgarse a reemplazarlo con texto
 * conversacional de la IA (eso podria terminar guardandose en su perfil via
 * features/cv-save-guide.js si despues toca "Guardar").
 */
function parseAdjustReply(text) {
  const raw = String(text || "");
  const idx = raw.indexOf(MARKER);
  if (idx === -1) return { note: raw.trim(), cv: null };
  const note = raw.slice(0, idx).replace(/^\s*NOTA:\s*/i, "").trim();
  const cv = raw.slice(idx + MARKER.length).trim();
  return { note, cv: cv || null };
}

/**
 * Arma el chat de ajustes.
 * @param {object} cfg
 * @param {string} cfg.initialCv - CV ya generado (texto limpio, sin markdown)
 * @param {string} [cfg.level]
 * @param {(cv: string) => void} cfg.onUpdated - se llama con el CV nuevo cada vez que la IA lo ajusta
 * @returns {HTMLElement}
 */
export function buildCvRefineChat({ initialCv, level = "B1", onUpdated }) {
  let currentCv = initialCv;
  const recruiter = () => getTeacherName("interview");

  const log = el("div", {
    class: "space-y-2", role: "log", "aria-live": "polite",
    "aria-label": "Chat de ajustes del CV",
  });
  const status = el("p", { class: "text-xs text-slate-500 min-h-[1rem] mt-2", role: "status" }, "");
  const input = el("input", { type: "text", maxlength: "300", autocomplete: "off",
    class: "flex-1 rounded-xl bg-slate-800 border border-slate-700 px-3 py-2.5 text-slate-100 " +
      "placeholder:text-slate-500 focus:outline focus:outline-2 focus:outline-indigo-500",
    placeholder: "Ej. \u00abNo veo mi nombre\u00bb, \u00abAgrega mi LinkedIn\u00bb, \u00abHazlo m\u00e1s corto\u00bb...",
  });
  const sendBtn = el("button", { type: "button",
    class: "px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-fuchsia-500 text-white font-semibold " +
      "hover:brightness-110 focus:outline focus:outline-2 focus:outline-indigo-400 disabled:opacity-50",
    onclick: send,
  }, "Enviar");

  function bubble(text, mine) {
    return el("div", { class: "flex " + (mine ? "justify-end" : "justify-start") },
      el("div", { class: "max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed " +
        (mine ? "bg-indigo-600 text-white rounded-br-sm" : "bg-slate-800 text-slate-100 rounded-bl-sm border border-slate-700") },
        text));
  }

  async function send() {
    const msg = input.value.trim();
    if (!msg) return;
    if (!bymaxAiEnabled) { status.textContent = "La IA no est\u00e1 activa ahora."; return; }
    input.value = "";
    input.disabled = true; sendBtn.disabled = true;
    log.append(bubble(msg, true));
    status.textContent = recruiter() + " est\u00e1 ajustando tu CV...";

    const { answer, error } = await askBymax({ mode: "chat", topic: "cv", level, question: buildAdjustPrompt(currentCv, msg), role: "interview" });
    input.disabled = false; sendBtn.disabled = false;
    if (error || !answer) {
      status.textContent = error || "No pude ajustarlo ahora. Intenta de nuevo.";
      log.append(bubble("No pude hacer ese ajuste ahora. \u00bfLo intentamos de nuevo?", false));
      return;
    }

    const { note, cv } = parseAdjustReply(answer);
    if (cv) {
      currentCv = cv;
      onUpdated(cv);
      log.append(bubble(note || "Listo, ya actualic\u00e9 tu CV arriba.", false));
    } else {
      // La IA no devolvio el formato esperado: el CV de arriba NO se toca
      // (mejor eso a reemplazarlo con texto conversacional). Se le muestra
      // al alumno lo que si llego, por si igual le sirve.
      log.append(bubble(note || "No logr\u00e9 aplicar ese ajuste al formato del CV. \u00bfPuedes intentar decirlo distinto?", false));
    }
    status.textContent = "";
    input.focus();
  }

  input.addEventListener("keydown", (e) => { if (e.key === "Enter") send(); });

  return el("div", { class: "mt-4 rounded-2xl bg-slate-900 border border-slate-800 p-4" },
    el("p", { class: "font-bold text-slate-100 text-sm" }, "\u00bfFalta algo? Dile a " + recruiter() + " qu\u00e9 ajustar"),
    el("p", { class: "text-xs text-slate-400 mt-0.5 mb-3" },
      "Ej. \u00abno veo mi nombre\u00bb, \u00abfalta mi correo\u00bb, \u00abagrega mis redes\u00bb, \u00abhazlo m\u00e1s corto\u00bb..."),
    log,
    el("div", { class: "flex gap-2 mt-2" }, input, sendBtn),
    status);
}
