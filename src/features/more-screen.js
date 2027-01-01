/**
 * features/more-screen.js — Pantalla "Mas" (#/mas): menu unico secundario.
 *
 * Agrupa lo que no son las 4 puertas principales (Plan, Agenda, Chat, Perfil,
 * Ajustes) en UN solo lugar accesible desde la barra inferior. Asi no hay
 * "doble menu" (antes: fila en el inicio + barra abajo).
 *
 * NOTA: "Profesores" (marketplace de tutores humanos) se quito de este menu
 * a proposito -- ver ADR-009 en docs/DECISIONS.md. No se reactive sin antes
 * leer esa decision.
 */
import { ICONS } from "../ui/icons.js";
import { el, mount } from "../ui/dom.js";
import { accentGrad } from "../ui/theme.js";
import { focusMainHeading } from "../ui/a11y.js";
import { screenHeader } from "../ui/hub-ui.js";
import { logout } from "../services/auth.js";
import { go } from "../ui/router.js";
import { canInstall, promptInstall, isStandalone, isIOS } from "../ui/install.js";
import { openCloseReading } from "./close-reading.js";
import { openRolePlay } from "./role-play.js";
import { openShareApp } from "./share-app.js";
import { getTeacherName } from "../ui/robot-prefs.js";

// Es una FUNCION, no una constante: el alumno puede renombrar a su profe en
// Ajustes, y una lista estatica se quedaria con el nombre viejo hasta recargar.
const items = () => [
  { href: "#/pasaporte", icon: ICONS.star, title: "Tu pasaporte", desc: "Los sellos de examenes que ya ganaste" },
  { href: "#/induccion", icon: ICONS.info, title: "Qu\u00e9 incluye tu curso", desc: "Clases, IA, entrevistas y CV" },
  { href: "#/guia", icon: ICONS.bulb, title: "C\u00f3mo funciona tu curso", desc: "Fases, competencias y como se aprueba" },
  { href: "#/perfil", icon: ICONS.user, title: "Mi perfil", desc: "Avatar, nivel y progreso" },
  { href: "#/plan", icon: ICONS.map, title: "Mi Plan", desc: "Tu ruta de aprendizaje" },
  { href: "#/calendario", icon: ICONS.calendar, title: "Agenda", desc: "Tus clases y recordatorios" },
  { href: "#/chat", icon: ICONS.chat, title: "Chat con " + getTeacherName("course"), desc: "Escribe con " + getTeacherName("course") },
  { href: "#/ajustes", icon: ICONS.settings, title: "Ajustes", desc: "Texto, contraste, voz y mas" },
];

export async function renderMore(container, user) {
  const rows = items().map((it) =>
    el("a", { href: it.href,
      class: "flex items-center gap-4 rounded-2xl bg-slate-900 border border-slate-800 p-4 " +
        "hover:bg-slate-800/70 transition focus:outline focus:outline-2 focus:outline-indigo-400" },
      el("span", { class: "w-11 h-11 grid place-items-center rounded-xl bg-white/5 text-indigo-300 shrink-0", html: it.icon }),
      el("div", { class: "flex-1 min-w-0" },
        el("p", { class: "font-bold text-slate-100" }, it.title),
        el("p", { class: "text-sm text-slate-400" }, it.desc)),
      el("span", { class: "w-5 h-5 text-slate-500 -rotate-90 shrink-0", html: ICONS.chevron })));

  const salir = el("button", {
    type: "button",
    class: "w-full mt-2 flex items-center justify-center gap-2 rounded-2xl bg-rose-500/10 border border-rose-500/30 " +
      "text-rose-300 font-semibold p-4 hover:bg-rose-500/20 focus:outline focus:outline-2 focus:outline-rose-400",
    onclick: async () => { await logout(); go("/"); },
  }, "Cerrar sesion");

  mount(container, el("div", { class: "space-y-3" },
    screenHeader({ icon: ICONS.grid, grad: accentGrad("brand"), title: "Mas", subtitle: "Todo lo demas, en un solo lugar" }),
    shareCard(),
    installCard(() => renderMore(container, user)),
    closeReadingCard(),
    rolePlayCard(),
    ...rows, salir));
  focusMainHeading(container);
}

// Tarjeta "Invita a alguien": la app no esta en ninguna tienda, asi que el
// enlace + el QR SON el canal de distribucion. Va arriba a proposito.
function shareCard() {
  return el("button", {
    type: "button",
    class: "w-full flex items-center gap-4 rounded-2xl bg-gradient-to-r from-emerald-500/15 to-teal-500/15 " +
      "border border-emerald-400/40 p-4 hover:from-emerald-500/25 hover:to-teal-500/25 transition " +
      "focus:outline focus:outline-2 focus:outline-emerald-400",
    onclick: () => openShareApp(),
  },
    el("span", { class: "w-11 h-11 grid place-items-center rounded-xl bg-white/10 text-emerald-200 shrink-0", html: ICONS.share }),
    el("div", { class: "flex-1 min-w-0 text-left" },
      el("p", { class: "font-bold text-slate-100" }, "Invita a alguien"),
      el("p", { class: "text-sm text-slate-400" }, "Comparte el enlace o el QR para que la instalen")));
}

