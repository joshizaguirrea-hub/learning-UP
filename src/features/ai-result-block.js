/**
 * features/ai-result-block.js — Bloque de resultado generado por la IA
 * (copiar + descargar texto + descargar como documento PDF/Word si se puede
 * estructurar como CV).
 *
 * EXTRAIDO de features/cv-coach.js para que otros features (interview.js,
 * cv-save-guide.js) lo reusen sin crear un ciclo de imports: si
 * cv-save-guide.js necesita esto Y cv-coach.js necesita algo de
 * cv-save-guide.js, ninguno de los dos puede depender del otro para esto.
 * Un solo punto de verdad para "como mostramos texto generado por la IA".
 */
import { el } from "../ui/dom.js";
import { ICONS } from "../ui/icons.js";
import { parseCv, printCv, downloadCvDoc } from "./cv-document.js";

/** Quita markdown (negritas, asteriscos, encabezados) -- la IA a veces los mete aunque se le pida que no. */
export function stripMd(t) { return String(t).replace(/\*\*/g, "").replace(/[*_`]/g, "").replace(/^#+\s*/gm, ""); }

/**
 * Botones que entregan el texto como DOCUMENTO, no como texto suelto.
 *
 * Antes la unica salida era un .txt. Nadie manda un .txt a un reclutador: el
 * usuario tenia que copiarlo a Word y maquetarlo, que es justo el trabajo que
 * venia a ahorrarse. Ahora puede imprimir a PDF o bajar un .doc editable.
 *
 * Si el parser no reconoce la estructura (ej. no es un CV, es un plan de
 * entrevista), estos botones NO se pintan y queda el texto plano de siempre:
 * mejor una salida menos que un PDF roto.
 */
function documentButtons(text) {
  let cv;
  try {
    cv = parseCv(text);
  } catch (e) {
    console.warn("[cv] no pude estructurar el texto:", e);
    return [];
  }
  if (!cv.secciones.length) return [];

  const pdfBtn = el("button", { type: "button",
    class: "inline-flex items-center gap-2 bg-gradient-to-r from-emerald-500 to-teal-600 " +
      "text-white font-semibold px-4 py-2 rounded-xl hover:brightness-110 " +
      "focus:outline focus:outline-2 focus:outline-emerald-300",
    onclick: () => printCv(cv) },
    el("span", { class: "w-5 h-5", html: ICONS.download || ICONS.check }),
    el("span", {}, "Guardar PDF"));

  const docBtn = el("button", { type: "button",
    class: "inline-flex items-center gap-2 border border-sky-500/40 bg-sky-500/10 " +
      "text-sky-200 px-3 py-2 rounded-xl hover:bg-sky-500/20",
    onclick: () => {
      downloadCvDoc(cv);
      docBtn.lastChild.textContent = "Descargado!";
      setTimeout(() => (docBtn.lastChild.textContent = "Word (.doc)"), 1500);
    } },
    el("span", { class: "w-5 h-5", html: ICONS.download || ICONS.check }),
    el("span", {}, "Word (.doc)"));

  return [pdfBtn, docBtn];
}

/** Bloque de resultado (copiar + descargar + texto), reutilizado en varios features. */
export function buildResultBlock(text) {
  const pre = el("div", { class: "rounded-2xl bg-slate-950/60 border border-slate-800 p-4 whitespace-pre-wrap text-slate-100 text-sm leading-relaxed" }, text);
  const copyBtn = el("button", { type: "button",
    class: "inline-flex items-center gap-2 border border-indigo-500/40 bg-indigo-500/10 text-indigo-200 px-3 py-2 rounded-xl hover:bg-indigo-500/20",
    onclick: async () => {
      try { await navigator.clipboard.writeText(text); copyBtn.lastChild.textContent = "Copiado!"; setTimeout(() => (copyBtn.lastChild.textContent = "Copiar"), 1500); }
      catch { copyBtn.lastChild.textContent = "No se pudo"; }
    } },
    el("span", { class: "w-5 h-5", html: ICONS.check }), el("span", {}, "Copiar"));
  const dlBtn = el("button", { type: "button",
    class: "inline-flex items-center gap-2 border border-slate-600 bg-slate-700/30 text-slate-300 px-3 py-2 rounded-xl hover:bg-slate-700/50",
    onclick: () => {
      // Descarga efimera: genera el .txt en el navegador; el texto nunca sale del equipo.
      const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = el("a", { href: url, download: "CV_Learning_UP.txt" });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      dlBtn.lastChild.textContent = "Descargado!"; setTimeout(() => (dlBtn.lastChild.textContent = "Texto plano"), 1500);
    } },
    el("span", { class: "w-5 h-5", html: ICONS.download || ICONS.check }), el("span", {}, "Texto plano"));

  return el("div", { class: "space-y-2" },
    el("div", { class: "flex flex-wrap justify-end gap-2" },
      ...documentButtons(text), dlBtn, copyBtn), pre);
}
