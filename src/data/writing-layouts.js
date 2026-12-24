/**
 * data/writing-layouts.js -- COMO SE VE cada ejercicio de Writing con IA.
 *
 * Cada tipo elige UNA forma de lienzo (`shell`) y sus propios campos y pistas.
 * Datos puros (cero DOM): features/writing-canvas.js los pinta.
 *
 *   shell:
 *     "document" -> papel: campos arriba (Para/Asunto...), pistas debajo.
 *     "note"     -> nota corta: consigna y pistas en pastillas, caja compacta.
 *     "story"    -> escena o libro: consigna grande, caja alta para escribir.
 *     "essay"    -> secciones numeradas, para ir de la introduccion a la conclusion.
 *     "split"    -> texto fuente a la izquierda, TU respuesta a la derecha.
 *     "stack"    -> el lienzo de siempre (ejercicios guiados paso a paso).
 *
 *   fields: se llenan ANTES del texto libre y viajan juntos a Megan.
 *     type "text" | "date" | "stars"
 *   guide: pistas visibles mientras escribes.
 */
export const WRITING_LAYOUTS = {
  letter: {
    shell: "document",
    fields: [
      { key: "para", label: "Para", type: "text", placeholder: "ej. recursos.humanos@empresa.com" },
      { key: "asunto", label: "Asunto", type: "text", placeholder: "ej. Solicitud de vacaciones" },
    ],
    guide: ["Saludo", "Motivo", "Cierre", "Firma"],
  },
  message: {
    shell: "note",
    fields: [],
    guide: ["Saludo breve", "1-3 frases", "Despedida"],
  },
  review: {
    shell: "note",
    fields: [
      { key: "estrellas", label: "Calificaci\u00f3n", type: "stars" },
      { key: "titulo", label: "T\u00edtulo", type: "text", placeholder: "ej. Muy recomendable" },
    ],
    guide: ["Qu\u00e9 es", "Tu opini\u00f3n", "Recomendaci\u00f3n"],
  },
  cover: {
    shell: "document",
    fields: [
      { key: "puesto", label: "Puesto", type: "text", placeholder: "ej. Customer Service Associate" },
      { key: "empresa", label: "Empresa", type: "text", placeholder: "ej. Walmart" },
    ],
    guide: ["Qui\u00e9n eres", "Por qu\u00e9 este puesto", "Qu\u00e9 aportas", "Cierre"],
  },
  form: {
    shell: "document",
    fields: [],
    guide: ["Lee cada campo", "Frases completas", "Revisa antes de enviar"],
  },
  journal: {
    shell: "note",
    fields: [{ key: "fecha", label: "Fecha", type: "date" }],
    guide: ["Qu\u00e9 pas\u00f3", "C\u00f3mo te sentiste", "Qu\u00e9 har\u00e1s ma\u00f1ana"],
  },
  scene: {
    shell: "story",
    fields: [],
    guide: ["Lugar y hora", "Personajes", "Qu\u00e9 pasa"],
  },
  story: {
    shell: "story",
    fields: [],
    guide: ["Inicio", "Conflicto", "Final"],
  },
  essay: {
    shell: "essay",
    fields: [],
    guide: ["Introducci\u00f3n", "Argumento 1", "Argumento 2", "Conclusi\u00f3n"],
  },
  report: {
    shell: "document",
    fields: [],
    guide: ["Introducci\u00f3n", "Hallazgos", "Recomendaci\u00f3n"],
  },
  summary: {
    shell: "split",
    fields: [],
    guide: ["Idea principal", "Ideas clave", "Con tus palabras"],
  },
  compare: {
    shell: "split",
    fields: [],
    guide: ["Semejanzas", "Diferencias", "Conclusi\u00f3n"],
  },
  errors: {
    shell: "split",
    fields: [],
    guide: ["Corrige cada error", "Frases completas"],
  },
  paraphrase: {
    shell: "split",
    fields: [],
    guide: ["Mismo significado", "Otras palabras"],
  },
};

export const DEFAULT_LAYOUT = { shell: "stack", fields: [], guide: [] };

/** Forma del lienzo para un id de layout (desconocido -> el lienzo de siempre). */
export function layoutFor(id) {
  return WRITING_LAYOUTS[id] || DEFAULT_LAYOUT;
}
