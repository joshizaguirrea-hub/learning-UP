/**
 * data/kana-katakana.js — Catalogo de KATAKANA para el laboratorio de
 * Escritura japonesa (features/kana-lab.js).
 *
 * FASE 2 del roadmap (ver docs/ROADMAP-JAPONES.md): mismo molde EXACTO que
 * data/kana-hiragana.js (46 sonidos base del gojuon), sin tocar el motor
 * (core/kana-lab.js, generalizado para aceptar cualquier catalogo) ni la UI
 * (features/kana-lab.js, ahora con pestanas Hiragana/Katakana).
 *
 * DIFERENCIA PEDAGOGICA real (no cosmetica): el katakana se usa para
 * palabras PRESTADAS de otros idiomas y nombres extranjeros -- por eso cada
 * ejemplo de aqui es un prestamo reconocible (cafe, hotel, taxi...), a
 * proposito: leer una palabra que YA CONOCES en otro idioma, pero escrita en
 * un alfabeto nuevo, es el empujon motivador que mas rapido conecta.
 * Mnemotecnia: el katakana es ANGULAR (trazos rectos), el hiragana es
 * REDONDEADO (trazos curvos) -- misma silaba, forma visual opuesta.
 *
 * Cada caracter: { id, kana, romaji, row, mnemonic, example } -- identico a
 * HIRAGANA, puro y testeable (sin DOM, sin red).
 */

