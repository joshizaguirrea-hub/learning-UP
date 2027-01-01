# Registro de Decisiones (ADRs) — Plataforma de Idiomas

> Formato ADR (Architecture Decision Record). Cada decision es corta,
> con contexto, decision y consecuencias. Las decisiones no se borran:
> si cambian, se marcan como "Reemplazada por ADR-XXX".

---

## ADR-001 — Stack gratuito: JS + Supabase + GitHub Pages (PWA)

- **Estado:** Aceptada (2026-07-06)
- **Contexto:** El proyecto es personal y con presupuesto limitado; debe ser
  gratuito hasta conseguir ingresos o patrocinio. Se evaluo FastAPI (Python),
  pero requiere un servidor corriendo y los free tiers se duermen o expiran.
- **Decision:** Frontend en HTML + Tailwind + JavaScript (ES Modules), backend
  con Supabase free tier, hosting en GitHub Pages, como PWA. Mismo stack que
  Fit Match (ya conocido por el equipo).
- **Consecuencias:**
  - (+) Costo $0, despliegue simple, ya lo sabemos operar.
  - (+) Supabase da auth + Postgres + storage + realtime sin backend propio.
  - (-) Logica sensible (pagos) requerira Edge Functions o servicio externo luego.
  - Si llega patrocinio, se puede migrar a un backend dedicado sin rehacer el front.

## ADR-002 — ES Modules desde el dia uno (sin build, sin cache-busting manual)

- **Estado:** Aceptada (2026-07-06)
- **Contexto:** Fit Match sufrio con 33 scripts y `?v=N` manual (deuda tecnica
  documentada). No queremos repetirlo.
- **Decision:** Usar `import`/`export` nativos con UN punto de entrada
  (`src/main.js`). La version de cache la maneja el Service Worker leyendo `VERSION`.
- **Consecuencias:**
  - (+) Sin herramientas de build; funciona directo en GitHub Pages.
  - (+) Un solo lugar para versionar cache.
  - (-) Requiere servir por HTTP (no `file://`) para que los modulos carguen.

## ADR-003 — Arquitectura por capas con dependencia unidireccional

- **Estado:** Aceptada (2026-07-06)
- **Contexto:** Queremos una base solida y modulos faciles de entender.
- **Decision:** Capas `data -> core -> features -> ui`, con `services` (I/O)
  inyectados. `core` es logica pura y nunca importa UI ni servicios.
- **Consecuencias:**
  - (+) Los motores (pricing, placement, plan) son testeables sin navegador.
  - (+) Cambiar Supabase por otro backend solo toca `services/`.
  - (-) Un poco mas de ceremonia al inicio (vale la pena).

## ADR-004 — MVP solo 18+ (politica de edad)

- **Estado:** Aceptada (2026-07-06) — proviene de `DISENO.md`
- **Contexto:** La interaccion 1-a-1 por video con menores implica carga legal
  fuerte (COPPA, GDPR-K). Patron de la industria: italki/Preply exigen 18+;
  Open English separo un producto "Junior".
- **Decision:** El MVP acepta solo mayores de 18. Un producto "Junior" separado
  queda para fase futura.
- **Consecuencias:** (+) Lanzamiento legalmente mas simple. (-) No captamos el
  segmento infantil todavia.

## ADR-005 — Techo de cobro escalonado por nivel + rating

- **Estado:** Aceptada (2026-07-06) — proviene de `DISENO.md`
- **Contexto:** Un techo unico ahuyenta a los mejores profesores.
- **Decision:** El techo sube con el nivel maximo del profesor y con su rating.
  Implementado en `core/pricing.js` (logica pura).
- **Consecuencias:** (+) Protege al alumno y retiene talento. (-) Reglas de
  precio un poco mas complejas (encapsuladas en un modulo).

## ADR-006 — Desactivar el candado de sesion de Supabase (navigator.locks)

- **Estado:** Aceptada (2026-07-06) — leccion heredada de Fit Match
- **Contexto:** En Fit Match, el candado entre-pestanas que usa supabase-js
  (navigator.locks) dejaba el login colgado en "Ingresando..." para siempre en
  ciertos navegadores/contextos.
- **Decision:** Al crear el cliente pasamos `auth.lock` como una funcion que
  ejecuta directamente el callback (`async (_n, _t, fn) => await fn()`),
  desactivando el candado. Config en `src/config/supabase.js`.
