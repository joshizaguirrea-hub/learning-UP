/**
 * tests/writing-score.test.mjs — Pruebas del Writing Score (mismo patron que
 * core/speaking-score.js, ver tests manuales equivalentes si existieran).
 * Correr con:  node tests/writing-score.test.mjs
 */
import assert from "node:assert/strict";

const _mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (_mem.has(k) ? _mem.get(k) : null),
  setItem: (k, v) => { _mem.set(k, String(v)); },
  removeItem: (k) => { _mem.delete(k); },
};

const { getWritingScore, recordWritingScore } = await import("../src/core/writing-score.js");

let passed = 0;
function test(name, fn) { fn(); passed++; console.log(`  ok - ${name}`); }

test("getWritingScore devuelve estado base sin sesiones previas", () => {
  assert.deepEqual(getWritingScore("nuevo"), { best: 0, avg: 0, sessions: 0, last: 0, lastAt: null });
});

test("recordWritingScore guarda best/avg/sessions correctamente", () => {
  let r = recordWritingScore("u1", 60);
  assert.equal(r.best, 60); assert.equal(r.avg, 60); assert.equal(r.sessions, 1);
  r = recordWritingScore("u1", 80);
  assert.equal(r.best, 80); assert.equal(r.avg, 70); assert.equal(r.sessions, 2);
  r = recordWritingScore("u1", 40);
  assert.equal(r.best, 80); assert.equal(r.sessions, 3);
});

test("recorta valores fuera de 0-100", () => {
  const r = recordWritingScore("u2", 150);
  assert.equal(r.best, 100);
});

test("usuarios distintos no se mezclan", () => {
  recordWritingScore("ua", 90);
  recordWritingScore("ub", 10);
  assert.equal(getWritingScore("ua").best, 90);
  assert.equal(getWritingScore("ub").best, 10);
});

console.log(`\n${passed} pruebas en verde.`);
