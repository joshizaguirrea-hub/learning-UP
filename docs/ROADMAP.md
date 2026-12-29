# Roadmap — Learning UP

> Backlog vivo del proyecto. Lo abierto y priorizado arriba; lo terminado se
> resume abajo y el detalle fino vive en `BITACORA.md` (el diario).

Version actual: **v0.386.0**  ·  Ultima actualizacion del roadmap: 2026-11-30

---

## Abierto — priorizado

###  ACCION MANUAL PENDIENTE (tu, Johsua) — redesplegar el Worker
- [ ] **Redesplegar `worker/bymax-worker.js` en Cloudflare** (v0.354.0). Se
      corrigio un bug de raiz en el Worker (no en el sitio estatico): su
      "regla de oro" global decia "responde SIEMPRE en espanol, el ingles va
      entre comillas", y esa regla le ganaba a cualquier instruccion del
      cliente -- por eso "Ejemplos en contexto" seguia mezclando idiomas
      ("Yo apply para un trabajo nuevo") aunque el codigo del sitio ya
      estuviera arreglado. El sitio estatico se autodespliega con cada push
      (GitHub Pages), pero el WORKER NO -- vive aparte en tu cuenta de
      Cloudflare y hay que pegarlo a mano. Pasos (ver `worker/README.md`,
      Paso 2): Cloudflare dashboard -> tu Worker -> "Edit code" -> borrar todo
      -> pegar el contenido de `worker/bymax-worker.js` -> "Deploy". Sin este
      paso, el fix de v0.353.0 (highlightFirstMatch, estructura/regla) sigue
      sin notarse porque la IA sigue recibiendo las instrucciones viejas.

### P0 — Rediseno de tarjetas estilo OpenEnglish (EN CURSO)
- [x] **`activityCard` nuevo** (`ui/hub-ui.js`): tarjeta panoramica grande con
      medallon circular del profe (retrato real, no fondo completo), check
      verde si completada, candado si bloqueada (antes un boton con
      `onclick: undefined` quedaba "vivo" sin hacer nada).
- [x] **`speaking-screen.js`** ("Habla con el profe") y **`unit-content.js`**
      ("Tu clase con el profe") migrados a `activityCard`; el hub circular
      "Bymax orbitando" de `unit-content.js` paso a mosaico de 6 tarjetas.
- [x] **Mathias modo "assistant"** (`worker/bymax-worker.js` +
      `features/speaking-assistant.js`): saluda segun la hora y PREGUNTA que
      quiere hacer el alumno en vez de chips de tema fijo. `voice-call.js`
      perdio el selector de tema que ya nadie llamaba (YAGNI).
- [x] **Ajustes de ancho**: `course-screen.js`/`course-cards.js`/`unit.js` ya
      no encierran su contenido en `max-w-4xl/5xl` interno, heredan el
      `max-w-[90rem]` del shell.
- [x] **2 rondas de feedback visual aplicadas**: medallon circular (no foto de
      fondo completo) y tarjeta protagonista con altura FIJA (antes un
      aspect-ratio se comia media pantalla en monitores anchos).
- [x] **Shadowing y Fluidez 4/3/2 eliminados de "Habla con el profe"**
      (v0.387.0, pedido directo de Joshua con captura). YAGNI completo: se
      borraron `features/shadowing.js`, `core/shadowing.js`,
      `tests/shadowing.test.mjs`, `features/fluency-42.js`,
      `core/fluency-42.js` y `tests/fluency-42.test.mjs` -- no quedaban
      huerfanos, solo se abrian desde esas 2 tarjetas. Quedan 2 tarjetas en
      la fila secundaria: Pronunciacion y Lecciones de tu vida.
- [x] **Pulido visual "mejor interfaz del mercado" -- Tanda 1** (v0.388.0).
      Auditoria primero: celebraciones (`ui/celebrate.js`+`confetti.js`),
      sonido (`ui/sound.js`) y transiciones de vista (`#app > * { animation:
      viewEnter }` en app.css) YA estaban implementados de antes -- no se
      reinvento nada, YAGNI. Lo que SI faltaba:
      - **Toggle de Sonido en Ajustes** (`ui/prefs.js: getSfxOn/setSfxOn` +
        fila nueva en Accesibilidad). Antes los dings de acierto/error/logro
        sonaban siempre, sin forma de apagarlos.
      - **Loading skeletons** (`ui/skeleton.js`, nuevo): silueta con shimmer
        mientras cargan `getStudentProfile`/`getCourseProgress` -- antes la
        pantalla se quedaba en BLANCO durante el await. Conectado en las 3
        puertas principales: `student.js` (inicio), `course-screen.js`,
        `speaking-screen.js`. FALTA conectarlo en el resto de pantallas
        async (job-screen, map, teachers, calendar...).
      - **Chip/badge unificado** (`ui/badge.js: chip()`, nuevo): un solo
        catalogo de tonos reusado por `bonusPill` (unit-content.js). FALTA
        migrar otros chips sueltos del resto del app a este mismo componente.
      - **Empty states con Bymax** (`ui/empty-state.js`, nuevo, con variante
        `illustrated: true`): reemplaza 4 copias duplicadas de `emptyState()`
        en `feedback-dashboard.js`, `notebook.js`, `passport.js` y
        `villain-gallery.js`. De paso se encontro y corrigio un EMOJI de
        trofeo en `villain-gallery.js` que violaba la regla "sin emojis" del
        proyecto (ver `ui/icons.js`).
      PENDIENTE (Tanda 2, si Joshua quiere seguir): rollout de skeletons y
      chips al resto de pantallas; revisar si quedan mas `emoji` sueltos como
      icono (ver el icono de trofeo hardcodeado en el header de
      `villain-gallery.js`, fuera de alcance de esta tanda).