export const KATAKANA = [
  // --- Fila ア (vocales) ---
  { id: "kata-a", kana: "\u30a2", romaji: "a", row: "a",
    mnemonic: "Angular, como el techo de una casa con una antena (Antena): 'a'.",
    example: { term: "\u30a2\u30a4\u30b9 (aisu)", translation: "helado (ice)" } },
  { id: "kata-i", kana: "\u30a4", romaji: "i", row: "a",
    mnemonic: "Dos trazos rectos simples, como el palito de un helado: 'iii'.",
    example: { term: "\u30a4\u30eb\u30ab (iruka)", translation: "delfin" } },
  { id: "kata-u", kana: "\u30a6", romaji: "u", row: "a",
    mnemonic: "Un techo con un gancho recto, como un paraguas (umbrella) cerrado: 'u'.",
    example: { term: "\u30a6\u30fc\u30eb (uuru)", translation: "lana (wool)" } },
  { id: "kata-e", kana: "\u30a8", romaji: "e", row: "a",
    mnemonic: "Parece una 'E' mayuscula de trazos rectos, como un ascensor (elevator): 'e'.",
    example: { term: "\u30a8\u30ec\u30d9\u30fc\u30bf\u30fc (erebeetaa)", translation: "ascensor (elevator)" } },
  { id: "kata-o", kana: "\u30aa", romaji: "o", row: "a",
    mnemonic: "Una persona con los brazos bien abiertos (open): 'o'.",
    example: { term: "\u30aa\u30ec\u30f3\u30b8 (orenji)", translation: "naranja (orange)" } },

  // --- Fila カ (ka/ki/ku/ke/ko) ---
  { id: "kata-ka", kana: "\u30ab", romaji: "ka", row: "ka",
    mnemonic: "Una pierna recta pateando (kick) hacia la derecha: '\u00a1ka!'.",
    example: { term: "\u30ab\u30e1\u30e9 (kamera)", translation: "camara (camera)" } },
  { id: "kata-ki", kana: "\u30ad", romaji: "ki", row: "ka",
    mnemonic: "Angular, con dientes rectos como una llave (key): 'ki'.",
    example: { term: "\u30ad\u30ed (kiro)", translation: "kilo" } },
  { id: "kata-ku", kana: "\u30af", romaji: "ku", row: "ka",
    mnemonic: "Un angulo recto abierto, como una boca Pacman diciendo 'ku'.",
    example: { term: "\u30af\u30c3\u30ad\u30fc (kukkii)", translation: "galleta (cookie)" } },
  { id: "kata-ke", kana: "\u30b1", romaji: "ke", row: "ka",
    mnemonic: "Parecida a \u30ab pero con una pierna extra recta: dos patadas seguidas.",
    example: { term: "\u30b1\u30fc\u30ad (keeki)", translation: "pastel (cake)" } },
  { id: "kata-ko", kana: "\u30b3", romaji: "ko", row: "ka",
    mnemonic: "Dos trazos rectos horizontales, como una taza de cafe vista de lado: 'ko'.",
    example: { term: "\u30b3\u30fc\u30d2\u30fc (koohii)", translation: "cafe (coffee)" } },

  // --- Fila サ (sa/shi/su/se/so) ---
  { id: "kata-sa", kana: "\u30b5", romaji: "sa", row: "sa",
    mnemonic: "Unas tijeras (scissors) angulares a medio abrir: 'sa'.",
    example: { term: "\u30b5\u30e9\u30c0 (sarada)", translation: "ensalada (salad)" } },
  { id: "kata-shi", kana: "\u30b7", romaji: "shi", row: "sa",
    mnemonic: "Tres trazos curvos cortos hacia arriba, como una sonrisa (smile): 'shi'.",
    example: { term: "\u30b7\u30e3\u30c4 (shatsu)", translation: "camisa (shirt)" } },
  { id: "kata-su", kana: "\u30b9", romaji: "su", row: "sa",
    mnemonic: "Un gancho recto con una pierna, como un columpio (swing): 'su'.",
    example: { term: "\u30b9\u30fc\u30d7 (suupu)", translation: "sopa (soup)" } },
  { id: "kata-se", kana: "\u30bb", romaji: "se", row: "sa",
    mnemonic: "Un gancho con una rayita extra recta, como un cierre (zipper): 'se'.",
    example: { term: "\u30bb\u30fc\u30bf\u30fc (seetaa)", translation: "sueter (sweater)" } },
  { id: "kata-so", kana: "\u30bd", romaji: "so", row: "sa",
    mnemonic: "Un solo trazo recto hacia abajo, como un tobogan (slide): 'so'.",
    example: { term: "\u30bd\u30fc\u30b9 (soosu)", translation: "salsa (sauce)" } },

  // --- Fila タ (ta/chi/tsu/te/to) ---
  { id: "kata-ta", kana: "\u30bf", romaji: "ta", row: "ta",
    mnemonic: "Una persona parada con los brazos cruzados diciendo '\u00a1ta-da!': 'ta'.",
    example: { term: "\u30bf\u30af\u30b7\u30fc (takushii)", translation: "taxi" } },
  { id: "kata-chi", kana: "\u30c1", romaji: "chi", row: "ta",
    mnemonic: "Un gancho con una rayita recta arriba, como una persona relajada (chill): 'chi'.",
    example: { term: "\u30c1\u30fc\u30ba (chiizu)", translation: "queso (cheese)" } },
  { id: "kata-tsu", kana: "\u30c4", romaji: "tsu", row: "ta",
    mnemonic: "Dos trazos rectos cortos hacia arriba, como olitas angulares (tsunami): 'tsu'.",
    example: { term: "\u30c4\u30a2\u30fc (tsuaa)", translation: "tour / excursion" } },
  { id: "kata-te", kana: "\u30c6", romaji: "te", row: "ta",
    mnemonic: "Parece una mesa (table) vista de lado, toda de trazos rectos: 'te'.",
    example: { term: "\u30c6\u30ec\u30d3 (terebi)", translation: "television" } },
  { id: "kata-to", kana: "\u30c8", romaji: "to", row: "ta",
    mnemonic: "Dos trazos rectos en angulo, como el dedo gordo de un pie (toe): 'to'.",
    example: { term: "\u30c8\u30de\u30c8 (tomato)", translation: "tomate (tomato)" } },

  // --- Fila ナ (na/ni/nu/ne/no) ---
  { id: "kata-na", kana: "\u30ca", romaji: "na", row: "na",
    mnemonic: "Una cruz angular, como un martillo clavando algo recto: 'na'.",
    example: { term: "\u30ca\u30a4\u30d5 (naifu)", translation: "cuchillo (knife)" } },
  { id: "kata-ni", kana: "\u30cb", romaji: "ni", row: "na",
    mnemonic: "Dos trazos horizontales rectos, como dos piernas firmes de pie: 'ni'.",
    example: { term: "\u30cb\u30e5\u30fc\u30b9 (nyuusu)", translation: "noticias (news)" } },
  { id: "kata-nu", kana: "\u30cc", romaji: "nu", row: "na",
    mnemonic: "Un gancho recto con una rayita cruzada, como fideos (noodles) enredados: 'nu'.",
    example: { term: "\u30cc\u30fc\u30c9\u30eb (nuudoru)", translation: "fideos (noodles)" } },
  { id: "kata-ne", kana: "\u30cd", romaji: "ne", row: "na",
    mnemonic: "Parecida a \u30cc pero con una pierna extra recta, como una corbata colgando: 'ne'.",
    example: { term: "\u30cd\u30af\u30bf\u30a4 (nekutai)", translation: "corbata (necktie)" } },
  { id: "kata-no", kana: "\u30ce", romaji: "no", row: "na",
    mnemonic: "Un solo trazo diagonal recto, como tachar algo con una linea: 'no'.",
    example: { term: "\u30ce\u30fc\u30c8 (nooto)", translation: "cuaderno (notebook)" } },

  // --- Fila ハ (ha/hi/fu/he/ho) ---
  { id: "kata-ha", kana: "\u30cf", romaji: "ha", row: "ha",
    mnemonic: "Dos trazos rectos con una barra, como una persona de pie riendo: '\u00a1ha-ha!'.",
    example: { term: "\u30cf\u30f3\u30d0\u30fc\u30ac\u30fc (hanbaagaa)", translation: "hamburguesa (hamburger)" } },
  { id: "kata-hi", kana: "\u30d2", romaji: "hi", row: "ha",
    mnemonic: "Un gancho recto con una rayita, como una persona saludando: '\u00a1hi!'.",
    example: { term: "\u30d2\u30fc\u30ed\u30fc (hiiroo)", translation: "heroe (hero)" } },
  { id: "kata-fu", kana: "\u30d5", romaji: "fu", row: "ha",
    mnemonic: "Un solo trazo curvo-angular, como las puntas de un tenedor (fork): 'fu'.",
    example: { term: "\u30d5\u30a9\u30fc\u30af (fooku)", translation: "tenedor (fork)" } },
  { id: "kata-he", kana: "\u30d8", romaji: "he", row: "ha",
    mnemonic: "Un techo puntiagudo simple, como una montana recta: 'he' (\u00a1identica a la hiragana \u3078!).",
    example: { term: "\u30d8\u30ea\u30b3\u30d7\u30bf\u30fc (herikoputaa)", translation: "helicoptero (helicopter)" } },
  { id: "kata-ho", kana: "\u30db", romaji: "ho", row: "ha",
    mnemonic: "Parece una casa con chimenea y antena extra, toda de trazos rectos: 'ho'.",
    example: { term: "\u30db\u30c6\u30eb (hoteru)", translation: "hotel" } },

  // --- Fila マ (ma/mi/mu/me/mo) ---
  { id: "kata-ma", kana: "\u30de", romaji: "ma", row: "ma",
    mnemonic: "Un gancho recto con una rayita horizontal, como una mascarilla (mask) atada: 'ma'.",
    example: { term: "\u30de\u30b9\u30af (masuku)", translation: "mascarilla (mask)" } },
  { id: "kata-mi", kana: "\u30df", romaji: "mi", row: "ma",
    mnemonic: "Dos trazos paralelos cortos, como un cartoncito de leche (milk): 'mi'.",
    example: { term: "\u30df\u30eb\u30af (miruku)", translation: "leche (milk)" } },
  { id: "kata-mu", kana: "\u30e0", romaji: "mu", row: "ma",
    mnemonic: "Un cuadrado abierto, como la pantalla de un cine (movie): 'muu'.",
    example: { term: "\u30e0\u30fc\u30d3\u30fc (muubii)", translation: "pelicula (movie)" } },
  { id: "kata-me", kana: "\u30e1", romaji: "me", row: "ma",
    mnemonic: "Dos trazos cruzados en angulo recto, como un ojo (eye) guinando: 'me'.",
    example: { term: "\u30e1\u30cb\u30e5\u30fc (menyuu)", translation: "menu" } },
  { id: "kata-mo", kana: "\u30e2", romaji: "mo", row: "ma",
    mnemonic: "Parece una antena de television con base recta: 'mo'.",
    example: { term: "\u30e2\u30c7\u30eb (moderu)", translation: "modelo (model)" } },

  // --- Fila ヤ (ya/yu/yo) ---
  { id: "kata-ya", kana: "\u30e4", romaji: "ya", row: "ya",
    mnemonic: "Una resortera (slingshot) bien angular, toda en 'Y': 'ya'.",
    example: { term: "\u30e4\u30fc\u30c9 (yaado)", translation: "yarda (yard)" } },
  { id: "kata-yu", kana: "\u30e6", romaji: "yu", row: "ya",
    mnemonic: "Un gancho con dos puntas rectas, como un vaso (cup) angular: 'yu'.",
    example: { term: "\u30e6\u30fc\u30e2\u30a2 (yuumoa)", translation: "humor (humor)" } },
  { id: "kata-yo", kana: "\u30e8", romaji: "yo", row: "ya",
    mnemonic: "Tres trazos rectos apilados, como una escalera (yo-yo subiendo): 'yo'.",
    example: { term: "\u30e8\u30fc\u30b0\u30eb\u30c8 (yooguruto)", translation: "yogur (yogurt)" } },

  // --- Fila ラ (ra/ri/ru/re/ro) ---
  { id: "kata-ra", kana: "\u30e9", romaji: "ra", row: "ra",
    mnemonic: "Un gancho recto con una rayita, como un rayo (ray) de luz: 'ra'.",
    example: { term: "\u30e9\u30b8\u30aa (rajio)", translation: "radio" } },
  { id: "kata-ri", kana: "\u30ea", romaji: "ri", row: "ra",
    mnemonic: "Dos trazos rectos paralelos, como un control remoto (remote): 'ri'.",
    example: { term: "\u30ea\u30e2\u30b3\u30f3 (rimokon)", translation: "control remoto (remote control)" } },
  { id: "kata-ru", kana: "\u30eb", romaji: "ru", row: "ra",
    mnemonic: "Un gancho recto con una curva chica, como una regla (rule) doblada: 'ru'.",
    example: { term: "\u30eb\u30fc\u30eb (ruuru)", translation: "regla (rule)" } },
  { id: "kata-re", kana: "\u30ec", romaji: "re", row: "ra",
    mnemonic: "Un solo trazo en angulo recto perfecto, como una regla (ruler): 're'.",
    example: { term: "\u30ec\u30b9\u30c8\u30e9\u30f3 (resutoran)", translation: "restaurante (restaurant)" } },
  { id: "kata-ro", kana: "\u30ed", romaji: "ro", row: "ra",
    mnemonic: "Un cuadrado casi perfecto, como una pista (road) vista desde arriba: 'ro'.",
    example: { term: "\u30ed\u30dc\u30c3\u30c8 (robotto)", translation: "robot" } },

  // --- Fila ワ (wa/wo) + ン ---
  { id: "kata-wa", kana: "\u30ef", romaji: "wa", row: "wa",
    mnemonic: "Un anillo (ring) angular abierto, como una copa de vino: 'wa'.",
    example: { term: "\u30ef\u30a4\u30f3 (wain)", translation: "vino (wine)" } },
  { id: "kata-wo", kana: "\u30f2", romaji: "wo", row: "wa",
    mnemonic: "Parecida a \u30aa pero mas angulosa -- CASI NUNCA se usa en katakana (solo prestamos muy raros).",
    example: { term: "(uso raro)", translation: "particula de objeto directo, casi siempre en hiragana (\u3092)" } },
  { id: "kata-n", kana: "\u30f3", romaji: "n", row: "n",
    mnemonic: "Un solo trazo curvo-angular: el UNICO sonido puramente consonante, igual que en hiragana.",
    example: { term: "\u30d1\u30f3 (pan)", translation: "pan (\u00a1la misma palabra que en espanol!)" } },
];

