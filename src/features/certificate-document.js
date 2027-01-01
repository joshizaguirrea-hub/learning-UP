/**
 * features/certificate-document.js — Genera el CERTIFICADO DE NIVEL imprimible.
 *
 * Mismo patron que features/cv-document.js (printCv): SIN LIBRERIAS de PDF.
 * Un iframe oculto con su propio HTML+CSS, luego window.print() -- el
 * usuario elige "Guardar como PDF" en el dialogo nativo del navegador y
 * tiene su documento. Pesa cero, funciona offline, cero dependencias nuevas
 * (ver docstring de cv-document.js para la justificacion completa).
 *
 * HONESTIDAD (pedido explicito, ver docs/DECISIONS.md): el certificado
 * incluye el promedio real de examenes (no un numero inventado -- si no hay
 * puntajes numericos, esa linea simplemente no aparece) y un aviso claro de
 * que NO es un examen de certificacion internacional oficial (Cambridge,
 * TOEFL, IELTS...). Nunca se promete mas de lo que es.
 */
import { el } from "../ui/dom.js";
import { CEFR_INFO } from "../data/cefr.js";
import { languageName } from "../data/languages.js";

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

const ESTILOS = `
  @page { size: landscape; margin: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Georgia, "Times New Roman", serif; background: #f4f1e9; }
  .cert {
    width: 100vw; height: 100vh; padding: 28px;
    display: flex; align-items: center; justify-content: center;
  }
  .frame {
    width: 100%; height: 100%; max-width: 980px;
    border: 3px solid #3730a3; outline: 1px solid #3730a3; outline-offset: -10px;
    border-radius: 6px; padding: 48px 64px;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    text-align: center; background: #fffdf7;
  }
  .brand { font-family: Arial, sans-serif; font-size: 13px; letter-spacing: 4px;
    text-transform: uppercase; color: #6d28d9; font-weight: bold; }
  .title { font-size: 34px; color: #1e1b4b; margin: 14px 0 6px; letter-spacing: 2px; }
  .sub { font-family: Arial, sans-serif; font-size: 13px; color: #6b7280; margin-bottom: 26px; }
  .name { font-size: 30px; color: #3730a3; margin: 10px 0; border-bottom: 1px solid #c7d2fe;
    display: inline-block; padding: 0 12px 6px; }
  .text { font-family: Arial, sans-serif; font-size: 15px; color: #374151; line-height: 1.6;
    max-width: 620px; margin: 10px 0; }
  .level { font-family: Arial, sans-serif; font-size: 17px; font-weight: bold; color: #1e1b4b; }
  .score { font-family: Arial, sans-serif; font-size: 14px; color: #065f46; margin-top: 4px; }
  .footer { display: flex; justify-content: space-between; width: 100%; max-width: 620px;
    margin-top: 36px; font-family: Arial, sans-serif; font-size: 11px; color: #9ca3af; }
  .disclaimer { font-family: Arial, sans-serif; font-size: 10px; color: #9ca3af;
    margin-top: 18px; max-width: 620px; line-height: 1.5; }
`;

function fmtDate(iso) {
  try {
    return new Date(iso || Date.now()).toLocaleDateString("es-MX", {
      day: "numeric", month: "long", year: "numeric",
    });
  } catch {
    return "";
  }
}

/** Codigo corto y legible del certificado (no es un hash criptografico; solo
 * evita que dos certificados distintos se vean identicos). */
function certCode(lang, level, iso) {
  const day = (iso || "").replace(/-/g, "").slice(0, 8) || "00000000";
  return `LU-${lang.toUpperCase()}-${level}-${day}`;
}

/**
 * Arma el HTML completo del certificado.
 * @param {{studentName: string, lang: string, level: string, avgScore: number|null,
 *   completedAt: string|null}} data
 */
export function certificateToHtml(data) {
  const { studentName, lang, level, avgScore, completedAt } = data;
  const info = CEFR_INFO[level] || {};
  const dateTxt = fmtDate(completedAt);
  const code = certCode(lang, level, completedAt);

  return `<!DOCTYPE html><html><head><meta charset="utf-8">` +
    `<title>Certificado ${esc(level)} - ${esc(studentName)}</title><style>${ESTILOS}</style></head>` +
    `<body><div class="cert"><div class="frame">` +
    `<p class="brand">Learning UP</p>` +
    `<h1 class="title">Certificado de Nivel</h1>` +
    `<p class="sub">Marco Com\u00fan Europeo de Referencia para las Lenguas (MCER)</p>` +
    `<p class="text">Se certifica que</p>` +
    `<p class="name">${esc(studentName)}</p>` +
    `<p class="text">ha completado satisfactoriamente el nivel</p>` +
    `<p class="level">${esc(level)} \u00b7 ${esc(info.label || "")} de ${esc(languageName(lang))}</p>` +
    (typeof avgScore === "number"
      ? `<p class="score">Promedio de ex\u00e1menes del nivel: ${avgScore}%</p>`
      : "") +
    `<div class="footer"><span>${esc(dateTxt)}</span><span>${esc(code)}</span></div>` +
    `<p class="disclaimer">Este certificado refleja el progreso del alumno dentro de Learning UP ` +
    `y no es un examen de certificaci\u00f3n internacional oficial (como Cambridge, TOEFL o IELTS).</p>` +
    `</div></div></body></html>`;
}

/**
 * Abre el dialogo de impresion con el certificado maquetado.
 * El usuario elige "Guardar como PDF" y tiene su documento.
 * @param {object} data - ver certificateToHtml()
 */
export function printCertificate(data) {
  // iframe oculto en vez de window.open(): los bloqueadores de popups matan
  // las ventanas nuevas sin avisar (mismo patron que cv-document.js).
  const marco = el("iframe", {
    style: "position:fixed;right:0;bottom:0;width:0;height:0;border:0;",
    "aria-hidden": "true",
  });
  document.body.appendChild(marco);

  const doc = marco.contentDocument;
  doc.open();
  doc.write(certificateToHtml(data));
  doc.close();

  marco.onload = () => {
    marco.contentWindow.focus();
    marco.contentWindow.print();
    setTimeout(() => marco.remove(), 1000);
  };
}