- **Consecuencias:** (+) Evita el cuelgue de login conocido. (-) Sin el candado
  entre-pestanas; aceptable para el MVP (sin operaciones criticas concurrentes
  entre pestanas).

## ADR-007 — Limite de IA por USUARIO (no por IP) + checklist de capacidad pre-lanzamiento

- **Estado:** Aceptada (2026-11-17)
- **Contexto:** En una clase en vivo, la IA se corto a los ~30 min. Causa:
  `LIMITE_DIARIO` (anti-abuso, `worker/bymax-worker.js`) se contaba **por IP**,
  y una llamada de voz gasta ~2 peticiones/turno (chat + TTS sin cache) -> 60
  cupos / 2 = 30 turnos = ~30 min de conversacion fluida. Ademas, un salon de
  clase entero detras de la MISMA IP (NAT compartida) se repartia ese UNICO
  cupo -- el primero en gastarlo dejaba mudos a los demas.
- **Decision:** `controlarUso()` arma el bucket del contador por `userId`
  (Supabase) cuando el cliente esta logueado, y solo cae a IP para anonimos.
  `services/bymax-ai.js` manda el `userId` automaticamente (via
  `currentUser()`) en CADA llamada, sin tocar cada pantalla que usa el chat.
  Se documento ademas, en `docs/CAPACIDAD-Y-COSTOS-IA.md`, el modelo de costo
  real (precios oficiales de Gemini/OpenAI/Cloudflare) y un checklist de
  aristas pendientes para soportar ~2000 estudiantes conectados: la cuenta
  gratuita de Gemini (10 peticiones/min, 250/dia PARA TODA LA APP) es el
  cuello de botella real, no Cloudflare.
- **Consecuencias:**
  - (+) Un salon de clase ya no comparte cupo entre alumnos (ver
    `tests/worker-usage-limit.test.mjs`).
  - (+) Queda documentado el presupuesto estimado (~$115-$720/mes en
    adopcion normal con 2000 registrados; techo de ~$7,200/mes sin frenos de
    gasto) y la secuencia recomendada antes de abrir el lanzamiento a escala.
  - (-) La capacidad GLOBAL de la app sigue limitada por el tier gratuito de
    Gemini hasta que se contrate un tier pagado y se confirme su RPM real --
    este ADR NO resuelve eso, solo evita que empeore por reparto de IP.

## ADR-008 — Japones: ROMAJI primero para hablar/vocabulario; kana de verdad en un segmento aparte

- **Estado:** Aceptada (2026-11-23)
- **Contexto:** Japones usa TRES sistemas de escritura (hiragana, katakana,
  kanji), un obstaculo previo e independiente de aprender a hablar -- muy
  distinto a it/pt/fr, donde el alfabeto ya se conoce. El contenido actual
  mostraba el kana como texto PRINCIPAL y el romaji como nota al margen,
  obligando al alumno a decodificar un alfabeto nuevo antes de poder decir
  una frase. Pedido directo de Joshua: que Habla/Vocabulario salga en romaji
  (ej. "Kare wa gakusei desu") y que aprender a leer/escribir kana de verdad
  viva en su propio segmento. De paso se encontro un bug real de audio: el
  motor de voz (`ui/speech.js`) le quitaba los parentesis al texto pero leia
  kana Y romaji SEGUIDOS con la voz japonesa (sonaba duplicado/raro).
