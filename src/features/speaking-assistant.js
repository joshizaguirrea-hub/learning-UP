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
 *
 * CONECTADO CON ENTREVISTAS (pedido de Joshua): Mathias (rol "speaking") es el
 * coach de refuerzo despues de una entrevista con Susan. Si el alumno tiene
 * una entrevista reciente con puntos debiles, el panel lateral (ver
 * features/speaking-sidebar.js, SIEMPRE visible desde aqui) suma esa guia de
 * refuerzo y Mathias ya sabe, sin preguntar, en que ayudar -- pero sigue
 * respondiendo CUALQUIER pregunta y charlando libre con normalidad (ver
 * coachContext() mas abajo).
 *
 * TAMBIEN usa las fortalezas del CV (pedido de Joshua): si el alumno guardo
 * su CV en "Busca empleo" (student_profiles.cv_text, ver features/job-search.js),
 * ese mismo texto YA persistido se reusa aqui -- no se guarda nada nuevo, solo
 * se lee -- para que Mathias arme un plan de mejora apoyado en lo fuerte del
 * CV, no solo en lo que salio mal. Si no hay CV guardado, se lo ofrece pedir
 * en el chat (efimero, igual que features/cv-coach.js), sin insistir.
 */
import { openBymaxSession } from "./bymax-session.js";
import { teacherName } from "../ui/robot.js";
import { languageName } from "../data/languages.js";
import { lastCoachMaterial } from "../core/interview-log.js";
import { getStudentProfile } from "../services/profiles.js";
import { cvSnippet } from "../core/cv-snippet.js";
import { buildSpeakingSidebar } from "./speaking-sidebar.js";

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
export async function openSpeakingAssistant(opts = {}) {
  const level = opts.level || "B1";
  const targetLang = opts.targetLang || "en";
  const langName = languageName(targetLang);
  const name = teacherName("speaking");

  // PANEL LATERAL siempre visible (pedido de Joshua: mismo formato que las
  // clases de Gramatica -- explicativo a un lado + lienzo grande para hablar).
  // Si hubo una entrevista reciente, el refuerzo de esa entrevista se suma al
  // panel (ver features/speaking-sidebar.js); si no, el panel igual aparece
  // con "Que puedes preguntarme" + el vocabulario en vivo de esta charla.
  const coachMaterial = lastCoachMaterial(opts.userId);

  // El CV solo entra en juego en el refuerzo POST-ENTREVISTA (si no hubo
  // entrevista reciente, Mathias sigue siendo el asistente libre de siempre,
  // sin tocar el CV -- YAGNI, no hace falta en la charla normal). Lectura
  // SOLA: reusa student_profiles.cv_text, no escribe nada nuevo.
  const cvText = coachMaterial
    ? (await getStudentProfile(opts.userId).catch(() => null))?.cv_text || ""
    : "";

  const { node: sidebar, addVocab, addKeyPoint, setPractice } = buildSpeakingSidebar({
    lang: targetLang, userId: opts.userId, coachMaterial, cvText,
  });

  const base = (
    timeGreetingContext() + " " +
    "No hay un tema fijo: TU preguntas que quiere hacer el alumno hoy " +
    "(conversar libre, pedir ideas, o reforzar algo especifico de " + langName + "). " +
    "Sigue el protocolo de arranque y las 3 ramas (A/B/C) de tu rol."
  );
  const topic = (coachMaterial ? base + " " + coachContext(coachMaterial, cvText) : base).slice(0, 695);

  openBymaxSession({
    mode: "assistant",
    role: "speaking",
    topic, level, targetLang,
    teacher: name,
    userId: opts.userId,
    title: name,
    subtitle: coachMaterial
      ? (cvText ? "Refuerzo post-entrevista + tu CV" : "Refuerzo post-entrevista")
      : "Tu asistente de conversacion",
    placeholder: "Escribe o toca el microfono para hablar con " + name + "...",
    ariaLabel: "Asistente de conversacion con " + name,
    voiceStyle: "cheerful", // pedido real: Mathias sonaba lineal/sin vida -- mas energia
    sidebar,
    onVocabTaught: addVocab,
    onKeyPoint: addKeyPoint,
    onPractice: setPractice,
  });
}

/**
 * Contexto corto para que Mathias sepa, SIN preguntar, en que ayudar hoy: los
 * errores y areas flojas de la ultima entrevista, mas las fortalezas del CV
 * (si hay uno guardado) para armar un plan de mejora. Corto a proposito -- el
 * Worker recorta `topic` a ~700 chars (ver TOPIC_MAX en bymax-session.js) y
 * esto compite por espacio con el resto del prompt del rol. La regla de
 * "responde cualquier pregunta" va PRIMERO a proposito: si el texto crece
 * (CV largo) y el recorte de 695 chars se come la cola, lo que se pierde es
 * el detalle de errores/CV, nunca la regla de charla libre.
 * @param {ReturnType<import("../core/interview-log.js").lastCoachMaterial>} material
 * @param {string} [cvText] - student_profiles.cv_text, si el alumno lo guardo.
 */
function coachContext(material, cvText) {
  const errs = material.errors.slice(0, 2).map((e) => `"${e.wrong}" -> "${e.right}"`).join("; ");
  const areas = material.weakAreas.map((a) => a.label).join(", ");
  const snip = cvSnippet(cvText, 150);
  const cvPart = snip
    ? ` Fortalezas de su CV (fragmento): "${snip}" -- usalas junto con los errores para armar su plan de mejora.`
    : " No tiene CV guardado: si ayuda a reforzar, ofrecele UNA VEZ (sin insistir) resumirlo aqui para armar su plan.";
  return (
    "CONTEXTO DE COACH (SIEMPRE responde cualquier pregunta que te haga el alumno y sigue la " +
    "conversacion libre con naturalidad; esto es informacion de fondo, no un tema fijo): el alumno " +
    "tuvo una entrevista de trabajo y tiene puntos a reforzar" +
    (areas ? " en " + areas : "") + (errs ? ". Errores reales: " + errs : "") + "." + cvPart +
    " Trabaja esto con material, estructura y practica en cuanto puedas."
  );
}