- [ ] **Pushear los commits locales** a `origin/main` -- estan listos y
      validados pero aun no salieron del repo local.
- [ ] **Redesplegar el Worker en Cloudflare** con el nuevo `ASSISTANT_PROMPT`
      de Mathias (pegar `worker/bymax-worker.js` actualizado, ver
      `worker/README.md` Paso 2) -- sin esto el saludo/pregunta abierta de
      Mathias no se nota en produccion aunque el sitio estatico ya este al dia.
- [ ] **`job-screen.js` ("Prepara tu entrevista")** se quedo en `hubCard`
      cuadrada dentro de un `max-w-3xl` -- mismo problema de espacio vacio en
      monitor ancho que ya se arreglo en curso/speaking. Candidato natural
      para el siguiente salto a `activityCard` (Coach de Habla + CV Coach).
- [ ] **`floatingPop` ("Para pasar esta unidad": examen + mazos requeridos)**
      sigue en formato burbuja circular, a proposito (accesos secundarios de
      "ultima milla", se distinguen a proposito de las tarjetas principales).
      DECISION PENDIENTE de Joshua: dejarlo como esta, o unificarlo tambien a
      `activityCard` chico para que todo el hub hable el mismo idioma visual.
- [ ] **QA visual real** en `preview/speaking-screen-preview.html` y
      `preview/unit-content-preview.html` (ya existen) + confirmacion de
      Joshua sobre el resultado en vivo (login real) antes de dar por cerrada
      esta fase.

### P1 — Pulir lo que ya existe (rapido, alto impacto)
- [x] **Reto de verbos: ya no se reinicia + "ya dominado" en verde** (v0.352.0).
      Bug real reportado: `buildVerbChallenge` guardaba `idx`/`solvedCount`
      SOLO en memoria -- cambiar de app o de pantalla a medio reto lo
      reiniciaba desde "Reto 1", aunque ya hubiera acertado 1 o 2. Fix:
      autosave via `core/resume.js` (igual patron que vocab-class.js) +
      si el verbo YA esta dominado (`card.reps >= MASTER_REPS`) se muestra de
      una "\u00a1Ya dominas este verbo!" en vez de obligar a rehacer el reto
      completo cada vez que se reabre.
- [x] **Fuente mas amigable (menos fatiga visual)** (v0.352.0). Nunito ->
      Lexend en todo el body (Fredoka se mantiene para titulos). Lexend esta
      disenada por investigacion de legibilidad especificamente para reducir
      el cansancio visual en lectura -- pedido directo: "la letra me cansa
      la vista".