- **Decision:**
  1. `core/ja-script.js` (puro): separa "texto (romaji)" en sus dos partes
     (soporta tanto la convencion de UNA linea como la de lecturas con el
     romaji en su propia linea entre parentesis).
  2. `ui/bilingual-term.js`: `termDisplay(text, lang)` pinta romaji GRANDE +
     kana chiquito al lado SOLO para `lang === "ja"`; para cualquier otro
     idioma es identico a `richText()` de siempre (cero riesgo de regresion).
     `speakSource(text, lang)` siempre manda SOLO el kana a la voz -- arregla
     el bug de audio de paso. Se conecto en grammar-sidebar.js, example-card.js
     y vocab-class.js SIN reescribir el contenido ya autorado de las 8
     unidades (es un cambio de PRESENTACION, no de datos).
  3. `core/vocab-lab.js`: la escalera de practica (`buildVocabLadder`) tenia
     niveles de TECLADO (pista por primera letra, deletreo por distancia de
     edicion, texto fijo "en ingles") que no tienen sentido para un
     silabario. Para japones se usan SOLO los niveles de opcion multiple
     (reconocer + trampa auditiva); los demas idiomas no cambian. De paso se
     corrigio el texto fijo "en ingles" -> nombre real del idioma meta.
  4. NUEVO segmento independiente `features/kana-lab.js` + `core/kana-lab.js`
     + `data/kana-hiragana.js` ("Escritura japonesa", ruta `/escritura`,
     4ta puerta del hub SOLO si el idioma activo es japones): ciclo
     Aprende (flashcard + mnemotecnia + ejemplo) -> Quiz (opcion multiple) ->
     alimenta el MISMO `services/srs.js` que el vocabulario (un caracter es
     una tarjeta mas que recordar, no hace falta un motor nuevo). Vertical
     slice: arranca con vocales + fila \u304b + fila \u3055 (15 caracteres);
     el resto esta en `docs/ROADMAP-JAPONES.md`.
- **Consecuencias:**
  - (+) El alumno puede hablar y reconocer vocabulario desde el dia uno sin
    pelear con un alfabeto nuevo; leer/escribir kana se vuelve una meta
    aparte, a su propio ritmo, sin bloquear el avance tematico.
  - (+) Arregla un bug de audio real (voz japonesa leyendo romaji pegado).
  - (+) Cero riesgo para los demas idiomas: toda la logica nueva es
    condicional a `lang === "ja"`, con fallback identico al comportamiento
    anterior.
  - (-) Las lecciones "Writing" de las 8 unidades de japones (sentence-
    building con fichas de KANA) siguen como antes por ahora -- asumen
    literacia en kana que el alumno recien esta construyendo en el nuevo
    segmento. Quedan marcadas para retirar/adaptar en una fase futura (ver
    roadmap) una vez el segmento de Escritura cubra terreno suficiente.

_Ultima actualizacion: 2026-11-23 · Autor: Horus_

## ADR-009 — Se descarta el marketplace de profesores humanos (Fase 2)

- **Estado:** Aceptada (2026-12-31)
- **Contexto:** Desde el inicio del proyecto se planeo una "Fase 2" de
  marketplace de profesores humanos verificados (agenda, reservas, KYC,
  ranking, bitacora compartida con el plan del alumno). `docs/ANALISIS-
  MERCADO.md` la nombraba como parte del diferenciador de posicionamiento
  ("mejor que italki/Preply: el profesor ve tu plan y tu historial"), y
  `features/teachers.js` existia como placeholder ("Coming soon") enlazado
  desde el menu "Mas" y anunciado en `features/induction.js` (la pantalla de
  bienvenida) como "Profesores humanos 1 a 1 -- MUY PRONTO". Al revisar el
  roadmap completo buscando diferenciadores de producto, Joshua confirmo que
  esto NO es parte de su vision: pidio sacarlo del codigo.
- **Decision:** Se elimino `features/teachers.js` y toda referencia a la
  ruta `/profesores` (router en `main.js`, menu en `features/more-screen.js`,
  alias de navegacion en `ui/nav.js`). Se quito el pilar "Profesores humanos
  1 a 1" de `features/induction.js` (y se renumeraron los pilares
  restantes) y el check correspondiente de `tools/check_induction.py`.
  `docs/ARCHITECTURE.md` marca la Fase 2 como descartada en vez de
  pendiente.
- **Consecuencias:**
  - (+) El catalogo que la induccion le promete a un alumno nuevo ya no
    menciona nada que no se vaya a construir -- sigue la regla de la casa de
    "nada se promete de memoria" (ver docstring de induction.js).
  - (+) Menos superficie de codigo muerto/placeholder que mantener.
  - (-) `docs/ANALISIS-MERCADO.md` (seccion 6, "Nuestro diferenciador") sigue
    mencionando la bitacora compartida con profesores como parte del
    posicionamiento -- es un documento de ANALISIS historico, no se
    reescribio linea por linea, pero esta ADR es la fuente de verdad: esa
    pieza no se va a construir salvo que una decision nueva la reemplace.
  - Si en el futuro se reconsidera, no empezar desde cero leyendo
    `docs/ARCHITECTURE.md`: esta decision explica por que se quito.

_Ultima actualizacion: 2026-12-31 · Autor: Horus_

