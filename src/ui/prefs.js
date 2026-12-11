/**
 * ui/prefs.js — Preferencias locales de UI (color de acento del perfil).
 *
 * Se guardan en localStorage (no requiere migracion de BD). Pequenas
 * personalizaciones visuales del usuario.
 */
const ACCENT_KEY = "linguapath.accent";
const TEXT_SIZE_KEY = "linguapath.textsize";
const CONTRAST_KEY = "linguapath.contrast";
const AUTOPLAY_KEY = "linguapath.autoplay";
const THEME_KEY = "linguapath.theme";
const SFX_KEY = "linguapath.sfx";
const IMMERSION_KEY = "linguapath.immersion";
const GRAMMAR_SIDEBAR_W_KEY = "linguapath.grammarSidebarW";
const GRAMMAR_SIDEBAR_H_KEY = "linguapath.grammarSidebarH";

/** Paleta de acentos para el avatar/perfil. */
export const ACCENTS = [
  { id: "indigo", label: "Indigo", grad: "from-indigo-500 to-fuchsia-600" },
  { id: "emerald", label: "Esmeralda", grad: "from-emerald-500 to-teal-600" },
  { id: "rose", label: "Rosa", grad: "from-rose-500 to-pink-600" },
  { id: "amber", label: "Ambar", grad: "from-amber-500 to-orange-600" },
  { id: "sky", label: "Cielo", grad: "from-sky-500 to-cyan-600" },
  { id: "purple", label: "Purpura", grad: "from-purple-500 to-violet-700" },
];

/** Devuelve el acento elegido (objeto). Default: indigo. */
export function getAccent() {
  const id = localStorage.getItem(ACCENT_KEY) || "indigo";
  return ACCENTS.find((a) => a.id === id) || ACCENTS[0];
}

/** Guarda el acento por su id. */
export function setAccent(id) {
  localStorage.setItem(ACCENT_KEY, id);
}

// --- Tema claro / oscuro ----------------------------------------------------

/** Opciones de tema. 'system' sigue la preferencia del dispositivo. */
export const THEMES = [
  { id: "system", label: "Sistema", desc: "Sigue tu dispositivo" },
  { id: "light", label: "Claro", desc: "Fondo luminoso" },
  { id: "dark", label: "Oscuro", desc: "Fondo oscuro" },
];

/** Devuelve el id del tema elegido. Default: system. */
export function getTheme() {
  return localStorage.getItem(THEME_KEY) || "system";
}

/** True si el tema efectivo (resolviendo 'system') es claro. */
function isLightTheme(id) {
  if (id === "light") return true;
  if (id === "dark") return false;
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
}

/** Guarda el tema y lo aplica al instante. */
export function setTheme(id) {
  localStorage.setItem(THEME_KEY, id);
  applyTheme();
}

/** Aplica el tema guardado al documento (llamar al arrancar). */
export function applyTheme() {
  const root = document.documentElement;
  const light = isLightTheme(getTheme());
  if (light) root.setAttribute("data-theme", "light");
  else root.removeAttribute("data-theme");
  // Sincroniza el color de la barra del navegador/PWA.
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", light ? "#eef2f7" : "#0a1120");
}

// --- Sonido (efectos cortos: acierto/error/logro) ---------------------------

/** True si los efectos de sonido estan activos. Default: encendido. */
export function getSfxOn() {
  return localStorage.getItem(SFX_KEY) !== "off";
}

/** Activa/desactiva los efectos de sonido. */
export function setSfxOn(on) {
  localStorage.setItem(SFX_KEY, on ? "on" : "off");
}

// --- Tamano de texto (accesibilidad) ---------------------------------------

/** Niveles de tamano de texto. Aplican via html[data-text-size]. */
export const TEXT_SIZES = [
  { id: "base", label: "A", desc: "Normal" },
  { id: "lg", label: "A+", desc: "Grande" },
  { id: "xl", label: "A++", desc: "Muy grande" },
];

/** Devuelve el id del tamano de texto elegido. Default: base. */
export function getTextSize() {
  return localStorage.getItem(TEXT_SIZE_KEY) || "base";
}

/** Guarda el tamano de texto y lo aplica al instante. */
export function setTextSize(id) {
  localStorage.setItem(TEXT_SIZE_KEY, id);
  applyTextSize();
}

/** Aplica el tamano de texto guardado al documento (llamar al arrancar). */
export function applyTextSize() {
  const id = getTextSize();
  const root = document.documentElement;
  if (id === "base") root.removeAttribute("data-text-size");
  else root.setAttribute("data-text-size", id);
}

// --- Alto contraste (accesibilidad) ----------------------------------------

/** True si el modo alto contraste esta activo. */
export function getHighContrast() {
  return localStorage.getItem(CONTRAST_KEY) === "high";
}