- [x] **"Ejemplos en contexto" (IA) en tarjetas individuales con el verbo
      resaltado** (v0.352.0, CORREGIDO en v0.353.0). Antes era UN bloque de
      texto plano numerado ("1. ... = ...\n2. ..."); ahora cada ejemplo es su
      propia tarjeta con audio + frase + traduccion, igual que ya tenian los
      ejemplos curados ("Ejemplos de uso") -- `ui/example-card.js` compartido
      por ambos.
      REGRESION encontrada y arreglada en v0.353.0: pedirle a la IA que ELLA
      MISMA envuelva el verbo con asteriscos (v0.352.0) causaba que a veces
      escribiera la frase MEZCLANDO idiomas ("Ella siempre *applies* para
      trabajos nuevos" -- spanglish), porque el prompt entero esta en espanol
      y la instruccion de formato confundia al modelo. Fix real: el resaltado
      ahora se hace EN CODIGO, no se le pide nada a la IA sobre formato --
      nuevo `core/ai-deepen.js: highlightFirstMatch()` busca la palabra
      objetivo (o sus formas flexionadas, ej. "apply"->"applies"/"applying"
      via `expandVerbForms()`, mismo patron de deteccion consonante+"y" que
      ya usaba `regularPastRule()` en `core/verb-tips.js`) y la envuelve ella
      misma con *asteriscos* ANTES de pintar. El prompt ahora solo exige
      "TODA la frase en el idioma meta, prohibido el spanglish" -- sin pedir
      ningun marcado, cero riesgo de confundir al modelo con dos pedidos a
      la vez.
      ADEMAS (pedido explicito, segunda vuelta): cada ejemplo ahora trae una
      ESTRUCTURA gramatical (chips de colores: Sujeto/Verbo/Objeto) y una
      REGLA opcional, pedidas a la IA en texto plano estructurado ("Sujeto =
      ... | Verbo = ... (tiempo) | Objeto = ...") y parseadas de forma
      tolerante (si el modelo no las manda, el ejemplo igual se muestra sin
      esas partes -- nunca se inventa contenido). `core/ai-deepen.js` quedo
      con `parseExampleItems` (ahora tambien extrae structure/rule),
      `highlightFirstMatch`, `expandVerbForms`; se elimino `stripMdKeepHighlight`
      (quedo sin uso con el nuevo diseno -- YAGNI). 14 tests en
      `tests/ai-deepen.test.mjs`, verificados a mano letra por letra (sin
      Node en esta maquina).
- [ ] **Desplegar el Worker con el limite de uso** (v0.316.0) y CONFIRMAR en
      Cloudflare que el binding `AUDIO_KV` existe (Workers & Pages -> tu
      Worker -> Settings -> Bindings). Sin ese binding el limite no se activa
      Y ademas se paga ~4x de mas en audio (sin cache: $0.71/alumno/mes; con
      cache: $0.18). Ver `worker/README.md`, paso 3.7.
- [x] **Desplegar el Worker con el limite de uso** (v0.316.0) y CONFIRMAR en
      Cloudflare que el binding `AUDIO_KV` existe. HECHO 27-Oct: binding
      confirmado (`AUDIO_KV` -> `bymax-audio`), Worker desplegado y la barra
      "Uso de IA de hoy" ya pinta en Ajustes (prueba de circuito completo).
- [ ] **Pre-generar el audio del catalogo** con `tools/pregen_audio.py`.
      MEDIDO (no estimado): 2.757 frases unicas, 45.896 caracteres, **$0.69**
      una sola vez -- no los $4.86 que decia este roadmap, que venian de
      suponer 3.600 frases largas. Requiere `ADMIN_KEY` en el Worker y en el
      entorno; sin ella el propio rate limiting corta a las 60 frases.
      No se puede lanzar desde la maquina de Walmart (el proxy bloquea el
      Worker).
- [x] **Banco de ubicacion en fr / pt / it** (v0.348.0). HECHO: 15 preguntas
      por idioma (A1/A2/B1 x grammar/vocabulary/reading/speaking/writing),
      escritas en el idioma meta (no traducidas del ingles), etiquetadas con
      `lang: "fr"/"it"/"pt"` en `data/placement-questions.js`. Verificado con
      `tools/check_placement_lang.py`: ya no aparecen en "sin examen propio".
      Los 3 idiomas ahora SI hacen el examen adaptativo real en vez de
      saltarselo y creerle a la autoevaluacion. Techo B1 a proposito (el
      contenido de esos 3 idiomas no pasa de A1 todavia -- `levelAvailableFor`
      ya se encarga de no prometer un nivel que no existe).
- [x] **Extender el cierre `sessionEnd` al resto de ejercicios** (v0.308.0). Las
      6 competencias ya felicitan + preguntan "\u00bfseguir?" + dejan elegir nivel.
      El pegamento vive UNA vez en `ui/practice-end.js`. Faltan los labs
      secundarios (`dictogloss`, `grammar-input`, `writing-drills-player`,
      `pronunciation-lab`, `checkpoint`), que no son los POPs principales.
- [x] **Panel de niveles por competencia** (v0.313.0). Ajustes -> "Nivel de
      practica": las 6 competencias con su deslizador 1..10, editable sin tener
      que terminar una clase. `features/skill-levels.js`.
- [x] **Boton "Ajustar mi plan"** en el coach del dia (v0.305.0). Reusa el flujo
      de onboarding (`/examen`), que al terminar SOBREESCRIBE el plan (meta /
      tiempo / nivel). Nota: las cuentas viejas sin plan YA no quedan sin coach
      -> `coachCard` autogenera un plan por defecto desde el `cefr`; este boton
      permite afinarlo cuando cambie la meta o el tiempo.
- [x] **Coach "Empezar la clase" lanza DIRECTO la actividad** (v0.386.0).
      Se extrajo `openSkillActivity(unit, skill, opts)` de adentro de
      `skillPop()` (unit-content.js) a una funcion exportada -- UNICA fuente
      de verdad de "que pantalla abre cada competencia", reusada por la
      rueda del hub Y por el coach. El boton del coach ya NO navega a
      `/competencia/:skill` (una pantalla generica que ni siquiera leia el
      `?unit=` que le mandaban -- bug real encontrado de paso) sino que abre
      la actividad real de una vez. Tambien se extrajo `maybeShowUnitReport`
      para que el boletin se abra igual al completar, sin pasar por el hub.
- [x] **Reading/Listening -> cuaderno de errores** (v0.313.0). Los labs de
      opcion multiple ya registran sus fallos con su `skill`, asi que esas
      pestanas del cuaderno dejan de estar vacias. El `why` usa la explicacion
      real de la pregunta, no un texto generico.
- [ ] **Meta diaria por POPs individuales** (hoy cuenta lecciones completas,
      `course_progress`, no ejercicios sueltos).

### P2 — Contenido nuevo (mas trabajo, mas valor para alumnos)
- [x] **Frances A1** (fr1-fr8) **COMPLETO** (v0.313.0). Arco entero: saludos +
      etre / familia + posesivos / rutina + pronominales / comida + partitivos /
      casa + il y a / compras + demostrativos / ocio + faire-aller / pasado +
      passe compose. Idioma PUBLICADO (`enabled: true`).
- [x] **Frances A2** (v0.351.0). 8 unidades nuevas (fr9-fr16). OJO: el A1 de
      frances YA cubria passe compose con avoir Y etre (mas avanzado que it/pt
      A1 en ese punto), asi que el salto de A2 no repite eso -- va directo a:
      l'imparfait (describir el pasado/habitos, vs. passe compose), en voyage
      (futur proche: aller + infinitif), en ville (imperatif + preposiciones),
      la sante (devoir + avoir mal a), faire des projets (futur simple --
      contraste deliberado con el futur proche de fr10, para que el alumno
      entienda CUANDO usar cada uno), comparaisons (comparatif/superlatif),
      le travail ('depuis' + presente para duracion), le temps libre et le
      sport (adverbios de frecuencia + ne...jamais). 192 actividades nuevas,
      96 vocab nuevo, sin colisiones de id. `tools/check_level_offer.py`
      confirma: fr ya NO se ajusta a A1 cuando se pide A2 -- los 3 idiomas no
      ingleses (fr/it/pt) quedan simetricos en A1+A2.
- [x] **Japones A1 (ja1-ja8) COMPLETO y PUBLICADO** -- esta linea estaba
      DESACTUALIZADA (decia "falta contenido"): las 8 unidades existen,
      estan registradas en `units/index.js`, `enabled: true` en
      `languages.js` y "ja" ya esta en el mapa `SPEECH` (`unitTts`/`unitMic`
      -> `ja-JP`). Ademas de las unidades, japones tiene MAS trabajo
      dedicado que fr/it/pt porque usa 3 sistemas de escritura: romaji
      primero para hablar/vocabulario (ADR-008), laboratorio de Hiragana
      propio (`/escritura`, 46 sonidos del gojuon con SRS), listening y
      speaking ESCALONADOS especificos (`core/listening-ja.js`,
      `core/speaking-ja.js`) en vez de los genericos. Detalle de fases
      (Hiragana completo: Fase 0-1 HECHAS; Katakana, trazos, Kanji N5:
      Fases 2-4 pendientes) vive en `docs/ROADMAP-JAPONES.md`, que es la
      fuente de verdad para japones -- esta lista general solo resume
      "tiene contenido si/no".
- [x] **Portugues A2** (v0.350.0). 8 unidades nuevas (pt9-pt16): o fim de
      semana passado (preterito perfeito -er/-ir + irregulares ir/fazer/
      estar), viagem (mas irregulares: vim/pude/quis/disse/tive), na cidade
      (imperativo com você + preposições), a saude (dever + estar com dor
      de), fazer planos (futuro proximo: ir + infinitivo, no futuro simples
      -- e o que se usa de verdade no pt-BR falado), comparações
      (comparativo/superlativo), o trabalho ('há' + presente para duração),
      tempo livre e esporte (adverbios de frequencia). 192 actividades
      nuevas, 96 vocab nuevo, sin colisiones de id.
      `tools/check_level_offer.py` confirma: pt ya NO se ajusta a A1 cuando
      se pide A2.
- [x] **Italiano A2** (v0.349.0). 8 unidades nuevas (it9-it16): il weekend
      scorso (passato prossimo con ESSERE + concordanza del participio), in
      viaggio (participi irregolari: fatto/preso/visto/letto/stato), in citta
      (imperativo informale + preposizioni di luogo), la salute (dovere + mi
      fa male), fare progetti (futuro semplice), paragoni (comparativo/
      superlativo), il lavoro ('da' + presente para duracion), tempo libero e
      sport (avverbi di frequenza). 192 actividades nuevas, 96 vocab nuevo,
      sin colisiones de id (ver tools/check_topic_verbs.py + chequeo manual).
      `tools/check_level_offer.py` confirma: it ya NO se ajusta a A1 cuando se
      pide A2 -- tiene contenido real detras.

### P3 — QA / calidad
- [ ] **Instalar Node en la maquina de trabajo.** `npm test` (los 29 tests de
      `tests/`) y Playwright NO se pueden correr: no hay `node` en el PATH.
      Mientras tanto la red de seguridad son los validadores de `tools/`, que
      cubren sintaxis e integridad de contenido pero NO logica.
- [ ] **Probar la voz fr-FR en navegador** recorriendo fr1/fr2: lectura,
      glosario, POP "Palabras" y actividades deben sonar en frances.
- [ ] **QA de microfono** (v0.266) en Chrome: avisos no-speech / permiso /
      idioma no soportado / red, en la clase con IA.
- [ ] **Validar voces it/pt/fr** recorriendo unidades: lectura, dialogos,
      glosario, gramatica y actividades deben sonar en el idioma meta.

---

## Enviado recientemente (resumen — detalle en BITACORA.md)

- [x] **v0.397.0 — Un solo tamano de tarjeta para los 3 carriles grandes.**
      Joshua: "necesito las tarjetas de igual tamano, para que los carriles se
      vean bonitos". El problema real no era DENTRO de cada carril (eso ya
      quedaba parejo tras v0.395/v0.396) sino ENTRE carriles: "Tu unidad"
      (competencias) tenia tarjetas grandes, "Actividades extra" chicas,
      "Resumen de la unidad" medianas -- el conjunto se veia disparejo al
      bajar la pantalla. Nueva constante `BIG_CARD_CLS` (`w-80 sm:w-96 h-28
      sm:h-32`) aplicada a los 3 carriles de tarjetas grandes. Los carriles de
      pastillas (Bonos/Verbos de este tema) no cambian -- son etiquetas
      cortas, no tarjetas.

- [x] **v0.396.0 — Boletin y Cuaderno quedan del mismo alto en su carril.**
      Joshua reporto que seguian viendose dispares tras v0.395.0 (el carril de
      competencias ya quedo bien, pero "Resumen de la unidad" no): "Boletin de
      la unidad (resumen)" se parte en 2 lineas y "Cuaderno de la unidad" en
      1, y sin una altura FIJA en el contenedor cada boton media lo que media
      su propio texto. Se agrega `h-20 sm:h-24` a la celda del carril en
      `unit-content.js`: ahora ambos botones quedan exactamente del mismo
      alto, con su contenido centrado.

- [x] **v0.395.0 — Las tarjetas de competencias ya no truncan texto, mismo tamano.**
      Pedido de Joshua: en el carril "Tu unidad", subtitulos largos (Gramatica
      y estructuras, Comprension de lectura, Comprension auditiva) se
      cortaban a la mitad ("Comprens...") y las tarjetas se veian de tamanos
      distintos. Fix en `ui/hub-ui.js::activityBanner`: subtitulo pasa de
      `truncate` (1 linea) a `line-clamp-2` (2 lineas completas, mismo patron
      ya usado en `activityCard`/`close-reading.js`/`role-play.js`), y la
      tarjeta crece de `h-24/h-28` a `h-28/h-32` para darle sitio. En
      `unit-content.js` el contenedor de cada tarjeta pasa de `w-72/w-80` a
      `w-80/w-96`. Todas las tarjetas del carril quedan con el mismo ancho y alto.

- [x] **v0.394.0 — Boletin + Cuaderno en su propio carril, al final de la unidad.**
      Pedido de Joshua: mismo formato de carril (flechas, titulo) que Bonos/
      Verbos del tema, pero para "Boletin de la unidad" y "Cuaderno de la
      unidad". Se mueven de media pantalla al FINAL (despues de Bonos/Verbos
      del tema): son el cierre/repaso de la unidad, no un tramite a mitad de
      camino. `boletinButton()`/`notebookButton()` ya no cargan su propio
      margen superior -- el espaciado lo pone la seccion contenedora, igual
      que los demas carriles.