## ADR-010 — Certificado de nivel descargable (PDF via window.print, sin librerias)

- **Estado:** Aceptada (2026-12-31)
- **Contexto:** Buscando diferenciadores reales contra la competencia (ver
  docs/ANALISIS-MERCADO.md), se identifico que nadie combina el enfoque
  profesional que ya tiene la app (CV Coach + simulador de entrevistas) con
  una credencial de nivel compartible, al estilo Duolingo English Test pero
  honesta sobre lo que es (no un examen de certificacion internacional).
  Joshua eligio: se gana al completar un NIVEL MCER completo (no por unidad
  individual), formato PDF con diseno formal, y el texto incluye el promedio
  real de los examenes del nivel (no un generico "completado").
- **Decision:**
  1. `core/passport.js` (`buildPassport`) ahora tambien devuelve el `score`
     real de cada sello (el de `completeLesson` del Test final, ver
     lesson-player.js) -- antes solo devolvia si estaba ganado o no.
  2. `core/certificate.js` (nuevo, puro): `levelCertificateData(entries)`
     decide si un nivel esta 100% sellado y calcula el promedio SOLO si hay
     puntajes numericos reales (nunca inventa un numero).
  3. `features/certificate-document.js` (nuevo): genera el HTML del
     certificado e imprime via iframe oculto + `window.print()` -- MISMO
     patron ya probado en `features/cv-document.js` (`printCv`): sin
     libreria de PDF (pesan cientos de KB y esta app no tiene empaquetador),
     $0 de costo, funciona offline. El usuario elige "Guardar como PDF" en
     el dialogo nativo del navegador.
  4. `features/certificate.js` (nuevo, ruta `#/certificado/:lang/:level`):
     NUNCA confia en la URL -- vuelve a calcular la elegibilidad desde el
     progreso real del usuario con `unitsForLevel()` (SIN fallback a otro
     nivel, a diferencia de `unitsForCourse()` que si lo hace para "Mi
     curso"; usar ese fallback aqui certificaria un nivel con las unidades
     de otro). Si el nivel no esta completo, muestra un estado vacio en vez
     del certificado.
  5. `features/passport.js`: cuando un nivel MCER queda 100% sellado, su
     pagina del pasaporte suma un enlace "Descargar tu certificado de nivel".
  6. El certificado SIEMPRE incluye un aviso: no es un examen de
     certificacion internacional oficial (Cambridge/TOEFL/IELTS) -- regla de
     la casa de no prometer de mas (mismo espiritu que check_induction.py).
- **Consecuencias:**
  - (+) Diferenciador nuevo con costo marginal $0 (reusa infraestructura ya
    probada: el iframe-print de cv-document.js, el sistema de sellos de
    passport.js).
  - (+) Honesto: el puntaje es real o no aparece; nunca se inventa.
  - (-) El marketplace de profesores (ADR-009) habria sido, segun el propio
    `docs/ANALISIS-MERCADO.md`, un diferenciador mas dificil de copiar; el
    certificado es mas facil de igualar por la competencia. Se eligio de
    todas formas por ser de bajo costo y encajar con el pilar profesional
    (CV Coach + entrevistas) que la app ya tiene.

_Ultima actualizacion: 2026-12-31 · Autor: Horus_

## ADR-011 — Lectura interactiva: tocar cualquier palabra + guardarla al SRS

- **Estado:** Reemplazada por ADR-012 (2026-12-31). Joshua probo esta version
  en vivo y senalo que guardar la palabra en un repaso (SRS) GLOBAL no crea
  valor: se pierde entre cientos de tarjetas genericas sin contexto ("207
  tarjetas de vocabulario" en su captura). El TAP-TO-TRANSLATE (puntos 4 y 5
  de abajo) SI se queda -- eso funciono bien. Solo cambio el DESTINO del
  boton "Guardar": ya no es el SRS, es el Cuaderno de la unidad.
- **Contexto (historico):** Siguiente diferenciador de la lista (ver ADR-010 y docs/
  ANALISIS-MERCADO.md, inspirado en LingQ/Beelinguapp): antes, en el Reading
  Lab, solo las 12 palabras del glosario de la unidad eran tocables (y solo
  para oirlas). El resto del texto era texto plano -- si el alumno no
  conocia una palabra que no estaba en el glosario, tenia que salir a
  buscarla en el diccionario flotante (features/dictionary.js, que requiere
  SELECCIONAR texto primero, mas friccion en celular). Joshua pidio la
  version completa: tocar, traducir al instante Y poder guardar la palabra
  al repaso diario (SRS), no solo verla.
