/**
 * ui/hub-ui.js — Piezas compartidas del modelo "hub + pantallas".
 *
 * DRY: la tarjeta grande del inicio (una por seccion), la cabecera de cada
 * subpantalla y el boton "Inicio" viven aqui, no repetidos en cada feature.
 * Mismo lenguaje visual que el curso: gradiente, gloss, sheen y scrim.
 */
import { el } from "./dom.js";
import { ICONS } from "./icons.js";
import { go } from "./router.js";
import { portraitImg } from "./avatars.js";

const ARROW_LEFT =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" ' +
  'stroke-linecap="round" stroke-linejoin="round" width="20" height="20"><path d="M15 18l-6-6 6-6"/></svg>';

/**
 * Marco visual "sticker" de las tarjetas (pedido de Joshua: mismo estilo que
 * Fit Match -- borde grueso + sombra SOLIDA sin difuminado, en vez del glow
 * suave de antes). Se mantiene la paleta OSCURA del app -- no es blanco sobre
 * negro como en Fit Match, es el MISMO truco (contorno fuerte + bloque de
 * sombra detras) pero con tinta casi negra (slate-950) para que funcione
 * sobre cualquier gradiente de color de la tarjeta.
 *
 * Exportado para que course-cards.js (las tarjetas de unidad) use EXACTAMENTE
 * el mismo marco -- una sola fuente de verdad, no 3 copias del mismo string.
 * @param {object} [opts]
 * @param {boolean} [opts.hover] - si agrega el "levante" + sombra mas grande al pasar el mouse.
 */
export const CARD_INK = "#020617"; // slate-950, tinta casi negra del borde/sombra
export function cardFrame({ hover = true } = {}) {
  return (
    `border-4 border-[${CARD_INK}] shadow-[6px_6px_0_${CARD_INK}] ` +
    (hover ? `transition duration-300 ease-out hover:-translate-y-1.5 hover:shadow-[9px_9px_0_${CARD_INK}] ` : "")
  );
}
/** Marco "apagado" para tarjetas BLOQUEADAS/inertes: borde mas fino, sin
 * sombra solida (no invita a la accion, es inerte a proposito). */
export function cardFrameLocked() {
  return "border-2 border-slate-700/70 shadow-inner";
}

/**
 * Tarjeta GRANDE de seccion para el inicio (Curso / Habla / Entrevista).
 * @param {object} p
 * @param {string} [p.href] - destino (#/...)
 * @param {function} [p.onClick]
 * @param {string} p.grad - gradiente Tailwind (ej. accentGrad('brand'))
 * @param {string} p.icon - SVG (innerHTML)
 * @param {string} p.title
 * @param {string} p.subtitle
 * @param {string} [p.badge] - insignia arriba a la derecha (ej. "TOP")
 * @param {Node} [p.extra] - contenido extra bajo el subtitulo (ej. barra)
 * @param {boolean} [p.compact] - tarjeta mas baja (para hubs con muchas tarjetas)
 */
export function hubCard({ href, onClick, grad, icon, title, subtitle, badge, extra, compact } = {}) {
  const inner = [
    el("div", { class: `absolute inset-0 bg-gradient-to-br ${grad}`, "aria-hidden": "true" }),
    el("div", { class: "absolute -top-1/4 -left-1/4 w-3/4 h-3/4 rounded-full bg-white/25 blur-2xl opacity-70", "aria-hidden": "true" }),
    el("div", { class: "absolute -bottom-12 -right-12 w-40 h-40 rounded-full border-[12px] border-white/10", "aria-hidden": "true" }),
    el("div", { class: "card-sheen absolute inset-0", "aria-hidden": "true" }),
    el("div", { class: "absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/55 via-black/15 to-transparent", "aria-hidden": "true" }),
    badge
      ? el("span", { class: "absolute top-2 right-2 sm:top-3 sm:right-3 flex items-center gap-1 bg-black/30 backdrop-blur px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-full" },
          el("span", { class: "w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-300", html: ICONS.star }),
          el("span", { class: "text-[8px] sm:text-[10px] font-black tracking-widest text-white" }, badge))
      : null,
    el("div", { class: "relative h-full p-3 sm:p-5 lg:p-7 flex flex-col" },
      el("span", { class: "w-10 h-10 sm:w-14 sm:h-14 lg:w-16 lg:h-16 grid place-items-center rounded-xl sm:rounded-2xl bg-white/20 backdrop-blur text-white shrink-0", html: icon }),
      el("div", { class: "flex-1 min-h-[0.75rem]" }),
      el("div", {},
        el("h2", { class: "text-sm sm:text-xl lg:text-2xl font-black text-white leading-tight drop-shadow" }, title),
        el("p", { class: "text-white/85 text-[11px] sm:text-sm lg:text-base mt-0.5 sm:mt-1 leading-snug line-clamp-2" }, subtitle),
        extra || null)),
  ];

  const shape = compact
    ? "aspect-[16/10] sm:aspect-[16/9]"
    : "aspect-[3/5] sm:aspect-square";
  const cls =
    "group relative overflow-hidden rounded-2xl sm:rounded-3xl " + shape + " " +
    cardFrame() +
    "will-change-transform focus:outline focus:outline-2 focus:outline-white/70";

  return href
    ? el("a", { href, class: cls, "aria-label": title }, ...inner)
    : el("button", { type: "button", class: cls + " text-left w-full", onclick: onClick, "aria-label": title }, ...inner);
}