- [x] **v0.393.0 — 3 carriles mas en la unidad: actividades extra, bonos y verbos del tema.**
      Pedido de Joshua: ademas del carril de competencias (v0.392.0), cada
      grupo de la pantalla de unidad tiene su PROPIO carril horizontal con
      flechas y titulo. 1) "Tu unidad (<nombre>)" -- las 6 competencias, con
      el nombre real de la unidad en el titulo. 2) "Actividades extra" --
      cuento, videollamada, input gramatical, pronunciacion/repaso (antes
      grilla 2x2/4). 3) "Bonos" y "Verbos de este tema" -- las pastillas de
      mazos opcionales (antes flex-wrap), utiles sobre todo en unidades con
      muchos bonos. `miniPop()` ajustado a `w-full h-full` para llenar su
      celda de ancho fijo dentro del carril.

- [x] **v0.392.0 — El carril de competencias va SOLO dentro de la unidad, con flechas.**
      Correccion de Joshua sobre v0.391.0: el carril de habilidades NO debe
      vivir en Inicio ni en "Tu curso" (ahi solo va el mosaico de unidades) --
      se revierte `features/skill-lane.js` de esas pantallas y se borra el
      archivo (quedaba huerfano). En su lugar, las 6 competencias DENTRO de
      cada unidad (`features/unit-content.js`) pasan de lista vertical a
      CARRIL HORIZONTAL con flechas izquierda/derecha (nuevo `ui/carousel.js`,
      presentacion pura y reusable: recibe tarjetas ya armadas, las envuelve
      en scroll horizontal + 2 botones que mueven el scroll, y los deshabilita
      solos en cada extremo). Se revierte tambien `comingSoon` de "literature"
      en skill-meta.js (ya no la consumia nadie).