- **Decision:**
  1. `sql/009_reading_vocab.sql` (nueva, Joshua debe correrla a mano en el
     SQL Editor de Supabase): tabla `reading_vocab` con el TEXTO de la
     palabra (termino, traduccion, ejemplo, idioma) -- `srs_cards` (ver ADR
     original de SRS) solo guarda fechas de repaso, nunca el texto; el
     repaso siempre asumia que el texto vivia en el catalogo estatico de
     `data/units/*.js`. Una palabra tocada en una lectura no vive ahi.
  2. `core/reading-vocab.js` (puro): genera un id estable `rv:<lang>:<slug>`
     para que nunca choque con los ids de catalogo (`wc-1`, etc.).
  3. `services/reading-vocab.js`: guarda el texto en `reading_vocab` Y crea
     la fila de repaso en `srs_cards` (reusa `ensureCards`, DRY). TOLERANTE
     a que la tabla aun no exista (codigo Postgres 42P01): si Joshua todavia
     no corrio la migracion, las funciones devuelven "sin datos" en vez de
     romper features que YA funcionaban (ej. "Reiniciar progreso" en
     settings.js, que ahora tambien llama `resetReadingVocab`).
  4. `features/reading-vocab-popover.js` (nuevo): ventanita que se ancla
     abajo de la pantalla (sin matematicas de posicion fragiles), traduce
     con el mismo motor gratuito ya usado por el diccionario flotante
     (services/dictionary.js, API MyMemory sin llave) y ofrece "Guardar a mi
     repaso". Deliberadamente SEPARADA del diccionario flotante
     (features/dictionary.js): ese widget es una utilidad general
     arrastrable que requiere seleccionar texto primero; esta es un toque
     directo sobre UNA palabra, pensada solo para la lectura.
  5. `features/reading-lab.js`: cada parrafo (excepto japones, que ya tiene
     su propio render romaji/kana por ADR-008) se tokeniza en palabras
     tocables vs. separadores/puntuacion -- solo las palabras se vuelven
     `<span>` interactivos, para no alterar el espaciado visible del texto.
  6. `features/review.js`: antes de empezar una tanda, ademas de las
     tarjetas vencidas trae el vocabulario personal del usuario UNA vez
     (`getReadingVocab`) y arma `vocabFor(id)`: catalogo primero, vocabulario
     personal despues, nunca al reves (las unidades autoradas son la fuente
     mas confiable). `vocabById()` NO se toco -- sigue 100% sincrona y
     estatica, sin nuevas dependencias de red en su firma.
- **Consecuencias:**
  - (+) El repaso diario ya no se limita al vocabulario curado de las
    unidades: crece con lo que el alumno de verdad encuentra leyendo.
  - (+) Cero riesgo para el codigo existente: `vocabById`/`allVocab` quedan
    intactos; el nuevo camino es aditivo y con fallback si la tabla no
    existe todavia.
  - (-) Requiere una accion manual de Joshua (correr la migracion SQL) antes
    de que "Guardar a mi repaso" funcione de verdad -- hasta entonces, el
    boton mostrara un error claro en vez de fallar en silencio.
  - (-) Los distractores del modo multiple-choice en el repaso (features/
    review.js) siguen saliendo SOLO del catalogo estatico (`allVocab()`):
    las palabras personales no compiten como opciones incorrectas de otras
    tarjetas. No afecta la funcionalidad, solo varia un poco menos la
    variedad de opciones para esas tarjetas en particular.

_Ultima actualizacion: 2026-12-31 · Autor: Horus_

## ADR-012 — Lectura interactiva, version simple: al Cuaderno de la unidad (no al SRS)

- **Estado:** Aceptada (2026-12-31). Reemplaza a ADR-011.
- **Contexto:** Joshua probo la v1 (ADR-011, palabra -> `reading_vocab` +
  `srs_cards`, aparece en "Repaso") y dio feedback directo con captura: el
  repaso mostraba "207 tarjetas de vocabulario" y la palabra nueva se perdia
  ahi dentro, sin contexto ni visibilidad real -- "esto no crea valor". Pidio
  que la palabra caiga al **Cuaderno de la unidad** en su lugar: una pantalla
  que YA existe (`features/notebook.js` + `ui/notebook-store.js`), es POR
  UNIDAD (no una bolsa global de cientos de tarjetas) y es donde el alumno ya
  sabe que vive "el vocabulario que me falta" (la profe ya lo llena ahi al
  terminar cada clase).