/**
 * Tarjeta de ACTIVIDAD grande y vistosa, formato panoramico, para hubs donde
 * varias opciones viven en una FILA (ej. "Habla con el profe"). A diferencia
 * de hubCard (pensada para pocas puertas cuadradas), esta usa todo el ancho
 * disponible: degradado + brillo de vidrio (gloss, igual que hubCard) + icono
 * grande de marca de agua, sheen + scrim (mismo lenguaje visual que hubCard y
 * course-cards.js -- DRY). Si trae `avatarSrc`, el retrato real del profe
 * aparece como una insignia CIRCULAR pequena (no como fondo gigante -- la cara
 * no debe "comerse" la tarjeta) con un puntito verde de "en linea". Si no hay
 * onClick/href (bloqueada), se pinta como tarjeta INERTE con candado: nunca un
 * boton que no hace nada.
 * @param {object} p
 * @param {string} [p.href]
 * @param {function} [p.onClick]
 * @param {string} p.grad - gradiente Tailwind
 * @param {string} p.icon - icono pequeno (insignia, esquina superior)
 * @param {string} [p.watermark] - icono grande decorativo (default: p.icon)
 * @param {string} [p.avatarSrc] - retrato real del profe (ej. assets/teachers/*),
 *   se pinta como medallon circular pequeno, NO como fondo
 * @param {string} p.title
 * @param {string} p.subtitle
 * @param {string} [p.badge] - insignia arriba a la derecha (ej. "NUEVO")
 * @param {string} [p.cta] - texto del boton fantasma (default "Empezar")
 * @param {boolean} [p.featured] - protagonista: mas ancha/alta, texto mas grande
 * @param {boolean} [p.done] - ya completada: check verde en la esquina
 * @param {string} [p.ariaLabel] - override del aria-label (default: title)
 */