- [x] **v0.391.0 — Carril de competencias por habilidad (Grammar, Vocabulary...).**
      Pedido de Joshua, inspirado en la caratula de otra app: tarjetas de
      colores por competencia ("Grammar Boost", "Word Mastery"). Resulto que
      YA EXISTIA todo el motor -- `features/competency.js` (#/competencia/:skill)
      y `data/skill-meta.js` (gradiente + icono + nombre por competencia) --
      pero NINGUN boton de toda la app llevaba ahi, era una funcion huerfana.
      Nuevo `features/skill-lane.js`: un solo componente con dos variantes
      ("compact" en Inicio, "full" en Tu curso), mismo origen de datos
      (SKILL_META) para no duplicar la lista de competencias. Se agrega
      `comingSoon: true` a "literature" (unica competencia sin NINGUN
      lesson.skills todavia, para cualquier nivel/idioma) y el carril la
      excluye para no prometer una pantalla vacia.

- [x] **v0.390.0 — Chat de ajustes en lenguaje natural para el CV generado.**
      Pedido de Joshua: "si veo que no se agrego mi nombre o mi correo, poder
      decirlo, igual que hablo contigo". Tras generar el CV de alta calidad
      (v0.389.0), el alumno puede pedir correcciones puntuales ("no veo mi
      nombre", "agrega mi LinkedIn", "hazlo mas corto"...) en un mini chat.
      Nuevo `features/cv-chat-refine.js`: cada turno manda el CV ACTUAL
      completo + el pedido (autocontenido, sin depender de un historial
      largo), la IA responde con una nota corta + el CV completo actualizado.
      El resultado y el boton de guardar se re-pintan con la version mas
      reciente cada vez; el chat conserva su historial visual.

- [x] **v0.389.0 — Flujo inteligente del CV: ATS -> reestructura -> ¿guardar? -> guia de Mathias.**
      Pedido de Joshua: un solo flujo de punta a punta. 1) Sube el CV en "CV de
      alta calidad" (cv-coach.js), la IA lo corrige para pasar el filtro ATS y
      lo reestructura (prosa, estandares). 2) Al terminar, se CONSULTA si
      quiere guardarlo (nuevo `features/cv-save-guide.js`, consentimiento
      explicito, mismo patron que los datos de contacto). 3) Si acepta, se
      guarda en `student_profiles.cv_text` (mismo campo de Busca empleo) y
      Mathias arma DE INMEDIATO una guia general de puntos fuertes + plan de
      entrevista (reusa `core/interview-plan.js`, v0.388.0). 4) Cuando el
      alumno tenga una vacante concreta y quiera practicar, sigue pudiendo
      pedirle a Susan un plan AJUSTADO a esa vacante exacta (sin cambios, ya
      existia) y hacer el simulacro real. 5) Al terminar, Mathias pule errores
      y puntos debiles (v0.387.0). Refactor de paso: `buildResultBlock`/
      `stripMd`/`documentButtons` se mudan a `features/ai-result-block.js`
      (antes vivian en cv-coach.js) para que cv-save-guide.js, cv-coach.js e
      interview.js los reusen sin crear un ciclo de imports.

- [x] **v0.388.0 — Plan de preparacion de entrevista con el CV guardado.**
      Pedido de Joshua: ademas del refuerzo post-entrevista con Mathias
      (v0.387.0), ahora Susan arma un plan ANTES de empezar el simulacro
      (`features/interview.js::renderSetup()`), usando el CV guardado en
      Busca empleo (`student_profiles.cv_text`) o uno pegado al momento
      (efimero, no se guarda). El plan trae: fortalezas del CV para ESE
      puesto, preguntas probables, historias STAR sugeridas, temas a repasar
      y una cosa a cuidar. Nuevo `core/interview-plan.js` (prompt puro). Se
      exportan `buildResultBlock`/`stripMd` de `cv-coach.js` para reusar el
      mismo bloque de resultado (copiar/descargar), sin duplicar UI.