- **Decision:**
  1. El tap-to-translate (tocar una palabra del texto -> ventanita con
     traduccion instantanea) se queda IGUAL -- eso funciono bien, es lo que
     se mantiene de ADR-011.
  2. El boton "Guardar" ya NO llama a `services/reading-vocab.js` (borrado,
     junto con `core/reading-vocab.js`): llama a `addToNotebook()`
     (`ui/notebook-store.js`, YA EXISTIA, localStorage) con
     `vocabSuggested: [{ word, note: traduccion }]` y `skill: "reading"` --
     MISMA funcion y MISMO formato que ya usa `reading-lab.js` para anotar
     errores de comprension (`addToNotebook` con meta `{unitId, title,
     level, lang, skill}`, ver esa llamada unas lineas mas abajo en el mismo
     archivo). Cero tablas nuevas, cero red: la funcion que hacia falta ya
     estaba escrita.
  3. Se revirtieron los cambios de ADR-011 en `features/review.js` (ya NO
     mezcla vocabulario personal -- vuelve a ser 100% catalogo estatico,
     como siempre) y `features/settings.js` ("Reiniciar progreso" ya no
     llama `resetReadingVocab`).
  4. `sql/009_reading_vocab.sql` se deja en el repo como registro historico
     (Joshua ya la corrio en su Supabase -- borrar el archivo dejaria una
     tabla real sin ninguna migracion que la explique). Se agrego
     `sql/010_drop_reading_vocab.sql`, OPCIONAL, para quien quiera borrar esa
     tabla ya sin uso de su base de datos. No es obligatoria: la tabla vacia
     es inofensiva.
- **Consecuencias:**
  - (+) Menos piezas moviles: una tabla Supabase menos en uso, dos archivos
    menos que mantener, reusa codigo que ya existia y ya estaba probado.
  - (+) La palabra guardada ahora es VISIBLE de forma contextual: aparece en
    el Cuaderno de ESA unidad, junto a los errores y el vocabulario que la
    profe ya le senalo -- un solo lugar, no dos sistemas de "vocabulario
    pendiente" compitiendo (SRS vs. Cuaderno).
  - (-) El vocabulario guardado desde lectura ya NO entra al repaso espaciado
    (SRS): no hay repeticion programada para esas palabras, solo quedan
    anotadas en el cuaderno para que el alumno las repase leyendolas. Si en
    el futuro se quiere repeticion espaciada real para el cuaderno, seria una
    decision nueva (el cuaderno hoy es solo una lista, sin fechas `due`).

## ADR-013 — El vocabulario de lectura NO se mezcla con "Vocabulario"

- **Estado:** Aceptada (2026-12-31). Ajuste sobre ADR-012 (mismo dia).
- **Contexto:** ADR-012 guardo la palabra en `nb.vocab` via `addToNotebook`,
  que es el MISMO bucket que usa el vocabulario generico sugerido por la
  profe al terminar una clase -- y ese bucket solo se mostraba en la pestana
  "Vocabulario". Joshua probo, abrio "Lectura" (donde es natural buscar algo
  que acabas de guardar leyendo) y no vio nada; al explicar el problema,
  aclaro la intencion real: "el vocabulario [pestana] es el de la unidad...
  si guardo 30 palabras [leyendo], no quiero que vayan a Vocabulario, quiero
  que vayan al cuaderno [seccion de Lectura]". Son DOS cosas conceptualmente
  distintas: vocabulario CURADO de la unidad/sugerido por la IA vs. palabras
  que el alumno senala el mismo mientras lee.