export function activityCard({ href, onClick, grad, icon, watermark, avatarSrc, title, subtitle, badge, cta = "Empezar", featured, done, ariaLabel } = {}) {
  const locked = !href && !onClick;
  const avatarSize = featured ? "w-20 h-20 sm:w-28 sm:h-28" : "w-14 h-14 sm:w-16 sm:h-16";
  const layers = [
    el("div", { class: `absolute inset-0 bg-gradient-to-br ${grad}`, "aria-hidden": "true" }),
    // Brillo de vidrio (gloss) arriba-izquierda: mismo truco que hubCard, para
    // que el fondo nunca se sienta plano aunque no haya foto de por medio.
    el("div", { class: "absolute -top-1/4 -left-1/4 w-3/4 h-3/4 rounded-full bg-white/20 blur-2xl opacity-60", "aria-hidden": "true" }),
    el("span", {
      class: "absolute -right-4 -bottom-8 w-32 h-32 sm:w-48 sm:h-48 text-white/15 " +
        "group-hover:text-white/25 group-hover:scale-110 transition duration-300 rotate-[-10deg]",
      "aria-hidden": "true", html: watermark || icon,
    }),
    // Medallon del profe: CIRCULO pequeno (no fondo completo) flotando a la
    // derecha, con anillo + sombra + puntito verde de "en linea" (toque vivo).
    avatarSrc
      ? el("div", { class: "absolute right-4 sm:right-6 top-1/2 -translate-y-1/2" },
          el("div", { class: `relative ${avatarSize} rounded-full overflow-hidden ring-2 sm:ring-4 ring-white/30 shadow-xl bg-white/10` },
            portraitImg(avatarSrc)),
          !locked ? el("span", {
            class: "absolute bottom-0.5 right-0.5 w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-emerald-400 border-2 border-white/80 shadow",
            "aria-hidden": "true",
          }) : null)
      : null,
    el("div", { class: "card-sheen absolute inset-0", "aria-hidden": "true" }),
    el("div", { class: "absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-black/80 via-black/35 to-transparent", "aria-hidden": "true" }),
    badge
      ? el("span", { class: "absolute top-3 right-3 flex items-center gap-1 bg-black/35 backdrop-blur px-2 py-1 rounded-full" },
          el("span", { class: "w-3 h-3 text-amber-300", html: ICONS.star }),
          el("span", { class: "text-[10px] font-black tracking-widest text-white" }, badge))
      : null,
    locked
      ? el("span", { class: "absolute top-3 right-3 w-9 h-9 rounded-full bg-slate-950/70 backdrop-blur grid place-items-center text-slate-300", html: ICONS.lock })
      : null,
    done
      ? el("span", { class: "absolute top-3 left-3 w-7 h-7 rounded-full bg-emerald-500/90 text-white grid place-items-center shadow", html: ICONS.check })
      : null,
    el("div", {
      class: "relative h-full p-4 sm:p-5 lg:p-6 flex flex-col justify-between" +
        (avatarSrc ? " sm:pr-28 lg:pr-36" : ""),
    },
      el("span", {
        class: "w-10 h-10 sm:w-12 sm:h-12 grid place-items-center rounded-xl bg-white/20 backdrop-blur text-white shrink-0",
        html: icon,
      }),
      el("div", {},
        el("h3", {
          class: (featured ? "text-xl sm:text-2xl lg:text-3xl" : "text-sm sm:text-base lg:text-lg") +
            " font-black text-white leading-tight drop-shadow",
        }, title),
        el("p", {
          class: (featured ? "text-sm sm:text-base" : "text-[11px] sm:text-xs lg:text-sm") + " text-white/85 mt-1 leading-snug",
        }, subtitle),
        !locked
          ? el("div", {
              class: "mt-3 inline-flex items-center gap-1 text-white font-bold text-xs sm:text-sm " +
                "bg-white/15 backdrop-blur px-3 py-1.5 rounded-full group-hover:bg-white/25 transition",
            }, cta, el("span", { class: "w-3.5 h-3.5 -rotate-90", html: ICONS.chevron }))
          : null)),
  ];

  // Protagonista: altura FIJA y compacta (antes un aspect-ratio que en monitor
  // ocupaba casi toda la pantalla). Las secundarias siguen con aspect-ratio.
  const shape = featured ? "h-44 sm:h-40 lg:h-44" : "aspect-[4/3] sm:aspect-[16/11]";
  const cls =
    "group relative overflow-hidden rounded-3xl " + shape + " " +
    (locked ? cardFrameLocked() + " cursor-not-allowed " : cardFrame()) +
    "focus:outline focus:outline-2 focus:outline-white/70";

  if (locked) {
    return el("div", { class: cls, "aria-label": ariaLabel || (title + ": " + subtitle), "aria-disabled": "true" }, ...layers);
  }
  return href
    ? el("a", { href, class: cls, "aria-label": ariaLabel || title }, ...layers)
    : el("button", { type: "button", class: cls + " text-left w-full", onclick: onClick, "aria-label": ariaLabel || title }, ...layers);
}

/**
 * Tarjeta BANNER: una fila ANCHA de lado a lado (ocupa el 100% del ancho
 * disponible), para listas donde cada opcion merece su propia fila en vez de
 * compartirla con otras 2-3 en una cuadricula (pedido de Joshua, estilo Fit
 * Match: "Que quieres entrenar hoy" -- GIM/CrossFit, una debajo de otra).
 * Mismo lenguaje visual que activityCard (gradiente + gloss + sheen + marco
 * sticker), pero en formato horizontal bajo: icono a la izquierda, titulo +
 * subtitulo al centro, accion (o candado/check) a la derecha.
 * @param {object} p
 * @param {string} [p.href]
 * @param {function} [p.onClick]
 * @param {string} p.grad - gradiente Tailwind
 * @param {string} p.icon - icono (insignia a la izquierda)
 * @param {string} [p.watermark] - icono grande decorativo del borde derecho (default: p.icon)
 * @param {string} p.title
 * @param {string} p.subtitle
 * @param {string} [p.cta] - texto de la pastilla de accion (default "Empezar")
 * @param {boolean} [p.done] - ya completada: check verde en vez de la pastilla
 * @param {boolean} [p.locked] - inerte: candado, sin onClick/href
 * @param {string} [p.ariaLabel]
 */
