/**
 * tests/contact-extract.test.mjs — Pruebas de la extraccion de contacto del CV.
 * Correr con:  node tests/contact-extract.test.mjs
 */
import assert from "node:assert/strict";
import { extractEmail, extractPhone, extractAddress, extractContactInfo, hasAnyContactInfo }
  from "../src/core/contact-extract.js";

let passed = 0;
function test(name, fn) { fn(); passed++; console.log(`  ok - ${name}`); }

const CV_TIPICO = `Ana Garcia
Data Analyst
ana.garcia@example.com | +52 55 1234 5678
Calle Reforma 123, Col. Centro, CDMX, CP 06000

PROFESSIONAL SUMMARY
Analista de datos con 3 anios de experiencia...`;

test("extractEmail encuentra el correo del encabezado", () => {
  assert.equal(extractEmail(CV_TIPICO), "ana.garcia@example.com");
});

test("extractPhone encuentra un telefono con 7-15 digitos", () => {
  assert.equal(extractPhone(CV_TIPICO), "+52 55 1234 5678");
});

test("extractAddress encuentra la linea con palabras de direccion", () => {
  assert.equal(extractAddress(CV_TIPICO), "Calle Reforma 123, Col. Centro, CDMX, CP 06000");
});

test("extractContactInfo junta los 3 campos", () => {
  const info = extractContactInfo(CV_TIPICO);
  assert.deepEqual(info, {
    email: "ana.garcia@example.com",
    phone: "+52 55 1234 5678",
    address: "Calle Reforma 123, Col. Centro, CDMX, CP 06000",
  });
});

test("CV sin datos de contacto devuelve strings vacios", () => {
  const info = extractContactInfo("PROFESSIONAL SUMMARY\nSolo texto, sin contacto.");
  assert.deepEqual(info, { email: "", phone: "", address: "" });
  assert.equal(hasAnyContactInfo(info), false);
});

test("hasAnyContactInfo es true con un solo dato encontrado", () => {
  assert.equal(hasAnyContactInfo({ email: "a@b.com", phone: "", address: "" }), true);
});

test("no revienta con texto vacio o undefined", () => {
  assert.deepEqual(extractContactInfo(""), { email: "", phone: "", address: "" });
  assert.deepEqual(extractContactInfo(undefined), { email: "", phone: "", address: "" });
});

test("no confunde un numero corto (ej. un anio) con telefono", () => {
  assert.equal(extractPhone("Experiencia desde 2020 a 2023, sin telefono aqui."), "");
});

console.log(`\n${passed} pruebas en verde.`);
