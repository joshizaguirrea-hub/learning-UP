/**
 * core/writing-brief.js -- el PEDIDO que recibe Megan al abrir un ejercicio de Writing.
 *
 * El texto viaja a la IA con un tope: TOPIC_MAX (700) menos lo que ocupa la
 * dificultad, que se suma al final (ver bymax-session.js). Por eso el ORDEN
 * importa: primero el ejercicio y su contexto (lo que no puede faltar), y las
 * reglas de comportamiento al final, las unicas que pueden recortarse.
 *
 * Antes las reglas (~600 caracteres) iban primero: el ejercicio llegaba cortado
 * o no llegaba, y Megan improvisaba con "I like to eat".
 */

// Tope para la base del pedido. La dificultad se suma despues y ocupa ~200-300
// caracteres: con 440 la base siempre entra en el tope de 700.
const TOPIC_BUDGET = 440;
const MAX_VOCAB = 4;

const RULES = "You are {TEACHER}. One task at a time, all text in {LANG}. " +
  "After each answer: praise, 'TIP:' lines, next task.";

/**
 * Arma el pedido de un ejercicio de escritura con IA.
 * @param {object} p
 * @param {object} p.item - { label, instr } del ejercicio (data/writing-exercises.js)
 * @param {string} p.title - titulo de la unidad
 * @param {string} p.level - nivel CEFR (B1...)
 * @param {string} p.teacher - nombre de la profe (Megan...)
 * @param {string} p.langEn - idioma meta en ingles (English, Portuguese...)
 * @param {Array<{term:string}>} [p.vocab] - vocabulario de la unidad
 * @returns {string}
 */
export function buildWritingTopic({ item, title, level, teacher, langEn, vocab = [] }) {
  const words = vocab.slice(0, MAX_VOCAB).map((v) => v.term).join(", ");
  const exercise = `EXERCISE: ${item.label}. ${item.instr}`;
  const context = `UNIT: "${title}" (${level}).` + (words ? ` Vocabulary: ${words}.` : "");
  const head = `${exercise}\n${context}\n`;
  const rules = RULES.replaceAll("{LANG}", langEn).replaceAll("{TEACHER}", teacher);
  return head + rules.slice(0, Math.max(0, TOPIC_BUDGET - head.length));
}
