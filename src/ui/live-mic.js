/**
 * ui/live-mic.js — Micro EN VIVO para conversar sin tocar nada.
 *
 * Como una llamada real: el micro se abre cuando te toca hablar, junta lo que
 * dices y da tu turno por terminado cuando hay una pausa clara (silenceMs sin
 * voz). No depende de cuando Chrome decida cortar. Mientras la IA habla, el
 * micro esta cerrado (asi no se escucha a si misma).
 *
 * Quien lo usa solo llama open() cuando la IA termino de hablar y responde a
 * onTurn(). Base: createDictation (mic.js) en modo continuo.
 */
import { createDictation } from "./mic.js";

const SILENCE_MS = 1200; // pausa (ms) que da por terminado tu turno

/**
 * @param {object} cb
 * @param {string} [cb.lang="en-US"] idioma a reconocer
 * @param {number} [cb.silenceMs] pausa para cerrar el turno
 * @param {function} [cb.onOpen] el micro ya esta escuchando
 * @param {function} [cb.onPartial] (texto) lo que llevas dicho en este turno
 * @param {function} [cb.onTurn] (texto) turno terminado: aqui responde la IA
 * @param {function} [cb.onBlocked] no hay permiso de microfono
 * @returns {{open: function, close: function, isOpen: function}}
 */
export function createLiveMic({ lang = "en-US", silenceMs = SILENCE_MS, onOpen, onPartial, onTurn, onBlocked } = {}) {
  let wanted = false; // el flujo quiere el micro abierto
  let timer = null;
  let final = "";    // lo ya confirmado por Chrome en esta sesion
  let interim = "";  // lo que Chrome aun esta corrigiendo

  const dictation = createDictation({
    lang,
    continuous: true, // Chrome no corta al primer silencio: lo decidimos nosotros
    onStart: () => onOpen?.(),
    onResult: (snapshot) => {
      final = snapshot.final;
      interim = snapshot.interim;
      const text = currentText();
      if (!text) return;
      onPartial?.(text);
      armSilence();
    },
    onError: (code) => {
      if (code === "not-allowed" || code === "service-not-allowed") {
        stopMic();
        onBlocked?.();
      }
    },
  });

  function currentText() {
    return [final, interim].filter(Boolean).join(" ").trim();
  }

  function armSilence() {
    clearTimeout(timer);
    timer = setTimeout(endTurn, silenceMs);
  }

  function endTurn() {
    const text = currentText();
    if (!text) return; // solo silencio: sigue escuchando
    stopMic();
    onTurn?.(text);
  }

  function stopMic() {
    wanted = false;
    clearTimeout(timer);
    final = "";
    interim = "";
    dictation?.abort();
  }

  return {
    open() {
      if (!dictation || wanted) return;
      wanted = true;
      dictation.start();
    },
    close() {
      if (dictation) stopMic();
    },
    isOpen() {
      return wanted;
    },
  };
}