/** Agrupa el catalogo por fila (para el selector de lotes en la UI). */
export function katakanaByRow() {
  const map = new Map();
  for (const k of KATAKANA) {
    if (!map.has(k.row)) map.set(k.row, []);
    map.get(k.row).push(k);
  }
  return map;
}

/** Busca un caracter por id (o null). */
export function katakanaById(id) {
  return KATAKANA.find((k) => k.id === id) || null;
}

/**
 * MAPA COMPLETO del gojuon en katakana, mismo formato que GOJUON_TABLE de
 * data/kana-hiragana.js (ver ahi el porque). `null` = casilla que no existe.
 */
export const KATAKANA_GOJUON_TABLE = [
  { row: "a", label: "\u30a2", cells: [
    { kana: "\u30a2", romaji: "a" }, { kana: "\u30a4", romaji: "i" }, { kana: "\u30a6", romaji: "u" },
    { kana: "\u30a8", romaji: "e" }, { kana: "\u30aa", romaji: "o" },
  ] },
  { row: "ka", label: "\u30ab", cells: [
    { kana: "\u30ab", romaji: "ka" }, { kana: "\u30ad", romaji: "ki" }, { kana: "\u30af", romaji: "ku" },
    { kana: "\u30b1", romaji: "ke" }, { kana: "\u30b3", romaji: "ko" },
  ] },
  { row: "sa", label: "\u30b5", cells: [
    { kana: "\u30b5", romaji: "sa" }, { kana: "\u30b7", romaji: "shi" }, { kana: "\u30b9", romaji: "su" },
    { kana: "\u30bb", romaji: "se" }, { kana: "\u30bd", romaji: "so" },
  ] },
  { row: "ta", label: "\u30bf", cells: [
    { kana: "\u30bf", romaji: "ta" }, { kana: "\u30c1", romaji: "chi" }, { kana: "\u30c4", romaji: "tsu" },
    { kana: "\u30c6", romaji: "te" }, { kana: "\u30c8", romaji: "to" },
  ] },
  { row: "na", label: "\u30ca", cells: [
    { kana: "\u30ca", romaji: "na" }, { kana: "\u30cb", romaji: "ni" }, { kana: "\u30cc", romaji: "nu" },
    { kana: "\u30cd", romaji: "ne" }, { kana: "\u30ce", romaji: "no" },
  ] },
  { row: "ha", label: "\u30cf", cells: [
    { kana: "\u30cf", romaji: "ha" }, { kana: "\u30d2", romaji: "hi" }, { kana: "\u30d5", romaji: "fu" },
    { kana: "\u30d8", romaji: "he" }, { kana: "\u30db", romaji: "ho" },
  ] },
  { row: "ma", label: "\u30de", cells: [
    { kana: "\u30de", romaji: "ma" }, { kana: "\u30df", romaji: "mi" }, { kana: "\u30e0", romaji: "mu" },
    { kana: "\u30e1", romaji: "me" }, { kana: "\u30e2", romaji: "mo" },
  ] },
  { row: "ya", label: "\u30e4", cells: [
    { kana: "\u30e4", romaji: "ya" }, null, { kana: "\u30e6", romaji: "yu" }, null, { kana: "\u30e8", romaji: "yo" },
  ] },
  { row: "ra", label: "\u30e9", cells: [
    { kana: "\u30e9", romaji: "ra" }, { kana: "\u30ea", romaji: "ri" }, { kana: "\u30eb", romaji: "ru" },
    { kana: "\u30ec", romaji: "re" }, { kana: "\u30ed", romaji: "ro" },
  ] },
  { row: "wa", label: "\u30ef", cells: [
    { kana: "\u30ef", romaji: "wa" }, null, null, null, { kana: "\u30f2", romaji: "wo" },
  ] },
  { row: "n", label: "\u30f3", cells: [
    { kana: "\u30f3", romaji: "n" },
  ] },
];

/** Filas del gojuon (katakana) que YA tienen practica interactiva. */
export function readyKatakanaRows() {
  return [...new Set(KATAKANA.map((k) => k.row))];
}