/** Activa/desactiva alto contraste y lo aplica. */
export function setHighContrast(on) {
  localStorage.setItem(CONTRAST_KEY, on ? "high" : "normal");
  applyContrast();
}

/** Aplica el contraste guardado al documento (llamar al arrancar). */
export function applyContrast() {
  const root = document.documentElement;
  if (getHighContrast()) root.setAttribute("data-contrast", "high");
  else root.removeAttribute("data-contrast");
}

// --- Auto-reproducir audio (accesibilidad) ---------------------------------

/** True si se debe reproducir el audio automaticamente al mostrar una palabra. */
export function getAutoplay() {
  return localStorage.getItem(AUTOPLAY_KEY) === "on";
}

/** Activa/desactiva el auto-audio. */
export function setAutoplay(on) {
  localStorage.setItem(AUTOPLAY_KEY, on ? "on" : "off");
}

// --- Modo inmersion ---------------------------------------------------------
// Por DEFECTO APAGADO, y es deliberado: la navegacion de la app va en la L1 del
// alumno (espanol). Un principiante A1 que no sabe donde hacer clic abandona.
// Quien ya tiene nivel lo enciende y se bana en el idioma meta.
// OJO: solo afecta ETIQUETAS DE NAVEGACION. El contenido del curso (textos,
// glosarios, ejercicios) SIEMPRE va en el idioma meta, encendido o apagado.

/** True si el modo inmersion esta activo. */
export function getImmersion() {
  return localStorage.getItem(IMMERSION_KEY) === "on";
}

/** Activa/desactiva el modo inmersion. */
export function setImmersion(on) {
  localStorage.setItem(IMMERSION_KEY, on ? "on" : "off");
}

// --- Ancho del panel lateral de la clase de Gramatica -----------------------
// El alumno puede arrastrar el divisor entre el chat y "Tu guia de clase"
// (ver features/bymax-session.js) para darle mas o menos espacio a cada lado.
// Se recuerda entre sesiones -- cada quien lee distinto (algunos prefieren el
// chat grande, otros la guia grande).
const SIDEBAR_W_MIN = 280;
const SIDEBAR_W_MAX = 640;
const SIDEBAR_W_DEFAULT = 380;

/** Ancho guardado del panel (px), siempre dentro de los limites validos. */
export function getGrammarSidebarWidth() {
  const n = Number(localStorage.getItem(GRAMMAR_SIDEBAR_W_KEY));
  if (!Number.isFinite(n)) return SIDEBAR_W_DEFAULT;
  return Math.min(SIDEBAR_W_MAX, Math.max(SIDEBAR_W_MIN, n));
}

/** Guarda el ancho del panel (px), recortado a los limites validos. */
export function setGrammarSidebarWidth(px) {
  const clamped = Math.min(SIDEBAR_W_MAX, Math.max(SIDEBAR_W_MIN, Math.round(px)));
  localStorage.setItem(GRAMMAR_SIDEBAR_W_KEY, String(clamped));
  return clamped;
}

export const GRAMMAR_SIDEBAR_LIMITS = { min: SIDEBAR_W_MIN, max: SIDEBAR_W_MAX, default: SIDEBAR_W_DEFAULT };

// --- Alto del panel lateral EN MODO APILADO (celular vertical) -------------
// Mismo espiritu que el ancho de arriba, pero para cuando el chat y la guia
// quedan uno ENCIMA del otro (celular en vertical, u horizontal angosto) en
// vez de lado a lado -- ver styles/app.css (.grammar-split). En VH (porcentaje
// del alto de pantalla), no en px: un celular vertical y uno horizontal tienen
// altos de pantalla muy distintos, el porcentaje se adapta mejor que un numero
// fijo.
const SIDEBAR_H_MIN = 20;
const SIDEBAR_H_MAX = 65;
const SIDEBAR_H_DEFAULT = 38;

/** Alto guardado del panel apilado (vh), siempre dentro de los limites validos. */
export function getGrammarSidebarHeight() {
  const n = Number(localStorage.getItem(GRAMMAR_SIDEBAR_H_KEY));
  if (!Number.isFinite(n)) return SIDEBAR_H_DEFAULT;
  return Math.min(SIDEBAR_H_MAX, Math.max(SIDEBAR_H_MIN, n));
}

/** Guarda el alto del panel apilado (vh), recortado a los limites validos. */
export function setGrammarSidebarHeight(vh) {
  const clamped = Math.min(SIDEBAR_H_MAX, Math.max(SIDEBAR_H_MIN, Math.round(vh)));
  localStorage.setItem(GRAMMAR_SIDEBAR_H_KEY, String(clamped));
  return clamped;
}

export const GRAMMAR_SIDEBAR_H_LIMITS = { min: SIDEBAR_H_MIN, max: SIDEBAR_H_MAX, default: SIDEBAR_H_DEFAULT };
