/**
 * tests/kana-lab.test.mjs — Pruebas del laboratorio de Escritura (kana).
 * GENERALIZADO (Fase 2, katakana): el motor de core/kana-lab.js ahora recibe
 * el catalogo como parametro, asi que la MISMA bateria de pruebas corre para
 * Hiragana y Katakana (DRY -- ver runSuite abajo) en vez de duplicar los
 * asserts por silabario.
 * Correr con:  node tests/kana-lab.test.mjs
 */
import assert from "node:assert/strict";
import { charsForRow, kanaRows, buildKanaQuiz, scorePct } from "../src/core/kana-lab.js";
import { HIRAGANA, hiraganaByRow, hiraganaById, GOJUON_TABLE, readyRows } from "../src/data/kana-hiragana.js";
import { KATAKANA, katakanaByRow, katakanaById, KATAKANA_GOJUON_TABLE, readyKatakanaRows } from "../src/data/kana-katakana.js";

let passed = 0;
function test(name, fn) { fn(); passed++; console.log(`  ok - ${name}`); }

/** Bateria generica: corre contra cualquier catalogo con la forma esperada. */
function runSuite(label, { catalog, byRow, byId, table, readyFn, expectedRows, prefix }) {
  test(`[${label}] catalogo tiene ids/kana/romaji unicos`, () => {
    const ids = new Set(catalog.map((k) => k.id));
    const kanas = new Set(catalog.map((k) => k.kana));
    assert.equal(ids.size, catalog.length);
    assert.equal(kanas.size, catalog.length);
    for (const k of catalog) assert.ok(k.mnemonic && k.example?.term);
  });

  test(`[${label}] kanaRows devuelve las filas en orden, sin repetir`, () => {
    assert.deepEqual(kanaRows(catalog), expectedRows);
  });

  test(`[${label}] charsForRow filtra por fila`, () => {
    assert.equal(charsForRow(catalog, "a").length, 5);
    assert.equal(charsForRow(catalog, "ka").length, 5);
    assert.equal(charsForRow(catalog).length, catalog.length);
  });

  test(`[${label}] byRow agrupa igual que charsForRow`, () => {
    const map = byRow();
    assert.equal(map.get("sa").length, 5);
  });

  test(`[${label}] byId encuentra o devuelve null`, () => {
    assert.equal(byId(prefix + "-a").kana, catalog.find((k) => k.id === prefix + "-a").kana);
    assert.equal(byId("no-existe"), null);
  });

  test(`[${label}] buildKanaQuiz arma 2 items por caracter (leer + buscar)`, () => {
    const chars = charsForRow(catalog, "a");
    const quiz = buildKanaQuiz(catalog, chars);
    assert.equal(quiz.length, chars.length * 2);
    assert.ok(quiz.every((q) => q.kind === "read" || q.kind === "find"));
  });

  test(`[${label}] cada item de quiz tiene exactamente una opcion correcta`, () => {
    const quiz = buildKanaQuiz(catalog, charsForRow(catalog, "ka"));
    for (const q of quiz) {
      assert.equal(q.options.filter((o) => o.correct).length, 1);
      assert.ok(q.options.length >= 2);
    }
  });

  test(`[${label}] buildKanaQuiz con lote chico igual arma opciones (tira del catalogo completo)`, () => {
    const quiz = buildKanaQuiz(catalog, charsForRow(catalog, "a").slice(0, 1), { maxOptions: 4 });
    assert.equal(quiz.length, 2);
    for (const q of quiz) assert.equal(q.options.length, 4);
  });

  test(`[${label}] tabla del gojuon tiene las 11 filas completas (46 sonidos)`, () => {
    assert.equal(table.length, 11);
    const total = table.reduce((n, r) => n + r.cells.filter(Boolean).length, 0);
    assert.equal(total, 46);
  });

  test(`[${label}] readyRows refleja exactamente las filas que ya estan en el catalogo`, () => {
    assert.deepEqual(readyFn(), expectedRows);
  });

  test(`[${label}] catalogo base COMPLETO: las 46 sonidos ya tienen practica interactiva`, () => {
    assert.equal(catalog.length, 46);
  });

  test(`[${label}] toda fila 'ready' existe tambien en la tabla (consistencia de datos)`, () => {
    const tableRows = table.map((r) => r.row);
    for (const row of readyFn()) assert.ok(tableRows.includes(row));
  });
}

const EXPECTED_ROWS = ["a", "ka", "sa", "ta", "na", "ha", "ma", "ya", "ra", "wa", "n"];

runSuite("hiragana", {
  catalog: HIRAGANA, byRow: hiraganaByRow, byId: hiraganaById,
  table: GOJUON_TABLE, readyFn: readyRows, expectedRows: EXPECTED_ROWS, prefix: "hira",
});

runSuite("katakana", {
  catalog: KATAKANA, byRow: katakanaByRow, byId: katakanaById,
  table: KATAKANA_GOJUON_TABLE, readyFn: readyKatakanaRows, expectedRows: EXPECTED_ROWS, prefix: "kata",
});

test("scorePct calcula porcentaje", () => {
  assert.equal(scorePct(5, 10), 50);
  assert.equal(scorePct(0, 0), 0);
});

test("hiragana y katakana no comparten ids (catalogos independientes)", () => {
  const overlap = HIRAGANA.filter((h) => KATAKANA.some((k) => k.id === h.id));
  assert.equal(overlap.length, 0);
});

console.log(`\n${passed} pruebas en verde.`);