- **Decision:**
  1. `core/notebook.js`: los items de `vocab[]` ahora cargan un campo
     `skill` opcional (vacio por defecto, igual que siempre para el
     vocabulario generico). `reading-vocab-popover.js` pasa `skill:
     "reading"` al guardar. El dedup sigue siendo por PALABRA (no por
     skill): si la misma palabra ya existia sin etiqueta y se vuelve a
     guardar desde una lectura, la entrada mas reciente (con su skill)
     gana.
  2. `features/notebook.js`: `nb.vocab` se separa en dos listas antes de
     pintar -- `readingVocab` (skill === "reading") y `vocabGaps` (todo lo
     demas, comportamiento de SIEMPRE, sin cambios para vocabulario de
     otras clases). La pestana "Vocabulario" solo muestra `vocabGaps`; la
     pestana "Lectura" suma una seccion nueva ("Palabras que guardaste
     leyendo") con `readingVocab`, junto a sus errores de esa competencia.
- **Consecuencias:**
  - (+) Cada pestana muestra lo que el alumno espera ver ahi: Lectura para
    lo que paso leyendo, Vocabulario para lo curado/sugerido por la profe.
  - (+) Cero riesgo de regresion: el vocabulario ya guardado por OTRAS vias
    (clases de IA sin `skill`) sigue cayendo exactamente donde siempre --
    solo se excluye lo etiquetado `reading`.

_Ultima actualizacion: 2026-12-31 · Autor: Horus_

## ADR-014 — Tocar palabras para guardarlas, en TODO el contenido de lectura

- **Estado:** Aceptada (2026-12-31)
- **Contexto:** El tap-to-translate (ADR-011/012) solo vivia en Reading Lab.
  Joshua probo "Cuento" (features/story.js) y no pudo guardar palabras ahi --
  pidio explicitamente que la funcion este disponible "para todo el
  contenido", no solo una pantalla.
- **Decision:**
  1. Se extrajo el tokenizer (texto -> palabras tocables) de reading-lab.js a
     un modulo compartido nuevo, `features/tappable-text.js`
     (`tappableParagraph(text, {lang, userId, unit, className})`), para que
     cualquier pantalla lo use sin duplicar la logica de separar palabras de
     puntuacion/espacios.
  2. Se conecto en TRES pantallas mas, todas las que muestran un PASAJE de
     prosa en el idioma meta para leer:
     - `features/story.js` ("Cuento de la unidad"): `openStory(unit, userId)`
       gano un segundo parametro (antes no sabia quien era el alumno). Se
       actualizaron sus 2 llamadores (`map.js`, `unit-content.js`).
     - `features/close-reading.js` (analisis literario C1/C2): junta pasajes
       de VARIAS unidades, asi que `gatherPassages()` ahora guarda tambien
       `unitId` y `lang` de cada una (antes solo el TITULO de la unidad como
       texto suelto) para que la palabra caiga en el cuaderno de la unidad
       CORRECTA. `openCloseReading(userId)` gano su parametro; se planto
       `userId` de punta a punta: `main.js` (ruta `/mas` ahora pasa el
       usuario a `renderMore`) -> `more-screen.js` (`renderMore(container,
       user)`) -> `openCloseReading(user?.id)`. Antes esta pantalla ni
       siquiera tenia nocion de que usuario la abria.
     - `features/listening-lab.js`: la transcripcion que se revela al
       terminar el ejercicio (antes texto plano) ahora es tocable.
  3. NO se toco: burbujas de chat en vivo (conversacion/entrevista/roleplay,
     cambian constantemente, no son "texto para estudiar" fijo), ni las
     pantallas que YA usan `<span>` de colores para otra cosa --
     `speaking.js`, `reading-aloud.js`, `dictogloss.js` marcan acierto/error
     de pronunciacion o dictado letra por letra; envolver esas MISMAS
     palabras en un segundo sistema de `<span>` tocable chocaria
     visualmente con ese color-coding. Si Joshua los quiere cubiertos
     tambien, es una decision aparte (hay que resolver el choque visual
     primero, no es un simple copy-paste de `tappableParagraph`).
- **Consecuencias:**
  - (+) Una sola pieza (`tappable-text.js`) mantiene el comportamiento
    identico en las 4 pantallas -- un fix futuro (ej. un bug en el
    tokenizer) se arregla una vez, no 4.
  - (+) `close-reading.js` y `story.js` ahora reciben `userId` de verdad por
    primera vez, lo que deja la puerta abierta a futuras features que
    necesiten saber quien esta leyendo (antes ninguna de las dos lo sabia).
  - (-) Persiste el hueco en pantallas con color-coding propio (ver arriba);
    "todo el contenido" no incluye esas 3 pantallas todavia.

_Ultima actualizacion: 2026-12-31 · Autor: Horus_
