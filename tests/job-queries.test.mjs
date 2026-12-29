/**
 * tests/job-queries.test.mjs — Pruebas del motor "Recomiendame vacantes".
 * Correr con:  node tests/job-queries.test.mjs
 */
import assert from "node:assert/strict";
import { countryFromText, parseJobQueries, buildJobQueriesPrompt, MAX_QUERIES }
  from "../src/core/job-queries.js";

let passed = 0;
function test(name, fn) { fn(); passed++; console.log(`  ok - ${name}`); }

test("countryFromText reconoce Costa Rica y otros paises de LatAm", () => {
  assert.equal(countryFromText("San Jose, Costa Rica"), "cr");
  assert.equal(countryFromText("Ciudad de Mexico, México"), "mx");
  assert.equal(countryFromText("Bogota, Colombia"), "co");
});

test("countryFromText cae en 'us' cuando no reconoce el pais o la ubicacion esta vacia", () => {
  assert.equal(countryFromText(""), "us");
  assert.equal(countryFromText("Remoto global"), "us");
  assert.equal(countryFromText("Estados Unidos"), "us");
});

test("parseJobQueries lee dos busquedas con puesto, ubicacion y modalidad", () => {
  const answer = [
    "BUSQUEDA 1: Talent Acquisition Specialist | San Jose, Costa Rica | hybrid",
    "BUSQUEDA 2: HR Recruiter | | remote",
  ].join("\n");
  assert.deepEqual(parseJobQueries(answer), [
    { role: "Talent Acquisition Specialist", location: "San Jose, Costa Rica", modality: "hybrid" },
    { role: "HR Recruiter", location: "", modality: "remote" },
  ]);
});

test("parseJobQueries nunca devuelve mas de MAX_QUERIES busquedas", () => {
  const answer = "BUSQUEDA 1: A\nBUSQUEDA 2: B\nBUSQUEDA 3: C";
  assert.equal(parseJobQueries(answer).length, MAX_QUERIES);
});

test("parseJobQueries descarta modalidades raras y lineas sin puesto", () => {
  const answer = "BUSQUEDA 1: Recruiter | | tiempo-completo\nBUSQUEDA 2: | Lima | remote";
  assert.deepEqual(parseJobQueries(answer), [{ role: "Recruiter", location: "", modality: "" }]);
});

test("parseJobQueries devuelve lista vacia si la IA no respeta el formato", () => {
  assert.deepEqual(parseJobQueries("Lo siento, no puedo ayudar con eso."), []);
  assert.deepEqual(parseJobQueries(""), []);
});

test("buildJobQueriesPrompt incluye el CV recortado", () => {
  const prompt = buildJobQueriesPrompt({ cvText: "  Ana, Data Analyst  " });
  assert.equal(prompt, "CV / PERFIL DEL CANDIDATO:\nAna, Data Analyst");
});

console.log(`\n${passed} pruebas OK`);