- [x] **v0.387.0 — Mathias usa el CV para armar el plan post-entrevista.**
      Pedido de Joshua: Susan sigue siendo la DUENA de la entrevista de
      principio a fin; al terminar, Mathias (ya conectado con la bitacora de
      errores/areas flojas desde v0.311-ish, ver `speaking-assistant.js`)
      ahora TAMBIEN lee `student_profiles.cv_text` (si el alumno lo guardo en
      "Busca empleo") para resaltar sus fortalezas y armar, junto con los
      errores puntuales, un plan de mejora concreto. Solo LECTURA de un dato
      ya persistido -- no se guarda nada nuevo, respeta la regla de CV
      efimero de `cv-coach.js`. Si no hay CV guardado, se lo ofrece pedir en
      el chat UNA vez, sin insistir. Nuevo `core/cv-snippet.js` (recorte
      compartido CV -> prompt de la IA + tarjeta visual del sidebar). Tarjeta
      "Fortalezas de tu CV" agregada a `coach-sidebar.js`. De paso, se
      corrigio un comentario viejo en `ui/robot-prefs.js` que aun decia
      "Lucien" para el rol de entrevistas (el default real es Susan).

- [x] **v0.386.0 — Coach: "Empezar la clase" lanza DIRECTO la actividad.**
      Ver detalle arriba (P1). Bug real de paso: la ruta vieja ni siquiera
      leia el parametro de unidad que le mandaban.

- [x] **v0.385.0 — Katakana completo (Fase 2 de japones).** Las 46 sonidos
      base del gojuon en katakana, con ejemplos de palabras prestadas
      (cafe, hotel, robot...). Motor (`core/kana-lab.js`) GENERALIZADO para
      aceptar cualquier catalogo (ya no esta atado a Hiragana) y UI de
      "Escritura japonesa" con pestanas Hiragana/Katakana. Detalle completo
      en `docs/ROADMAP-JAPONES.md`, Fase 2.

- [x] **v0.384.0 — Bug de microfono en Vocabulario: la voz de la IA se
      mezclaba con la del alumno.** Reportado por Johsua: al tocar "Repetir
      palabra" en el POP de vocabulario (pestana "Aprende"), se escuchaba un
      audio enredado entre la voz de la profe y la del alumno. Causa real en
      `features/vocab-class.js: repeatMic()`: el boton llamaba `say(w.clean)`
      (la IA repite la palabra) y 800ms despues arrancaba el microfono -- si
      el audio (sobre todo TTS en la nube) tardaba mas de 800ms en terminar,
      el microfono grababa la bocina todavia sonando, mezclada con la voz del
      alumno. Fix: se quita el `say()` de `repeatMic()` (la palabra ya se dice
      sola al entrar a la pantalla y hay un boton "Escuchar" aparte) y se
      agrega `stopVoice()` antes de escuchar, por si quedaba sonando algo de
      "Escuchar"/"Lento". Ahora el boton del microfono SOLO escucha al
      alumno, nunca reproduce audio de la IA.

- [x] **v0.316.0 — Limite de uso en el Worker (anti-abuso).** OpenAI es
      prepago: un alumno normal cuesta ~$0.18/mes, pero uno con un script a
      3 h/dia cuesta ~$11 — mas que una suscripcion de $5. No habia NINGUN
      rate limiting. Ahora: 60 peticiones de IA por IP y dia (variable
      `LIMITE_DIARIO`), reusando el binding `AUDIO_KV`. El audio en cache NO
      cuenta (repasar es gratis) y si KV falla no se bloquea a nadie.

- [x] **v0.315.0 — El listening de fr/it preguntaba por articulos.** El
      generador (`data/listening-gen.js`) nacio para ingles: en fr/it tomaba la
      primera palabra del termino, que es el articulo ("la mere" -> "la"), asi
      que 11 unidades hacian elegir entre "le", "la" y "les". Ademas el audio
      estaba fijado a `en-US` (frases francesas con voz inglesa). Arreglado y
      blindado con `tools/check_listening.py`, probado con 3 sabotajes.

- [x] **v0.313.0 — Frances A1 COMPLETO + panel de niveles + cuaderno de
      Reading/Listening.** Las 8 unidades de frances con contenido real (24
      actividades cada una) y el idioma PUBLICADO. En Ajustes, nueva tarjeta
      "Nivel de practica": las 6 competencias con su deslizador 1..10, sin
      tener que terminar una clase para tocarlos. Y los labs de opcion multiple
      ya alimentan el cuaderno de errores: esas dos pestanas dejan de estar
      vacias.

- [x] **v0.312.0 — Modo inmersion + Frances A1 (2/8) + POP "Palabras".** Las
      etiquetas visibles ya no estan hardcodeadas en ingles. TRES capas
      separadas: contenido del curso (siempre idioma meta, lo manda
      `unit.language`), nombres de competencia (`skillLabel` en
      `data/skill-meta.js`) y navegacion (`uiLabel` en `data/ui-labels.js`,
      NUEVO). Las dos ultimas obedecen al interruptor **Modo inmersion** de
      Ajustes (`getImmersion` en `ui/prefs.js`), **apagado por defecto**: la
      navegacion va en la L1 del alumno porque un A1 que no sabe donde hacer
      clic abandona. Ademas: la IA ya no pide lexico que no enseno (el `topic`
      lleva el glosario), POP "Palabras" con audio (`features/vocab-help.js`) y
      el boton de altavoz avisa cuando esta cargando. Nuevo
      `tools/check_unit_content.py` (valida content-audit sin Node).

- [x] **v0.311.0 — El profe de entrevistas: Susan → Lucien.** Nombre, voz
      (shimmer → echo, masculina) y textos en masculino. Migracion para quien
      ya tenia "Susan" guardado, sin pisar nombres custom.
      **Pendiente: el avatar 3D sigue siendo femenino** (ver BITACORA).

