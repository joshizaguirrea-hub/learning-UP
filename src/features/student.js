/**
 * features/student.js — Pantalla de INICIO (hub) del estudiante.
 *
 * Modelo "hub + pantallas": el inicio es un tablero limpio con el PERFIL y TRES
 * puertas grandes (Curso, Habla con Bymax, Entrevista laboral). Cada puerta
 * navega a su propia pantalla exclusiva (features/course-screen, speaking-screen,
 * job-screen). Los bonos viven DENTRO del curso, no sueltos. Menos ruido, mas foco.
 *
 * Los calculos viven en core/*; aqui solo se orquesta y pinta.
 */
import { getStudentProfile } from "../services/profiles.js";
import { getCourseProgress } from "../services/course.js";
import { srsStats } from "../services/srs.js";
import { unitsForCourse } from "../data/units/index.js";
import { currentLangCode } from "../ui/nav.js";
import { CEFR_INFO } from "../data/cefr.js";
import { ICONS } from "../ui/icons.js";
import { totalXp, xpToNext } from "../core/gamification.js";
import { el, mount } from "../ui/dom.js";
import { getAccent } from "../ui/prefs.js";
import { accentGrad } from "../ui/theme.js";
import { focusMainHeading } from "../ui/a11y.js";
import { go } from "../ui/router.js";
import { hubCard } from "../ui/hub-ui.js";
import { skeletonHub } from "../ui/skeleton.js";
import { teacherName } from "../ui/robot.js";
import { coachCard } from "./daily-guide.js";
import { bymaxCard, dailyGreeting } from "./bymax-panel.js";

const PANEL = "bg-slate-900 border border-slate-800 rounded-2xl";

export async function renderStudent(container, user) {
  mount(container, skeletonHub(3));
  const profile = await getStudentProfile(user.id);
  const name = user.user_metadata?.full_name || "estudiante";

  if (!profile || !profile.placement_done) {
    mount(container, placementHero(name));
    focusMainHeading(container);
    return;
  }

  const [progressMap, srs] = await Promise.all([
    getCourseProgress(user.id), srsStats(user.id),
  ]);

  const completed = new Set(
    Object.entries(progressMap).filter(([, v]) => v.status === "done").map(([id]) => id));
  const lessonsDone = completed.size;
  const units = unitsForCourse(profile.cefr_level, currentLangCode());
  const xp = totalXp(lessonsDone, srs.learned);
  const pct = coursePct(units, completed);

  // Companero Bymax: saludo UNA vez al dia (ver bymax-panel.js, "Ola 2 -
  // Vinculo") + su tarjeta de evolucion (aura/etapa/racha como "aventura
  // juntos") -- esto ya existia hecho pero nunca se conecto a ninguna
  // pantalla. Pedido real de Joshua: que la mascota viva en el Home en vez
  // de aparecer solo dentro de los chats/modales.
  const greeting = dailyGreeting({ name, streak: profile.streak || 0 });

  mount(container, el("div", { class: "max-w-[90rem] mx-auto pt-4 sm:pt-10 space-y-10 sm:space-y-24" },
    // Encabezado accesible (invisible): mantiene foco/lector de pantalla sin ocupar espacio.
    el("h1", { class: "sr-only" }, `Inicio de ${firstName(name)}`),
    greeting,
    profileCard(name, profile, xp, srs.learned, lessonsDone),
    bymaxCard({ xp, streak: profile.streak || 0 }),
    coachCard(user, name, units, progressMap, profile.cefr_level),
    hubGrid(profile, pct, currentLangCode())));
  focusMainHeading(container);
}

// --------------------------------------------------------------------------
// Perfil: avatar con anillo de XP + nivel + barra + stats
// --------------------------------------------------------------------------
function profileCard(name, profile, xp, vocab, lessons) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || "").join("");
  const info = CEFR_INFO[profile.cefr_level] || {};
  const { into } = xpToNext(xp);
  const accent = getAccent();

  return el("a", { href: "#/perfil", class: PANEL + " block p-4 sm:p-5 lg:p-6 overflow-hidden group", "aria-label": "Ver mi perfil" },
    el("div", { class: "flex items-center gap-3 sm:gap-4" },
      // Avatar con anillo de XP (conic via style).
      el("div", { class: "relative w-14 h-14 rounded-full grid place-items-center shrink-0",
        style: `background:conic-gradient(#a78bfa ${into * 3.6}deg, rgba(255,255,255,.08) 0)` },
        el("div", { class: "w-[48px] h-[48px] rounded-full bg-slate-900 grid place-items-center" },
          el("div", { class: `w-10 h-10 rounded-full bg-gradient-to-br ${accent.grad} grid place-items-center text-base font-black text-white` }, initials || "?"))),
      el("div", { class: "flex-1 min-w-0" },
        el("div", { class: "flex items-center gap-2 flex-wrap" },
          el("p", { class: "text-base font-extrabold group-hover:text-indigo-300 truncate" }, name),
          el("span", { class: "text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/30 text-indigo-200 border border-indigo-400/30" },
            `${profile.cefr_level} - ${info.label || ""}`)),
        el("div", { class: "mt-1.5 flex items-center gap-2" },
          el("div", { class: "flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden", role: "progressbar",
            "aria-valuenow": String(into), "aria-valuemin": "0", "aria-valuemax": "100" },
            el("div", { class: "h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-400", style: `width:${into}%` })),
          el("span", { class: "text-[10px] text-slate-300 font-bold whitespace-nowrap" }, `${into}/100 XP`))),
      // Stats a la derecha (compactos, en columna estrecha).
      el("div", { class: "flex gap-3 sm:gap-4 shrink-0" },
        miniStat(profile.streak || 0, "racha", "text-amber-300"),
        miniStat(vocab, "palabras", "text-sky-300"),
        miniStat(lessons, "lecciones", "text-emerald-300"))));
}

