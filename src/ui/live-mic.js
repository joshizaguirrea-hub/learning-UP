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
 *
 * BUG REAL (reportado): a veces el navegador vuelve a disparar `onresult` con
 * el MISMO texto (sin palabras nuevas) por ruido de fondo o una reconfirmacion
 * interna de Chrome. Antes eso reiniciaba el cronometro de silencio cada vez,
 * y el turno nunca se cerraba ("se queda ahi, no detecta cuando termine").
 * Ahora el cronometro SOLO se reinicia cuando el texto realmente cambio, y
 * hay un tope maximo (maxTurnMs) que cierra el turno igual aunque el
 * navegador se porte raro -- nunca te deja escuchando para siempre.
 */
import { createDictation } from "./mic.js";

const SILENCE_MS = 1200;  // pausa (ms) sin texto NUEVO que da por terminado tu turno
const MAX_TURN_MS = 20000; // tope duro: nunca escucha mas de esto de corrido

/**
 * @param {object} cb
 * @param {string} [cb.lang="en-US"] idioma a reconocer
 * @param {number} [cb.silenceMs] pausa para cerrar el turno
 * @param {number} [cb.maxTurnMs] tope duro de un turno (red de seguridad)
 * @param {function} [cb.onOpen] el micro ya esta escuchando
 * @param {function} [cb.onPartial] (texto) lo que llevas dicho en este turno
 * @param {function} [cb.onTurn] (texto) turno terminado: aqui responde la IA
 * @param {function} [cb.onBlocked] no hay permiso de microfono
 * @returns {{open: function, close: function, isOpen: function}}
 */
export function createLiveMic({ lang = "en-US", silenceMs = SILENCE_MS, maxTurnMs = MAX_TURN_MS, onOpen, onPartial, onTurn, onBlocked } = {}) {
  let wanted = false; // el flujo quiere el micro abierto
  let timer = null;
  let maxTimer = null;
  let final = "";       // lo ya confirmado por Chrome en esta sesion
  let interim = "";     // lo que Chrome aun esta corrigiendo
  let lastArmed = "";   // ultimo texto que REALMENTE reinicio el cronometro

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
      // Solo reinicia el cronometro si HAY texto NUEVO de verdad -- si Chrome
      // repite el mismo texto (ruido, reconfirmacion), no se pisa el avance
      // hacia el cierre del turno.
      if (text !== lastArmed) { lastArmed = text; armSilence(); }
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
    // SIEMPRE cierra el micro aqui (tambien si el tope maximo se cumplio sin
    // que dijeras nada): nunca se queda "escuchando" para siempre. Pero solo
    // dispara el turno (gasta un llamado a la IA) si de verdad hay texto.
    stopMic();
    if (text) onTurn?.(text);
  }

  function stopMic() {
    wanted = false;
    clearTimeout(timer);
    clearTimeout(maxTimer);
    lastArmed = "";
    final = "";
    interim = "";
    dictation?.abort();
  }

  return {
    open() {
      if (!dictation || wanted) return;
      wanted = true;
      dictation.start();
      // Red de seguridad: si por lo que sea el silencio nunca se detecta
      // (navegador raro, ruido constante), el turno se cierra igual a los
      // maxTurnMs en vez de escuchar para siempre.
      maxTimer = setTimeout(endTurn, maxTurnMs);
    },
    close() {
      if (dictation) stopMic();
    },
    isOpen() {
      return wanted;
    },
  };
}