- [x] **v0.310.0 — Compartir la app.** Tarjeta "Invita a alguien" en #/mas:
      enlace + copiar + WhatsApp + correo + QR + c-mo instalarla segun la
      plataforma (en iOS avisa que tiene que ser Safari). La app no esta en
      tiendas, asi que el enlace y el QR SON el canal de distribucion.

- [x] **v0.309.0 — Los profes se llaman por SU nombre.** "Bymax" es solo el
      nombre interno del motor. Los prompts del Worker usan `{TEACHER}` y el
      cliente manda quien habla: Megan (cursos), Mathias (speaking), Lucien
      (entrevistas/CV). Nuevo `tools/check_persona.py` para que no recaiga.
      **OJO: requiere redesplegar el Worker en Cloudflare.**

- [x] **v0.308.0 — Las 6 competencias cierran con dificultad.** Antes solo
      Grammar. Nuevo `ui/practice-end.js` (pegamento reusable) y palancas
      REALES para ejercicios deterministas: `levelShape(n)` (velocidad de voz,
      ayudas, distractores, repeticiones) y `scaleCount(n,min,max)`. En
      Listening el nivel se oye literalmente. Nuevo `tools/check_paths.py`.

- [x] **v0.307.0 — La dificultad va POR COMPETENCIA.** El nivel 1..10 ya no es
      global: cada competencia (Grammar / Vocabulary / Reading / Listening /
      Writing / Speaking) recuerda el suyo, por usuario e idioma. Puedes ir en 7
      de Reading y en 3 de Listening. Ademas `difficultyPrompt(n, skill)` sabe
      QUE significa subir la exigencia en cada musculo (listening acelera;
      writing pide textos mas largos; reading pasa a inferencia...).

- [x] **v0.306.0 — Cierre de clase + dificultad 1..10.** La clase con la profe
      no terminaba, se abandonaba: "Terminar y guardar" cerraba el modal en seco.
      Ahora felicita (confeti), pregunta **"¿Quieres seguir practicando?"** y deja
      elegir la intensidad **1..10**; si acepta, la profe da otra tanda SIN cerrar
      la ventana. Nuevos `core/difficulty.js` (puro, 10 escalones + `suggestNext`)
      y `ui/session-end.js` (pantalla de cierre compartida). La dificultad viaja
      dentro del `topic` -> **no hace falta redeploy del Worker**.

- [x] **v0.304.0 — Voz del coach del dia con UNA sola voz de mujer.** El saludo
      ("Buenas tardes, Joshua...") sonaba con 3 voces (es+en+hombre) porque
      `speakRobot` partia por idioma y algunos trozos traian audio masculino
      cacheado. Cambiado a `speakMono` (una peticion, una voz). CONFIRMADO OK.
- [x] **v0.303.0 — Voz por profe por defecto.** Con OpenAI TTS activo el Worker
      ignora `gender` y usa `ttsVoice || 'alloy'`; el contenido sin voz explicita
      sonaba masculino. Fix en `cloud-tts.js`: default = Megan (`nova`, mujer);
      personajes hombres de dialogo (`gender:'M'`) -> `onyx`.
- [x] **v0.302.0 — Cuaderno por pestanas** (Gramatica/Vocabulario/Lectura/
      Listening/Escritura/Speaking + Todos); cada error se etiqueta con su skill.
- [x] **v0.296.0 — Cuaderno de errores por unidad** (acumulativo) + la profe
      ENSENA la palabra cuando el alumno la pide + pronombres/vocab del capitulo.
      (Requirio redeploy del Worker — hecho 2026-08-19.)
- [x] **v0.288-0.295 — Profe 3D** (retratos por rol, avatar animado en entrevista,
      lip-sync, saludo con la mano, 3 voces por profe).
- [x] **v0.244-0.246 — Voz fluida + cuestionario/plan de estudio + Coach del dia.**
- [x] **Italiano A1 (8/8) y Portugues A1 publicados**; i18n del motor de voz
      (it/pt/fr/ja suenan en su idioma). Ver `docs/AUDITORIA-VOZ-2026-07-31.md`.

---

## Notas de arquitectura utiles

- **El contenido que ve el alumno NO es el que esta en los archivos.**
  `data/units/index.js` aplica generadores en cadena:
  `.map(withClozeChoices).map(withListening).map(withTest)`. Auditar solo
  `data/units/*.js` da una foto FALSA (me paso: conte 1 leccion de listening
  cuando habia 78). Para medir de verdad hay que simular los generadores.
- **Los generadores nacieron para INGLES.** Al tocarlos, probar siempre con
  fr/it/pt: el glosario de fr/it guarda el genero en el termino ("la mere",
  "il pane") y cualquier heuristica de "primera palabra" se queda con el
  articulo. Ver `PARTICULAS` en `listening-gen.js`.

- **Si un cambio "no se ve": `git status` ANTES de teorizar.** El deploy es
  GitHub Pages desde `main`, asi que un archivo modificado sin commitear = el
  navegador muestra la version PUBLICADA. Probar en incognito NO descarta esto
  (limpia el navegador, no el servidor). Para ver cambios locales:
  `python -m http.server 8777` en la raiz y abrir `localhost:8777`
  (con `?preview=1` para los idiomas en `draft`). El `sw.js` es network-first,
  asi que casi nunca es el culpable.
- **Idioma de los textos: TRES capas, no una.** (1) Contenido del curso ->
  SIEMPRE en idioma meta, lo manda `unit.language`. (2) Nombres de competencia
  -> `skillLabel(key, lang)` en `data/skill-meta.js`. (3) Navegacion ->
  `uiLabel(key, lang)` en `data/ui-labels.js`. Las capas 2 y 3 obedecen a
  `getImmersion()` (`ui/prefs.js`); un solo helper decide, `navLang(unit)` en
  `features/unit-content.js`. `SKILL_META[key].label` (ingles) es el nombre
  CANONICO para prompts del Worker y reportes: NUNCA pintarlo al alumno.
