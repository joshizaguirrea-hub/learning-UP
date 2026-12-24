/**
 * features/writing-canvas.js -- ARMA el lienzo de un ejercicio de Writing segun
 * su forma (data/writing-layouts.js). Presentacion pura: no habla con la IA.
 *
 * bymax-session.js le pasa sus piezas (consigna, chat, botones, caja de texto)
 * y recibe el orden final. Asi cada tipo se ve distinto sin copiar la sesion:
 *   - document: campos arriba (Para/Asunto), pistas antes de escribir.
 *   - note:     consigna + pistas en pastillas, caja compacta.
 *   - story:    consigna tipo libro, caja alta.
 *   - essay:    pasos numerados primero (mapa de la redaccion).
 *   - split:    texto fuente a la izquierda, tu respuesta a la derecha.
 *   - stack:    el lienzo de siempre.
 */
import { el } from "../ui/dom.js";
import { layoutFor } from "../data/writing-layouts.js";

const FIELD_CLS = "w-full rounded-xl bg-slate-800 border border-slate-600 text-slate-100 px-3 py-2 text-sm " +
  "placeholder:text-slate-400 focus:outline focus:outline-2 focus:outline-emerald-500";
const PILL_CLS = "text-xs font-semibold px-3 py-1.5 rounded-full bg-slate-800 border border-slate-600 text-slate-200";
const STAR_BASE = "text-3xl leading-none px-0.5 rounded transition hover:scale-110 " +
  "focus:outline focus:outline-2 focus:outline-emerald-500";

// Color de la tarjeta de consigna segun la forma (cada una se distingue de un vistazo).
const TASK_CLS = {
  document: "border-emerald-500/30 bg-emerald-500/5",
  note: "border-sky-500/40 bg-sky-500/5",
  story: "border-amber-500/40 bg-amber-500/5",
  essay: "border-indigo-500/40 bg-indigo-500/5",
  split: "border-emerald-500/30 bg-emerald-500/5",
  stack: "border-emerald-500/30 bg-emerald-500/5",
};

// Orden de las secciones de abajo hacia arriba (las claves son las piezas de sesion).
const ORDER = {
  document: ["top", "task", "log", "actions", "guide", "composer", "footer"],
  note: ["task", "guide", "log", "actions", "composer", "footer"],
  story: ["task", "log", "actions", "guide", "composer", "footer"],
  essay: ["guide", "task", "log", "actions", "composer", "footer"],
  stack: ["task", "log", "actions", "guide", "composer", "footer"],
};

/** "0 palabras" / "1 palabra" / "12 palabras" -> contador en vivo. */
function countLabel(text) {
  const n = String(text).trim() ? String(text).trim().split(/\s+/).length : 0;
  return `${n} ${n === 1 ? "palabra" : "palabras"}`;
}

function wrapField(label, control) {
  return el("label", { class: "flex flex-col gap-1 min-w-0" },
    el("span", { class: "text-xs font-bold uppercase tracking-wide text-slate-400" }, label),
    control);
}

/** Calificacion de 1 a 5 estrellas (toca la misma para quitarla). */
function starsField(field) {
  let value = 0;
  const paint = () => stars.forEach((b, i) => {
    const on = i < value;
    b.textContent = on ? "\u2605" : "\u2606";
    b.className = STAR_BASE + " " + (on ? "text-amber-600" : "text-slate-500");
    b.setAttribute("aria-pressed", String(i + 1 === value));
  });
  const stars = [1, 2, 3, 4, 5].map((n) => el("button", {
    type: "button", "aria-label": `${n} de 5 estrellas`, "aria-pressed": "false",
    onclick: () => { value = value === n ? 0 : n; paint(); },
  }, "\u2606"));
  paint();
  return {
    label: field.label,
    node: el("div", { role: "group", "aria-label": field.label, class: "flex flex-col gap-1" },
      el("span", { class: "text-xs font-bold uppercase tracking-wide text-slate-400" }, field.label),
      el("div", { class: "flex gap-1" }, ...stars)),
    read: () => (value ? "\u2605".repeat(value) + "\u2606".repeat(5 - value) + ` (${value}/5)` : ""),
  };
}

function buildField(field) {
  if (field.type === "stars") return starsField(field);
  const control = el("input", {
    type: field.type === "date" ? "date" : "text",
    placeholder: field.placeholder || "",
    maxlength: "120", autocomplete: "off",
    class: FIELD_CLS,
  });
  return {
    label: field.label,
    node: wrapField(field.label, control),
    read: () => control.value.trim(),
  };
}

function guideNode(steps, shell) {
  if (!steps.length) return null;
  const numbered = shell === "essay";
  return el("ol", { class: "flex flex-wrap gap-2 list-none p-0 m-0 mt-2", "aria-label": "Pasos sugeridos" },
    ...steps.map((step, i) => el("li", { class: PILL_CLS }, numbered ? `${i + 1}. ${step}` : step)));
}

/**
 * Arma el lienzo de una forma. Devuelve las piezas nuevas y el orden final:
 *   canvas.arrange({ taskSlot, logPane, actionRow, composerRow }) -> hijos del card
 *   canvas.compose(typed) -> texto a enviar (campos + lo que escribiste)
 *   canvas.setText(text)  -> actualiza el contador de palabras
 * @param {string} [layoutId] - id de WRITING_LAYOUTS (desconocido -> stack)
 */
export function buildWritingCanvas(layoutId) {
  const layout = layoutFor(layoutId);
  const fields = layout.fields.map(buildField);
  const top = fields.length ? el("div", { class: "grid sm:grid-cols-2 gap-3 mb-3" }, ...fields.map((f) => f.node)) : null;
  const guide = guideNode(layout.guide, layout.shell);
  const counter = el("span", { class: "text-xs text-slate-400", "aria-live": "polite" }, "0 palabras");
  const footer = el("div", { class: "mt-1 flex justify-between gap-2 flex-wrap" },
    el("span", { class: "text-[11px] text-slate-500" }, "Enter env\u00eda \u00b7 Shift+Enter hace un salto de l\u00ednea"),
    counter);
  const shell = ORDER[layout.shell] ? layout.shell : "stack";

  return {
    taskClass: TASK_CLS[layout.shell] || TASK_CLS.stack,
    inputClass: layout.shell === "story" || layout.shell === "essay" ? "min-h-[11rem]" : "min-h-[6.5rem]",

    setText(text) { counter.textContent = countLabel(text); },

    /** Une los campos (\"Para: ...\") con lo escrito. Vacio si no escribiste nada. */
    compose(typed) {
      const body = String(typed).trim();
      if (!body) return "";
      const head = fields.map((f) => [f.label, f.read()]).filter(([, v]) => v).map(([l, v]) => `${l}: ${v}`);
      return head.length ? head.join("\n") + "\n\n" + body : body;
    },

    arrange({ taskSlot, logPane, actionRow, composerRow }) {
      const sections = { top, task: taskSlot, log: logPane, actions: actionRow, guide, composer: composerRow, footer };
      if (layout.shell === "split") {
        // Dos columnas: fuente a la izquierda, tu respuesta a la derecha.
        return [top, el("div", { class: "grid lg:grid-cols-2 gap-4 flex-1 min-h-0" },
          el("div", { class: "min-h-0 overflow-y-auto" }, taskSlot),
          el("div", { class: "flex flex-col min-h-0 min-w-0" }, logPane, actionRow, guide, composerRow, footer))];
      }
      return ORDER[shell].map((key) => sections[key]);
    },
  };
}
