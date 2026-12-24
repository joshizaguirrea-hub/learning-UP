/**
 * tests/interview-log.test.mjs — Pruebas del historial de entrevistas y del
 * material de refuerzo que retoma Mathias (lastCoachMaterial).
 * Correr con:  node tests/interview-log.test.mjs
 */
import assert from "node:assert/strict";

// Shim minimo de localStorage (no hay en Node).
const _mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (_mem.has(k) ? _mem.get(k) : null),
  setItem: (k, v) => { _mem.set(k, String(v)); },
  removeItem: (k) => { _mem.delete(k); },
};

const { recordInterview, getInterviewLog, lastCoachMaterial, lastImprovements } =
  await import("../src/core/interview-log.js");

let passed = 0;
function test(name, fn) { fn(); passed++; console.log(`  ok - ${name}`); }

test("recordInterview guarda errors y vocabSuggested en la sesion", () => {
  const { log } = recordInterview("u1", {
    role: "Data Analyst", company: "Acme", score: 55,
    areas: [{ key: "GRAMATICA", label: "Gramatica", grad: "x", value: 40 }],
    improvements: "Cuidar el pasado simple.",
    errors: [{ wrong: "I go yesterday", right: "I went yesterday", why: "pasado simple" }],
    vocabSuggested: [{ word: "accomplish", note: "lograr" }],
  });
  assert.equal(log.sessions[0].errors.length, 1);
  assert.equal(log.sessions[0].vocabSuggested[0].word, "accomplish");
});

test("lastCoachMaterial devuelve areas flojas (<70), errores y vocab de la ultima entrevista", () => {
  recordInterview("u2", {
    role: "QA Tester", company: "",
    score: 60,
    areas: [
      { key: "GRAMATICA", label: "Gramatica", grad: "x", value: 40 },
      { key: "FLUIDEZ", label: "Fluidez", grad: "x", value: 85 },
    ],
    improvements: "Practicar tiempos verbales.",
    errors: [{ wrong: "She go", right: "She goes", why: "tercera persona" }],
    vocabSuggested: [{ word: "deadline", note: "fecha limite" }],
  });
  const material = lastCoachMaterial("u2");
  assert.ok(material);
  assert.equal(material.role, "QA Tester");
  assert.equal(material.weakAreas.length, 1);
  assert.equal(material.weakAreas[0].label, "Gramatica");
  assert.equal(material.errors[0].wrong, "She go");
  assert.equal(material.vocabSuggested[0].word, "deadline");
});

test("lastCoachMaterial devuelve null si nunca hubo entrevista", () => {
  assert.equal(lastCoachMaterial("usuario-nuevo-sin-historial"), null);
});

test("lastCoachMaterial devuelve null si la ultima entrevista no dejo nada que reforzar", () => {
  recordInterview("u3", {
    role: "PM", score: 95,
    areas: [{ key: "GRAMATICA", label: "Gramatica", grad: "x", value: 95 }],
    improvements: "", errors: [], vocabSuggested: [],
  });
  assert.equal(lastCoachMaterial("u3"), null);
});

test("recordInterview sin errors/vocabSuggested no rompe (compat con llamadas viejas)", () => {
  const { log } = recordInterview("u4", { role: "Dev", score: 70 });
  assert.deepEqual(log.sessions[0].errors, []);
  assert.deepEqual(log.sessions[0].vocabSuggested, []);
});

test("lastImprovements sigue funcionando igual que antes (no se rompio nada)", () => {
  recordInterview("u5", { role: "Dev", score: 70, improvements: "Habla mas lento." });
  assert.equal(lastImprovements("u5"), "Habla mas lento.");
});

console.log(`\n${passed} pruebas en verde.`);