// Tarjeta "Close-reading" (analisis literario C1/C2): abre un modal autocontenido.
function closeReadingCard() {
  return el("button", {
    type: "button",
    class: "w-full flex items-center gap-4 rounded-2xl bg-gradient-to-r from-violet-500/15 to-fuchsia-500/15 " +
      "border border-violet-400/40 p-4 hover:from-violet-500/25 hover:to-fuchsia-500/25 transition " +
      "focus:outline focus:outline-2 focus:outline-violet-400",
    onclick: () => openCloseReading(user?.id),
  },
    el("span", { class: "w-11 h-11 grid place-items-center rounded-xl bg-white/10 text-violet-200 shrink-0", html: ICONS.bulb }),
    el("div", { class: "flex-1 min-w-0 text-left" },
      el("p", { class: "font-bold text-slate-100" }, "Close-reading (C1/C2)"),
      el("p", { class: "text-sm text-slate-400" }, "Analiza un pasaje literario y recibe feedback de " + getTeacherName("course"))));
}

// Tarjeta "Reading role-play": interpretar un dialogo con el profe (modal autocontenido).
function rolePlayCard() {
  return el("button", {
    type: "button",
    class: "w-full flex items-center gap-4 rounded-2xl bg-gradient-to-r from-teal-500/15 to-emerald-500/15 " +
      "border border-teal-400/40 p-4 hover:from-teal-500/25 hover:to-emerald-500/25 transition " +
      "focus:outline focus:outline-2 focus:outline-teal-400",
    onclick: () => openRolePlay(),
  },
    el("span", { class: "w-11 h-11 grid place-items-center rounded-xl bg-white/10 text-teal-200 shrink-0", html: ICONS.chat }),
    el("div", { class: "flex-1 min-w-0 text-left" },
      el("p", { class: "font-bold text-slate-100" }, "Reading role-play"),
      el("p", { class: "text-sm text-slate-400" }, "Interpreta un di\u00e1logo con " + getTeacherName("course") + " y practica entonaci\u00f3n")));
}

// Tarjeta "Instalar app" (PWA). Se adapta al dispositivo:
//  - Ya instalada -> aviso.
//  - Android/escritorio con prompt listo -> boton que instala directo.
//  - iPhone/iPad -> instrucciones (Safari no soporta el prompt).
//  - Otro caso -> pista de usar el menu del navegador.
function installCard(rerender) {
  if (isStandalone()) {
    return el("div", { class: "flex items-center gap-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-4" },
      el("span", { class: "w-9 h-9 grid place-items-center rounded-xl bg-emerald-500/20 text-emerald-300", html: ICONS.check }),
      el("p", { class: "text-sm text-emerald-200 font-semibold" }, "App instalada. Estas usando Learning UP como app."));
  }

  const note = el("div", { class: "hidden mt-2 text-xs text-slate-400 leading-relaxed" });

  const btn = el("button", { type: "button",
    class: "w-full flex items-center gap-4 rounded-2xl bg-gradient-to-r from-indigo-500/20 to-fuchsia-500/20 " +
      "border border-indigo-400/40 p-4 hover:from-indigo-500/30 hover:to-fuchsia-500/30 transition " +
      "focus:outline focus:outline-2 focus:outline-indigo-400",
    onclick: async () => {
      if (canInstall()) {
        const r = await promptInstall();
        if (r === "accepted") rerender();
        return;
      }
      if (isIOS()) {
        note.innerHTML = "En iPhone/iPad: toca el boton <b>Compartir</b> (el cuadrito con la flecha) y luego <b>\u201cAgregar a pantalla de inicio\u201d</b>.";
      } else {
        note.innerHTML = "Abre el menu de tu navegador (\u22ee) y elige <b>\u201cInstalar app\u201d</b> o <b>\u201cAgregar a pantalla de inicio\u201d</b>. Si no aparece, recarga la pagina y vuelve a intentar.";
      }
      note.classList.remove("hidden");
    } },
    el("span", { class: "w-11 h-11 grid place-items-center rounded-xl bg-white/10 text-indigo-200 shrink-0", html: ICONS.download }),
    el("div", { class: "flex-1 min-w-0 text-left" },
      el("p", { class: "font-bold text-slate-100" }, "Instalar app"),
      el("p", { class: "text-sm text-slate-400" }, "Agregala a tu pantalla de inicio y abrela como app")));

  return el("div", {}, btn, note);
}