- **Las funciones de voz devuelven `cancel()`, NO una promesa.** `speak()`,
  `speakMono()`, `speakSequence()` y `speakSmart()`: hacerles `await` se
  resuelve al instante. Para saber cuando TERMINO el audio usa `cloudSpeak()`
  de `ui/cloud-tts.js` (esa si devuelve Promise) o sondea
  `speechSynthesis.speaking`. Para anticipar audio de nube: `prefetchCloud()`,
  con el MISMO lang base y `rate` que la reproduccion (si no, otra clave de
  cache y la precarga no sirve).
- **El `topic` de la clase se recorta a ~695 chars.** Lo que va al final se
  PIERDE. En `skillFocus()` (`features/skill-class.js`) el orden es
  tema -> regla -> VOCABULARIO -> ejemplos -> errores -> forma: el glosario va
  tercero porque sin el la IA pide producir palabras que nunca presento.
- **Una unidad entra a `units/index.js` cuando tiene CONTENIDO.** Registrar un
  cascaron (`vocab: []`, `lessons: []`) hunde el score de `content-audit` (la
  completitud se promedia sobre todas) y le promete al alumno una leccion que
  no existe. Molde: `pt1-ola.js`. Validar con `tools\check_unit_content.py`.

- **Niveles de practica 1..10:** `src/core/difficulty.js` (PURO). Eje distinto al
  MCER: el MCER dice DONDE esta el alumno, el 1..10 cuanto quiere sudar hoy.
  **Es POR COMPETENCIA**, no global: `makeSkillKey(userId, lang, skill)` +
  `getSkillLevel` / `setSkillLevel` / `allSkillLevels` (localStorage).
  `difficultyPrompt(n, skill)` se anexa al `topic` de la sesion (el Worker corta
  a 700 chars: `bymax-session.js` RESERVA el espacio antes de recortar el tema).
  `suggestNext(nivel, pct)` solo PRESELECCIONA; la ultima palabra es del alumno.
- **Cierre de practica:** `src/ui/session-end.js` `sessionEnd(cfg)` -> Promise
  `{again, level}`. Activalo en una sesion con `askMore: true` + `level10` +
  `skill`. En `bymax-session.js`, `practiceLevel = 0` significa "no inyectar
  dificultad" (asi conversacion/cuento/entrevista siguen intactos).
- **Cierre en LABS deterministas:** `src/ui/practice-end.js`
  `practiceEnd({skill, unit, userId})` -> `{level, shape, show()}`. Encapsula
  leer-mostrar-persistir. Ahi el nivel NO es un prompt: `shape` trae las
  palancas (`rate`, `hints`, `maxOptions`, `repeat`) y hay que RELEERLO en cada
  ronda (`buildRound()`), porque el alumno pudo cambiar de nivel.
- **Compartir / distribucion:** `core/share-app.js` (puro: URL, textos, pasos
  de instalacion por plataforma) + `features/share-app.js` (modal). La app se
  reparte por ENLACE y QR, no por tiendas. `APP_URL` es la fuente unica de la
  direccion publica: si cambia el hosting, se toca ahi y nada mas.
- **Nombres de los profes:** "Bymax" es el nombre INTERNO del motor (archivos,
  variables, el subdominio del Worker). El alumno habla con **Megan** (cursos),
  **Mathias** (speaking) o **Lucien** (entrevistas/CV), y puede renombrarlos en
  Ajustes. Fuente de verdad: `getTeacherName(role)` en `ui/robot-prefs.js`.
  NUNCA escribas el nombre a mano en un texto visible. Los prompts del Worker
  llevan `{TEACHER}` y se sustituyen con `body.teacher`. Verifica con
  `tools/check_persona.py`.
- **Validadores (correlos todos antes de publicar):** `tools/check_js.py`
  (sintaxis), `tools/check_imports.py` (referencias sin importar),
  `tools/check_paths.py` (que la ruta importada EXISTA; los otros dos no lo
  ven), `tools/check_persona.py` (que no se filtre "Bymax" al alumno) y
  `tools/stamp_version.py --check` (version sincronizada).
- **Idioma meta por unidad:** `unit.language` ("en" | "pt" | "it" | "fr" | "ja").
  Helpers en `src/data/languages.js`: `unitTts(unit)` (voz), `unitMic(unit)` (STT).
- **Feature flags de idioma:** `LANGUAGES` en `languages.js`. `draft: true` =
  oculto al publico, visible en preview (`ui/nav.js: isPreview`).
- **Motor de voz:** `src/ui/speech.js`.
  - `speakMono(text, lang, opts)` -> UNA peticion, UNA voz. Usar para texto de la
    profe que mezcla es/en y debe sonar con una sola voz.
  - `speak()` / `speakSequence()` / `speakRobot()` -> PARTEN por idioma en varias
    voces. NO usar para saludos/instrucciones que deban ir con una sola voz.
- **Voz por profe:** `src/ui/robot-prefs.js` `ROLE_TTS_VOICE` (course=nova Megan,
  speaking=onyx Mathias, interview=echo Lucien) + `teacherVoice(role)`. Con
  OpenAI activo el Worker usa `ttsVoice` (no `gender`); default en `cloud-tts.js`.
- **Convencion i18n:** en cada feature, `const tts = unitTts(unit)` y se pasa
  como `lang` a las funciones de voz.
- **Sin emojis en archivos** (un hook los quita). Sin build (100% estatico).
- **Validadores:** `.venv\Scripts\python tools\check_js.py <archivo>` y
  `tools\check_imports.py`. **Tests:** `npm test` (unit) + Playwright (`tests-e2e/`).
- **Deploy:** push a `main` -> GitHub Pages auto. Worker: copiar `worker/
  bymax-worker.js` al dashboard de Cloudflare (ver `worker/README.md`).