export function activityBanner({ href, onClick, grad, icon, watermark, title, subtitle, cta = "Empezar", done, locked, ariaLabel } = {}) {
  const isLocked = locked || (!href && !onClick);
  const layers = [
    el("div", { class: `absolute inset-0 bg-gradient-to-r ${grad}`, "aria-hidden": "true" }),
    el("div", { class: "absolute -top-1/2 -left-10 w-1/2 h-[200%] bg-white/20 blur-2xl opacity-60", "aria-hidden": "true" }),
    // Ilustracion GRANDE en el borde derecho (pedido de Joshua: "una imagen
    // generica... en un borde, justo como en Fit Match"). En vez de una foto
    // de stock (riesgo de licencia + depende de internet + rompe el modo
    // offline de la PWA), se usa el MISMO icono de la competencia pero grande
    // y rotado, como marca de agua -- gratis, consistente en las 6 tarjetas,
    // y funciona sin red (mismo patron que activityCard, ver watermark ahi).
    el("span", {
      class: "absolute -right-3 -top-6 w-28 h-28 sm:w-36 sm:h-36 text-white/20 " +
        "group-hover:text-white/30 group-hover:scale-110 transition duration-300 rotate-[-12deg] pointer-events-none",
      "aria-hidden": "true", html: watermark || icon,
    }),
    el("div", { class: "card-sheen absolute inset-0", "aria-hidden": "true" }),
    el("div", {
      class: "relative h-full px-4 sm:px-6 flex items-center gap-3 sm:gap-4" + (isLocked ? " opacity-70" : ""),
    },
      el("span", {
        class: "w-11 h-11 sm:w-14 sm:h-14 grid place-items-center rounded-xl sm:rounded-2xl bg-white/20 backdrop-blur text-white shrink-0",
        html: icon,
      }),
      el("div", { class: "min-w-0 flex-1" },
        el("h3", { class: "text-white font-black text-sm sm:text-lg leading-tight drop-shadow truncate" }, title),
        // line-clamp-2 (no truncate de una linea): dentro de un carril la
        // tarjeta es mas angosta que "a todo el ancho" de antes, y subtitulos
        // largos ("Gramatica y estructuras", "Comprension de lectura") se
        // cortaban a la mitad ("Comprens..."). Pedido de Joshua: que se vean
        // completos y todas las tarjetas del mismo tamano.
        el("p", { class: "text-white/85 text-[11px] sm:text-sm mt-0.5 leading-snug line-clamp-2" }, subtitle)),
      done
        ? el("span", { class: "shrink-0 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-emerald-500/90 text-white grid place-items-center shadow", html: ICONS.check })
        : isLocked
          ? el("span", { class: "shrink-0 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-slate-950/60 grid place-items-center text-slate-300", html: ICONS.lock })
          : el("span", {
              class: "shrink-0 inline-flex items-center gap-1 text-white font-bold text-[11px] sm:text-sm " +
                "bg-white/15 backdrop-blur px-3 py-1.5 sm:py-2 rounded-full group-hover:bg-white/25 transition",
            }, cta, el("span", { class: "w-3 h-3 sm:w-3.5 sm:h-3.5 -rotate-90", html: ICONS.chevron }))),
  ];

  const cls =
    // Mas alta que antes (h-28 sm:h-32, no h-24 sm:h-28): le da sitio al
    // subtitulo para 2 lineas (line-clamp-2, ver arriba) en vez de cortarse.
    // "block": cuando la tarjeta es un <a> (href: bonos, examen), por defecto es
    // inline y el w-full/h-28 se ignoran -> la tarjeta colapsa. Los <button> ya
    // son bloque-ish, asi que esto no les cambia nada.
    "group relative block w-full overflow-hidden rounded-2xl sm:rounded-3xl h-28 sm:h-32 " +
    (isLocked ? cardFrameLocked() + " cursor-not-allowed " : cardFrame()) +
    "focus:outline focus:outline-2 focus:outline-white/70";

  if (isLocked) {
    return el("div", { class: cls, "aria-label": ariaLabel || (title + ": " + subtitle), "aria-disabled": "true" }, ...layers);
  }
  return href
    ? el("a", { href, class: cls, "aria-label": ariaLabel || title }, ...layers)
    : el("button", { type: "button", class: cls + " text-left", onclick: onClick, "aria-label": ariaLabel || title }, ...layers);
}

/** Cabecera de una subpantalla: icono + titulo + subtitulo. */
export function screenHeader({ icon, grad, title, subtitle } = {}) {
  return el("div", { class: "flex items-center gap-3 mb-5" },
    el("span", { class: `w-12 h-12 grid place-items-center rounded-2xl bg-gradient-to-br ${grad} text-white shrink-0`, html: icon }),
    el("div", {},
      el("h1", { class: "text-2xl font-black" }, title),
      subtitle ? el("p", { class: "text-slate-400 text-sm" }, subtitle) : null));
}

/** Boton "Inicio" para volver al hub desde cualquier subpantalla. */
export function backHome(colorCls = "text-indigo-300 hover:text-indigo-200") {
  return el("button", {
    type: "button",
    class: `mb-1 inline-flex items-center gap-1.5 font-semibold ${colorCls} ` +
      "focus:outline focus:outline-2 focus:outline-indigo-400 rounded",
    onclick: () => go("/student"),
  }, el("span", { class: "shrink-0", html: ARROW_LEFT }), "Inicio");
}
