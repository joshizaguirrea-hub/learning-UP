/**
 * features/speaking-assistant.js — "Habla con el profe": asistente de
 * conversacion SIN tema fijo (#/hablar, tarjeta protagonista).
 *
 * A diferencia de features/conversation.js (tema ya elegido) o voice-call.js
 * (llamada manos libres con selector propio), aqui el profe ES QUIEN PREGUNTA
 * que quiere hacer el alumno: charlar libre, pedir ideas, o reforzar algo
 * puntual (gramatica, vocabulario...). Nada de pantalla de seleccion previa:
 * el lienzo arranca en blanco y el contenido surge de la conversacion (ver
 * worker/bymax-worker.js::ASSISTANT_PROMPT). Envoltorio delgado sobre el motor
 * compartido (features/bymax-session.js) -> DRY, mismo look que una clase.
 */
import { openBymaxSession } from "./bymax-session.js";
import { teacherName } from "../ui/robot.js";
import { languageName } from "../data/languages.js";

/** Franja horaria del alumno, en texto para que la IA salude como corresponde. */
function timeGreetingContext() {
  const h = new Date().getHours();
  if (h < 12) return "Son horas de la MANANA para el alumno (antes del mediodia).";
  if (h < 19) return "Son horas de la TARDE para el alumno.";
  return "Son horas de la NOCHE para el alumno.";
}

/**
 * Abre el asistente de conversacion libre con el profe de Speaking.
 * @param {object} [opts]
 * @param {string} [opts.level] - nivel MCER del alumno
 * @param {string} [opts.userId]
 * @param {string} [opts.targetLang] - idioma META (en | pt...)
 */
export function openSpeakingAssistant(opts = {}) {
  const level = opts.level || "B1";
  const targetLang = opts.targetLang || "en";
  const langName = languageName(targetLang);
  const name = teacherName("speaking");

  const topic = (
    timeGreetingContext() + " " +
    "No hay un tema fijo: TU preguntas que quiere hacer el alumno hoy " +
    "(conversar libre, pedir ideas, o reforzar algo especifico de " + langName + "). " +
    "Sigue el protocolo de arranque y las 3 ramas (A/B/C) de tu rol."
  ).slice(0, 695);

  openBymaxSession({
    mode: "assistant",
    role: "speaking",
    topic, level, targetLang,
    teacher: name,
    userId: opts.userId,
    title: name,
    subtitle: "Tu asistente de conversacion",
    placeholder: "Escribe o toca el microfono para hablar con " + name + "...",
    ariaLabel: "Asistente de conversacion con " + name,
  });
}
