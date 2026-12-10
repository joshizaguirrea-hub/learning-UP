/**
 * features/speaking-screen.js — Pantalla exclusiva "Habla con Bymax" (#/hablar).
 *
 * Todo lo de practicar speaking en un solo lugar, en tarjetas GRANDES y
 * vistosas (activityCard): una protagonista (el asistente de conversacion SIN
 * tema fijo, con el retrato real del profe de fondo -- ver speaking-assistant.js)
 * + una fila de actividades secundarias. Usa todo el ancho disponible (hereda
 * max-w-[90rem] del shell) en vez de encerrarse en un contenedor angosto --
 * antes dejaba media pantalla vacia en monitores grandes. DRY: reusa
 * activityCard (ui/hub-ui.js), la misma familia visual que el resto del hub.
 */
import { getStudentProfile } from "../services/profiles.js";
import { getCourseProgress } from "../services/course.js";
import { unitsForCourse } from "../data/units/index.js";
import { currentLangCode } from "../ui/nav.js";
import { ICONS } from "../ui/icons.js";
import { el, mount } from "../ui/dom.js";
import { accentGrad } from "../ui/theme.js";
import { focusMainHeading } from "../ui/a11y.js";
import { backHome, screenHeader, activityCard } from "../ui/hub-ui.js";
import { openSpeakingAssistant } from "./speaking-assistant.js";
import { openMyLifeLesson } from "./my-life-lesson.js";
import { openSpeaking } from "./speaking.js";
import { openShadowing } from "./shadowing.js";
import { openFluency42 } from "./fluency-42.js";
import { teacherName, teacherPortraitSrc } from "../ui/robot.js";

export async function renderSpeaking(container, user) {
  const [profile, progressMap] = await Promise.all([
    getStudentProfile(user.id), getCourseProgress(user.id),
  ]);
  const level = profile?.cefr_level || "A1";
  const units = unitsForCourse(level, currentLangCode());
  const pronUnit = currentUnit(units, progressMap);
  const speakName = teacherName("speaking"); // profe de Speaking (default Teacher Jack)
  const locked = "Avanza en tu curso para desbloquear";

  mount(container, el("div", { class: "space-y-5" },
    backHome("text-sky-300 hover:text-sky-200"),
    screenHeader({
      icon: ICONS.mic, grad: accentGrad("speak"),
      title: "Habla con " + speakName, subtitle: "Practica tu speaking en ingles",
    }),
    // Tarjeta PROTAGONISTA: el asistente de conversacion SIN tema fijo -- el
    // propio profe pregunta que quiere hacer el alumno (charlar libre, pedir
    // ideas, o reforzar algo puntual). Ver features/speaking-assistant.js.
    activityCard({
      grad: accentGrad("speak"), icon: ICONS.mic, featured: true,
      avatarSrc: teacherPortraitSrc("speaking"),
      title: "Habla con " + speakName, subtitle: speakName + " te pregunta que quieres practicar hoy: charla libre, ideas o reforzar un tema",
      cta: "Empezar",
      onClick: () => openSpeakingAssistant({ level, targetLang: currentLangCode(), userId: user.id }),
    }),
    el("section", { class: "grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4" },
      activityCard({
        grad: accentGrad("reward"), icon: ICONS.sound,
        title: "Pronunciacion", subtitle: pronUnit ? "Escucha y repite frases reales de tu unidad" : locked,
        cta: "Practicar",
        onClick: pronUnit ? () => openSpeaking(pronUnit) : undefined,
      }),
      activityCard({
        grad: accentGrad("practice"), icon: ICONS.target,
        title: "Shadowing", subtitle: pronUnit ? "Haz eco e imita el ritmo: sube tu Speaking Score" : locked,
        cta: "Practicar",
        onClick: pronUnit ? () => openShadowing(pronUnit, { userId: user.id }) : undefined,
      }),
      activityCard({
        grad: accentGrad("share"), icon: ICONS.clock,
        title: "Fluidez 4/3/2", subtitle: "Misma historia, menos tiempo cada vez: gana ritmo",
        cta: "Empezar reto",
        onClick: () => openFluency42({ level, userId: user.id }),
      }),
      activityCard({
        grad: accentGrad("brand"), icon: ICONS.bulb,
        title: "Lecciones de tu vida", subtitle: "Pega un texto propio y practicalo con el profe",
        cta: "Crear leccion",
        onClick: () => openMyLifeLesson(),
      }))));
  focusMainHeading(container);
}

/** Unidad "actual": la primera con alguna leccion sin completar (o la primera). */
function currentUnit(units, progressMap) {
  for (const u of units) {
    const hasPhrases = (u.vocab || []).some((v) => v.example);
    if (!hasPhrases) continue;
    const incomplete = u.lessons.some((l) => progressMap[l.id]?.status !== "done");
    if (incomplete) return u;
  }
  // Todo completo: usa la ultima unidad con frases para seguir practicando.
  return [...units].reverse().find((u) => (u.vocab || []).some((v) => v.example)) || null;
}
