/**
 * tests/pii-redact.test.mjs — Pruebas de la redaccion de datos de contacto.
 * Correr con:  node tests/pii-redact.test.mjs
 */
import assert from "node:assert/strict";
import { redactContactInfo } from "../src/core/pii-redact.js";

let passed = 0;
function test(name, fn) { fn(); passed++; console.log(`  ok - ${name}`); }

test("oculta correos", () => {
  assert.equal(redactContactInfo("Escribeme a maria.sibaja@gmail.com hoy"), "Escribeme a [correo] hoy");
});

test("oculta telefonos de Costa Rica y con codigo de pais", () => {
  assert.equal(redactContactInfo("Tel: 8888-7777"), "Tel: [telefono]");
  assert.equal(redactContactInfo("WhatsApp +506 2222 3333"), "WhatsApp [telefono]");
  assert.equal(redactContactInfo("+1 (555) 123 4567"), "[telefono]");
});

test("oculta enlaces de LinkedIn, GitHub y sitios personales", () => {
  assert.equal(redactContactInfo("LinkedIn: linkedin.com/in/maria-sibaja"), "LinkedIn: [enlace]");
  assert.equal(redactContactInfo("https://github.com/maria"), "[enlace]");
  assert.equal(redactContactInfo("Portafolio www.mariasibaja.com"), "Portafolio [enlace]");
});

test("NO toca rangos de anios ni fechas de experiencia", () => {
  const cv = "Recruiter, Amazon, San Jose 2019 - 2022. Supervisor 2022-2023.";
  assert.equal(redactContactInfo(cv), cv);
});

test("NO toca cifras cortas como metricas", () => {
  const cv = "Reduje el time-to-fill en 35% y contrate 120 personas.";
  assert.equal(redactContactInfo(cv), cv);
});

test("texto vacio o nulo devuelve cadena vacia", () => {
  assert.equal(redactContactInfo(""), "");
  assert.equal(redactContactInfo(null), "");
});

console.log(`\n${passed} pruebas OK`);
