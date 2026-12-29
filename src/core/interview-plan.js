/**
 * core/interview-plan.js — Prompt PURO del "Plan de preparacion de entrevista"
 * (pedido de Joshua: tomar el CV guardado para armar un plan, no solo
 * reforzar errores DESPUES -- esto es ANTES de la entrevista).
 *
 * Reusa el CV que el alumno ya guardo en "Busca empleo"
 * (student_profiles.cv_text, ver features/job-search.js) o el que pegue al
 * momento, junto con el puesto/empresa/seniority/detalles de la vacante que
 * ya llena en features/interview.js::renderSetup() -- cero campos nuevos que
 * el alumno tenga que repetir.
 *
 * Sin DOM, sin red: solo arma el texto que se manda a la IA (askBymax). La UI
 * y la llamada viven en features/interview.js (reusa buildResultBlock de
 * features/cv-coach.js para mostrar el resultado, mismo look que CV Coach).
 */

/**
 * @param {object} cfg
 * @param {string} cfg.role - puesto al que aplica
 * @param {string} [cfg.company]
 * @param {string} [cfg.seniority]
 * @param {string} [cfg.details] - descripcion de la vacante (si la pego)
 * @param {string} cfg.cvText - CV real del candidato (guardado o pegado)
 * @returns {string}
 */
export function buildInterviewPlanPrompt(cfg) {
  const { role, company, seniority, details, cvText } = cfg;
  return (
    "Actua como un coach experto de entrevistas de trabajo para hispanohablantes " +
    "que buscan empleo en ingles. Con el CV REAL del candidato (de abajo) y el puesto " +
    "al que aplica, arma un PLAN DE PREPARACION para su proxima entrevista. " +
    "Responde en ESPANOL (las preguntas o frases de ejemplo en ingles van entre comillas). " +
    "Sin markdown ni asteriscos. USA DATOS REALES del CV, no inventes experiencia que no tiene. " +
    "Responde EXACTAMENTE en este formato:\n\n" +
    "FORTALEZAS DE TU CV PARA ESTE PUESTO:\n" +
    "- <2 a 4 vinetas: logros o experiencia REAL del CV que mas pesan para este puesto>\n" +
    "PREGUNTAS PROBABLES:\n" +
    "- <4 a 6 preguntas en ingles que le pueden hacer, especificas al puesto y a SU CV>\n" +
    "HISTORIAS STAR SUGERIDAS:\n" +
    "- <2 a 3 logros reales del CV que puede convertir en una historia STAR (Situacion-Tarea-Accion-Resultado)>\n" +
    "TEMAS A REPASAR:\n" +
    "- <2 a 4 temas tecnicos o de vocabulario que conviene repasar antes>\n" +
    "UNA COSA A CUIDAR:\n" +
    "<1 frase: el punto mas debil a vigilar, segun el CV y el puesto>\n\n" +
    "Puesto:\n" + role +
    (company ? "\nEmpresa:\n" + company : "") +
    (seniority ? "\nSeniority:\n" + seniority : "") +
    (details ? "\nDescripcion de la vacante:\n" + details : "") +
    "\n\nCV del candidato:\n" + cvText
  );
}