function miniStat(value, label, color) {
  return el("div", { class: "text-center" },
    el("p", { class: `text-base font-black leading-none ${color}` }, String(value)),
    el("p", { class: "text-[9px] text-slate-400" }, label));
}

// --------------------------------------------------------------------------
// Las 3 puertas grandes
// --------------------------------------------------------------------------
function hubGrid(profile, pct, lang) {
  // La "4ta puerta" de Escritura SOLO aparece estudiando japones -- el resto
  // de idiomas usa alfabeto latino y no la necesita (ver docs/ROADMAP-JAPONES.md).
  // Se respeta el diseno de "menos ruido": solo crece la grilla cuando de
  // verdad hace falta, no se le agrega una puerta vacia a todos los idiomas.
  const isJa = lang === "ja";
  return el("section", { class: "grid grid-cols-3 " + (isJa ? "sm:grid-cols-4" : "") + " gap-2 sm:gap-5 lg:gap-6" },
    hubCard({
      href: "#/curso", grad: accentGrad("brand"), icon: ICONS.book,
      title: "Tu curso", subtitle: "Unidades, lecciones y bonos",
      extra: el("div", { class: "mt-2 h-1.5 rounded-full bg-white/25 overflow-hidden" },
        el("div", { class: "h-full bg-white rounded-full transition-all", style: `width:${pct}%` })),
    }),
    hubCard({
      href: "#/hablar", grad: accentGrad("speak"), icon: ICONS.mic,
      title: "Habla con " + teacherName("speaking"), subtitle: "Speaking, llamada y pronunciacion",
    }),
    hubCard({
      href: "#/trabajo", grad: "from-emerald-500 via-teal-600 to-teal-800", icon: ICONS.briefcase,
      title: "Prepara tu entrevista", subtitle: "Simulacro con IA + CV Coach", badge: "TOP",
    }),
    isJa ? hubCard({
      href: "#/escritura", grad: "from-rose-500 via-pink-600 to-pink-800", icon: ICONS.book,
      title: "Escritura japonesa", subtitle: "Aprende hiragana a tu ritmo",
    }) : null);
}

// Accesos secundarios (Plan, Profesores, Agenda, Chat) ahora viven en el menu
// inferior bajo "Mas" (ver features/more-screen.js) para NO tener dos menus.

// --------------------------------------------------------------------------
// Helpers
// --------------------------------------------------------------------------
function firstName(name) { return name.trim().split(/\s+/)[0] || name; }

function coursePct(units, completed) {
  let total = 0, done = 0;
  for (const u of units) for (const l of u.lessons) { total++; if (completed.has(l.id)) done++; }
  return total ? Math.round((done / total) * 100) : 0;
}

// --------------------------------------------------------------------------
// Estado sin examen: hero para hacer el examen de ubicacion
// --------------------------------------------------------------------------
function placementHero(name) {
  return el("section", { class: PANEL + " overflow-hidden max-w-2xl mx-auto" },
    el("div", { class: "h-24 bg-gradient-to-r from-indigo-600 via-purple-600 to-fuchsia-600" }),
    el("div", { class: "p-6 -mt-8" },
      el("h1", { class: "text-2xl font-bold" }, `Hola, ${firstName(name)}`),
      el("p", { class: "mt-2 text-slate-400" },
        "Descubre tu nivel (MCER) con un examen corto y desbloquea tu curso personalizado."),
      el("button", {
        class: "mt-5 bg-gradient-to-r from-indigo-500 to-fuchsia-500 text-white font-semibold px-6 py-3 rounded-lg " +
          "hover:from-indigo-400 hover:to-fuchsia-400 focus:outline focus:outline-2 focus:outline-indigo-400",
        onclick: () => go("/examen"),
      }, "Empezar examen de ubicacion")));
}
