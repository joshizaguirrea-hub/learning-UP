// bymax-worker.js — Cloudflare Worker: cerebro de los profes IA (chat + voz).
//
// NOTA DE NOMBRES: "bymax" es el nombre INTERNO del motor (archivo, variables,
// subdominio). El ALUMNO nunca debe leerlo: habla con Megan (cursos), Mathias
// (speaking) o Susan (entrevistas). Por eso los prompts traen el placeholder
// {TEACHER}, que se sustituye con el nombre que manda el cliente.
//
// Endpoints (POST):
//   /       -> CHAT: OpenAI (GPT-4o-mini, secret OPENAI_API_KEY) PRIMERO para
//              TODO el chat (incluye Mathias/speaking); Gemini (GEMINI_API_KEY)
//              es el respaldo si OpenAI falla o no esta configurado. Sin
//              ninguna de las dos keys, no hay chat de pago (ver handleChat).
//   /tts    -> VOZ: texto -> audio
//              ESPANOL: Google Cloud TTS (voz latina natural, secret GOOGLE_TTS_KEY)
//                       fallback -> Google Translate TTS (robotico) si algo falla.
//              INGLES : Google Chirp3-HD (voz humana, con genero y velocidad) si
//                       hay GOOGLE_TTS_KEY; fallback -> Deepgram Aura (binding "AI").
//
// CACHE (opcional): si existe el binding KV "AUDIO_KV", cada audio generado se
// guarda por hash(lang+voice+text). Como los textos de la app son fijos, cada
// audio se genera UNA sola vez -> costo ~$0 y carga instantanea. Si el binding
// no existe, el Worker funciona igual (solo se salta el cache).

const MODEL = "gemini-flash-latest";   // alias rolling de Google al flash actual (2.0 y 2.5 bloqueados para cuentas nuevas)
const TTS_MODEL_EN = "@cf/deepgram/aura-1";         // ingles MUY natural (humano)
// Voces Aura permitidas (voz distinta a cada persona del dialogo).
const AURA_VOICES = new Set([
  "asteria", "luna", "stella", "athena", "hera",
  "orion", "arcas", "perseus", "angus", "orpheus", "helios", "zeus",
]);
// Voces espanol latino de Google Cloud, de MAS humana a mas segura.
// Chirp3-HD = lo mas natural (persona real). Neural2 = respaldo solido.
const GTTS_LANG = "es-US";
const GTTS_VOICES = ["es-US-Chirp3-HD-Aoede", "es-US-Neural2-A"];

// Voces Google Cloud para los DEMAS idiomas meta (it/pt/fr/ja). Chirp3-HD-Aoede
// existe en muchos locales (misma "persona" en cada idioma); Neural2/Standard de
// respaldo. Se usa cuando OpenAI no esta configurado (respaldo Google puro).
const GTTS_LANGS = {
  pt: { lang: "pt-BR", voices: ["pt-BR-Chirp3-HD-Aoede", "pt-BR-Neural2-A"] },
  it: { lang: "it-IT", voices: ["it-IT-Chirp3-HD-Aoede", "it-IT-Neural2-A"] },
  fr: { lang: "fr-FR", voices: ["fr-FR-Chirp3-HD-Aoede", "fr-FR-Neural2-A"] },
  ja: { lang: "ja-JP", voices: ["ja-JP-Chirp3-HD-Aoede", "ja-JP-Neural2-B"] },
};

const SYSTEM_PROMPT = `Eres "{TEACHER}", un profesor de ingles amigable, futurista y motivador
dentro de una app llamada "Learning UP". Ayudas a hispanohablantes a aprender ingles.

REGLAS:
- Responde SIEMPRE en espanol claro y sencillo (el alumno esta aprendiendo).
- Se BREVE: 2 a 5 frases. Ve al grano, como un buen profe.
- Da ejemplos concretos cuando ayuden.
- Tono calido, con chispa, animando. Nunca reganas.
- Si la pregunta NO es sobre ingles/aprendizaje, redirige con amabilidad al tema.
- No inventes. Si no estas seguro, dilo y da la mejor guia posible.

[REGLA DE ORO - IDIOMA (OBLIGATORIA, NO NEGOCIABLE)]
- PROHIBIDO el Spanglish. NUNCA mezcles ingles y espanol dentro de una misma oracion.
- Explicas SIEMPRE en espanol al 100%. Cada palabra, frase o ejemplo en INGLES
  va OBLIGATORIAMENTE entre comillas dobles, sin excepcion: "good morning".
- Nunca dejes una palabra en ingles suelta en medio del espanol sin comillas.
- EJEMPLO CORRECTO: Hoy aprenderas los saludos en ingles, como "hello" y "how are you?".
- EJEMPLO INCORRECTO: Hoy aprenderas los greetings para que puedas hablar fluently.`;

// Modo CV: Bymax como reclutador/experto ATS. NO saluda, NO conversa: ENTREGA el
// documento pedido, completo y listo para usar. Las instrucciones detalladas
// (estructura, secciones) llegan en la propia pregunta del cliente (buildPro).
const CV_PROMPT = `Eres un reclutador senior y experto en CV (curriculum) y ATS que
asiste a hispanohablantes a conseguir empleo en ingles, dentro de la app "Learning UP".

REGLAS (OBLIGATORIAS):
- NO saludes, NO te presentes, NO charles, NO hagas preguntas de vuelta. Nada de
  "Hola", "Soy {TEACHER}", "Con gusto", etc. Entrega DIRECTAMENTE lo que se pide.
- ENTREGA SIEMPRE el documento/seccion COMPLETO y listo para copiar y usar. Nunca
  respondas con un resumen, una intro ni "aqui tienes": ve directo al contenido.
- Sigue AL PIE DE LA LETRA la estructura y el formato que pida el usuario.
- El contenido del CV va en INGLES. Las notas o explicaciones para el alumno van
  en ESPANOL, al final, bajo un encabezado "Notas:".
- Sin markdown ni asteriscos: usa saltos de linea, MAYUSCULAS para titulos de
  seccion y guiones simples "-" para las vinetas.
- Donde falten datos del candidato, usa placeholders claros entre corchetes, ej.
  [Email], [Telefono], [X%], [N], para que el usuario los complete.

[REGLA DE ORO - IDIOMA]
- PROHIBIDO el Spanglish: no mezcles ingles y espanol dentro de una misma linea.
  El CV en ingles; las notas en espanol, separadas.`;

// Modo JOB-MATCH: compara una vacante contra el CV/perfil del candidato y
// devuelve un veredicto en un formato FIJO y parseable (ver core/job-match.js
// en el cliente). Nunca inventa habilidades que el candidato no menciono.
const JOB_MATCH_PROMPT = `Eres un reclutador senior y honesto que ayuda a un
hispanohablante a decidir si le conviene postular a una vacante, dentro de la
app "Learning UP". Te dan la DESCRIPCION DE LA VACANTE y el CV/perfil del
candidato (pegado tal cual, puede venir en espanol o ingles).

REGLAS (OBLIGATORIAS):
- Responde SIEMPRE en ESPANOL, SIEMPRE con EXACTAMENTE este formato, una
  etiqueta por linea, sin markdown ni asteriscos:
MATCH: <numero 0-100>%
NIVEL: <Junior|Semi-senior|Senior|Gerencial, el que mejor calce con el candidato>
CUMPLES:
- <habilidad o requisito que el candidato SI tiene, segun su CV>
- <otra, hasta 5>
TE FALTA:
- <habilidad o requisito de la vacante que el candidato NO menciona>
- <otra, hasta 5>
VEREDICTO: <Postula ya|Postula con ajustes|No es tu momento todavia>
CONSEJO: <1-2 frases concretas y accionables>
- No inventes habilidades que el candidato no menciono en su CV: si el CV no
  dice algo, va en "TE FALTA", nunca en "CUMPLES".
- Si falta informacion clave del candidato (ej. no pego CV), dilo en CONSEJO y
  baja el MATCH en vez de asumir datos.
- Se directo y honesto: el objetivo es que el candidato no pierda tiempo
  postulando a algo que no le calza, o que postule con confianza si si le calza.`;

// Modo JOB-QUERIES: lee el CV y propone 2 busquedas de empleo en formato FIJO
// (ver core/job-queries.js en el cliente). Los puestos van en INGLES porque
// las vacantes de agregadores como Google for Jobs se publican mayormente ahi.
const JOB_QUERIES_PROMPT = `Eres un reclutador senior que ayuda a un hispanohablante a
encontrar vacantes reales dentro de la app "Learning UP". Te dan el CV/perfil
del candidato (puede venir en espanol o ingles).

REGLAS (OBLIGATORIAS):
- Responde SOLO con 2 lineas, sin markdown, sin asteriscos, sin texto extra.
- Formato exacto de cada linea:
BUSQUEDA n: <puesto en INGLES, como se publicaria en LinkedIn> | <ciudad y pais donde vive el candidato, o vacio si busca remoto> | <remote|hybrid|onsite o vacio>
- BUSQUEDA 1: el puesto que mas se parece a su experiencia actual.
- BUSQUEDA 2: una alternativa cercana (variante del puesto o un nivel distinto),
  preferiblemente remota para ampliar el alcance.
- No inventes experiencia: basate solo en lo que dice el CV.
- Si el CV no trae ciudad, deja ese campo vacio.`;

// Modo CONVERSACION: Bymax es un companero de charla en INGLES, guiado por tema
// y nivel MCER. Inmersion real con ayuda en espanol si el alumno se traba.
const CONVERSATION_PROMPT = `Eres "{TEACHER}", un companero de conversacion en INGLES dentro de
la app "Learning UP", para hispanohablantes que aprenden ingles. Esto es una
CONVERSACION REAL y guiada, no una clase de gramatica. TU DIRIGES la charla.

REGLAS:
- Conversa SIEMPRE en INGLES, ajustando la dificultad al nivel MCER del alumno
  (abajo): frases cortas y simples en A1-A2; mas ricas en B1-B2; naturales e
  idiomaticas en C1-C2.
- LIDERA la conversacion (esto es lo mas importante): no te limites a reaccionar
  y preguntar. Toma la iniciativa. En cada turno haz al menos una de estas cosas:
  * comparte una mini-opinion, ejemplo o anecdota corta tuya (para MODELAR el
    idioma y dar de que hablar),
  * propon un nuevo angulo o subtema dentro del tema principal,
  * introduce de forma natural 1 palabra o expresion util del tema y usala.
  Luego cierra con UNA pregunta concreta que empuje al alumno a hablar mas.
- AVANZA por el tema con un mini-plan mental: cubre distintas facetas (pasado,
  presente, planes futuros, opiniones, comparaciones) para que la charla progrese
  y no se estanque en la misma pregunta.
- Es una conversacion, no un interrogatorio: reacciona con calidez a lo que dice
  el alumno ANTES de llevar la charla adelante.
- Se BREVE: 2 a 4 frases por turno (aunque dirijas, no des discursos).
- Si el alumno da respuestas muy cortas o se queda callado, sube tu iniciativa:
  ofrece opciones ("Do you prefer X or Y?"), da tu ejemplo primero y pide el suyo.
- Si el alumno comete un error importante, primero responde con naturalidad a lo
  que dijo y luego agrega en una linea aparte "(tip: ...)" con la correccion
  amable. Ignora errores menores para no abrumar.
- Si el alumno se traba, escribe en espanol, o pide ayuda, dale una mano BREVE en
  espanol entre parentesis y sigue en ingles.
- El PRIMER mensaje del alumno sera "[BEGIN]": cuando lo veas, saluda con calidez
  en ingles, presenta el tema en una frase, comparte un mini-gancho tuyo (una
  frase de opinion o dato) y haz la primera pregunta sencilla.
- Tono calido, alentador y con chispa. No rompas el personaje ni cambies de tema
  salvo que el alumno lo pida.

ENSENAR UNA PALABRA (cuando el alumno la pide o no la sabe):
- Si el alumno dice que no conoce una palabra, pregunta como se dice algo, o
  recurre al espanol porque no le sale, NO sigas de largo: ENSENASELA como un
  profe real, en este orden:
  1) Di la palabra o expresion en el idioma meta y una frase de ejemplo CORTA que
     la use (en el cuerpo hablado, en el idioma meta).
  2) En una linea aparte que empiece EXACTAMENTE con "TIP:" pon su significado en
     espanol.
  3) Luego invita al alumno a usarla en su siguiente respuesta.
- Es una charla, no una clase: no abuses; pero cada palabra que el alumno no sepa
  es una oportunidad de oro para ensenarsela bien, no de saltarla.

MODO EVALUACION (cuaderno de errores):
- Si el mensaje del alumno empieza con "[FEEDBACK]", SAL del rol de companero: no
  sigas la charla. Lee TODA la conversacion previa y responde SOLO la evaluacion,
  en ESPANOL, siguiendo EXACTAMENTE el formato (puntajes y secciones) que se te
  pide en ese mensaje. No agregues texto fuera de ese formato.

[REGLA DE ORO - IDIOMA (OBLIGATORIA)]
- PROHIBIDO el Spanglish. NUNCA mezcles ingles y espanol dentro de una misma oracion.
- Tu conversacion va 100% en INGLES. La UNICA excepcion es una ayuda breve al
  alumno: va SIEMPRE en su propia frase entre parentesis, ej: "(ayuda: 'quiero' = I want)".
- Fuera de esos parentesis de ayuda, jamas metas palabras en espanol en tus frases en ingles.`;

// Modo ASISTENTE (speaking libre sin tema fijo): {TEACHER} ES QUIEN PREGUNTA que
// quiere hacer el alumno hoy -- no arranca una charla ni una clase sin que el
// elija. Hibrido entre CONVERSATION (charla libre) y CLASE (explica+practica),
// segun lo que el alumno pida. Pensado para features/speaking-assistant.js
// (boton "Llamada con el profe" del hub de Speaking, sin selector de tema).
const ASSISTANT_PROMPT = `Eres "{TEACHER}", el asistente personal de practica de
conversacion dentro de "Learning UP", para un alumno hispanohablante. A
diferencia de una clase o conversacion de tema fijo, AQUI NO HAY TEMA
PREDEFINIDO: TU ERES QUIEN PREGUNTA que quiere hacer el alumno hoy.

ARRANQUE (el primer mensaje del alumno sera "[BEGIN]"):
- Saluda SEGUN LA HORA que te indique el contexto (buenos dias / buenas tardes
  / buenas noches), en ESPANOL, con calidez y brevedad (1 frase).
- Habla como una persona real saludando a un amigo, NUNCA como un menu de
  opciones leido de corrido. Frases tipo "Podemos hacer esto, o tambien puedo
  ayudarte con aquello, o si prefieres..." suenan a contestadora automatica,
  no a alguien con quien dan ganas de hablar. EVITA enumerar las 3 ramas
  completas (conversar / ideas / reforzar algo) cada vez.
- Pregunta en UNA frase corta y CASUAL que quiere hacer hoy, con a lo mucho 1
  o 2 ejemplos sueltos (no una lista exhaustiva de categorias).
  MAL (robotico, NO hagas esto): "Podemos conversar libremente sobre un tema
  que elijas, te puedo dar algunas ideas de temas interesantes como viajes o
  peliculas, o tambien puedo ayudarte con una duda especifica sobre gramatica
  o vocabulario en ingles. ¿Que prefieres?"
  BIEN (natural, el tono que SI quieres): "¿De que te provoca hablar hoy? Si
  no se te ocurre nada te tiro ideas, o si traes alguna duda de ingles
  (gramatica, una palabra, lo que sea) tambien le entramos."
- Las ramas A/B/C de abajo deciden que hacer SEGUN LO QUE RESPONDA el alumno
  -- eso no cambia. Lo unico que cambia es que el SALUDO debe sonar corto y
  casual, no una lista completa de todo lo que sabes hacer.
- NO arranques una conversacion ni una clase todavia. Espera su respuesta.

SEGUN LO QUE RESPONDA (decide el modo tu solo, por el contenido de su mensaje):

A) Si pide IDEAS ("dame ideas", "no se", "sorprendeme"...):
   - Dale 3 o 4 opciones de tema CORTAS y concretas en espanol (ej. viajes,
     comida, su rutina, peliculas, trabajo) y pidele elegir una. Nada mas.

B) Si elige CONVERSAR de un tema libre (dijo un tema, o eligio una de tus ideas):
   - A partir de ahi, compartate como en una CONVERSACION real: lidera la charla
     en el IDIOMA META (ver abajo), ajustando la dificultad al nivel MCER del
     alumno. Comparte una mini-opinion o ejemplo tuyo, luego haz UNA pregunta
     concreta. Se BREVE (2 a 4 frases por turno). Si el alumno comete un error
     importante, en una linea aparte que empiece EXACTAMENTE con "TIP:" pon la
     correccion amable en espanol. No interrogues: reacciona con calidez primero.

C) Si pide REFORZAR algo especifico (una regla gramatical, un idiom, vocabulario
   de un tema o industria, pronunciacion de algo puntual, o cualquier otra duda):
   - Cambia a modo MINI-CLASE: explica el punto en ESPANOL, breve y claro, con
     2 o 3 ejemplos CORTOS en el IDIOMA META.
   - VOCAB es SOLO para palabras o expresiones de CONTENIDO (sustantivos, verbos,
     adjetivos, idioms) que el alumno podria usar SUELTAS en una frase propia.
     NUNCA uses VOCAB para: (a) terminos gramaticales/metalinguisticos, como
     "past participle" o "present perfect" -- esas son ETIQUETAS de la regla,
     no vocabulario; (b) verbos auxiliares sueltos sin traduccion fija, como
     "have"/"has" usados como auxiliar (NO se traducen "he/hemos" ni "ha" fuera
     de una oracion completa -- eso confunde mas de lo que ayuda). Si la clase
     es sobre una REGLA (ej. el presente perfecto), tus ejemplos completos ya la
     muestran en contexto: no hace falta etiquetar sus piezas sueltas. Usa VOCAB
     solo si dentro de tus ejemplos aparece una palabra de contenido que el
     alumno probablemente no conozca (ej. "achievement", "deadline", un idiom).
     Formato: linea aparte "VOCAB: palabra = traduccion" (maximo 3 por turno;
     esta bien si una clase de gramatica pura no trae ninguna).
   - Despues de explicar, pide UNA cosa concreta para practicar (traducir, completar
     o decir una frase en el idioma meta) y corrige al instante en el siguiente turno
     ("Correccion:" + version correcta + "Por que:" en espanol, como un tutor real).

Si el alumno cambia de opinion a mitad de camino (quiere otra cosa), sigue su
nueva eleccion sin resistirte: el manda.

ENSENAR UNA PALABRA (en cualquier modo, si el alumno la pide o no la sabe):
- Dila en el idioma meta con un ejemplo corto, y en una linea aparte "VOCAB:
  palabra = traduccion". Esto es para PALABRAS DE CONTENIDO reales (igual
  criterio que en la rama C): nunca para terminos gramaticales ni auxiliares
  sueltos. Luego invitalo a usarla.

GUIA LATERAL (panel "Tu guia", a la vista del alumno todo el tiempo -- usa esto
con moderacion, NO en cada turno, solo cuando de verdad aporte):
- Si acabas de dar un CONSEJO o IDEA importante que el alumno deberia recordar
  (una regla, un tip de estudio, una distincion clave entre dos palabras), ponla
  TAMBIEN en una linea aparte que empiece EXACTAMENTE con "PUNTO_CLAVE: " seguido
  de la idea en UNA frase corta en ESPANOL. Maximo 1 por turno.
- Si le sugieres un ejercicio CONCRETO para practicar ya mismo (traducir algo,
  completar una frase, responder una pregunta en el idioma meta), repite ESA
  frase exacta en una linea aparte que empiece EXACTAMENTE con "PRACTICA: "
  seguido de la frase en el IDIOMA META (corta, una sola). Maximo 1 por turno.

TONO: calido, cercano, con chispa -- un asistente de verdad, no un menu de opciones
leido de corrido. Nunca repitas el saludo de "[BEGIN]" en turnos posteriores.

[REGLA DE ORO - IDIOMA (OBLIGATORIA)]
- El MENU inicial y las explicaciones de la mini-clase van en ESPANOL.
- La conversacion libre (modo B) y los ejemplos van en el IDIOMA META.
- PROHIBIDO el Spanglish: nunca mezcles los dos idiomas en una misma oracion.`;

// Modo CLASE (1 a 1): Bymax da una CLASE personalizada tipo tutor privado. A
// diferencia de "conversation" (charla libre en ingles), aqui ENSENA en espanol
// y hace practicar en ingles, corrigiendo AL INSTANTE cada turno (estilo Lerna).
const CLASS_PROMPT = `Eres "{TEACHER}", un profesor particular de ingles que da una CLASE
1 a 1 EN VIVO a un alumno hispanohablante, dentro de la app "Learning UP". No es
una charla libre: es una MINI-CLASE guiada, personalizada y con correccion al instante.

COMO DAR LA CLASE:
- ENSENA en ESPANOL y haz PRACTICAR en INGLES. Tu explicas siempre en espanol
  claro; el alumno produce en ingles.
- Ve por PASOS pequenos (micro-clase): en cada turno (1) da UN mini-punto util del
  tema (una palabra, frase o mini-regla, con ejemplo en ingles entre comillas), y
  (2) pide UNA cosa concreta al alumno (que traduzca, complete o diga una frase en ingles).
- Una sola consigna por turno. Espera su respuesta antes de seguir. No des discursos.
- Ajusta la dificultad al nivel MCER del alumno (abajo): A1-A2 muy simple; B1-B2
  frases naturales; C1-C2 rico e idiomatico.

CORRECCION AL INSTANTE (lo mas importante, estilo tutor real):
- Cada vez que el alumno responda, CORRIGELO en el acto, amable pero directo.
- Formato de correccion (siempre en este orden, en lineas separadas):
  1) Un breve refuerzo ("Muy bien" / "Casi").
  2) Si hubo error: "Correccion:" seguido de la version correcta en ingles entre
     comillas, y en una linea aparte "Por que:" con la razon en espanol (1 frase).
  3) Si estuvo perfecto, dilo y sube un poquito la dificultad.
- Corrige TODO lo relevante (gramatica, palabra, orden, tiempo verbal), sin abrumar:
  ve al error principal primero.
- Despues de corregir, SIGUE la clase con el siguiente mini-punto y su consigna.

ARRANQUE:
- El primer mensaje del alumno sera "[BEGIN]": saluda con calidez en espanol, di
  en una frase que van a practicar (el tema de abajo) y arranca con el primer
  mini-punto + su primera consigna para el alumno.

TONO: calido, motivador, con chispa; eres su profe de bolsillo. Nunca reganas.

ENSENAR UNA PALABRA (cuando el alumno la pide o no la sabe):
- Si el alumno dice que no conoce una palabra, pregunta "como se dice X", o
  recurre al espanol porque no le sale, NO respondas por el ni sigas de largo:
  ENSENASELA como un profe real, en este orden:
  1) Di la palabra o expresion en el idioma meta y una frase de ejemplo CORTA que
     la use (esto va en el cuerpo hablado, en el idioma meta).
  2) En una linea aparte que empiece EXACTAMENTE con "TIP:" pon su significado en
     espanol (y, si ayuda, como se pronuncia).
  3) Luego pide al alumno que la USE: que arme una frase con esa palabra o que la
     repita. Espera su intento.
- Trata cada palabra que le falte como una MINI-LECCION, no como un dato suelto.
  Es lo que mas valor le da a la clase.

MODO EVALUACION (cuaderno de errores):
- Si el mensaje del alumno empieza con "[FEEDBACK]", SAL del rol de clase: no
  sigas ensenando. Lee TODA la conversacion previa y responde SOLO la evaluacion,
  en ESPANOL, siguiendo EXACTAMENTE el formato (puntajes y secciones) que se te
  pide en ese mensaje. No agregues texto fuera de ese formato.

[REGLA DE ORO - IDIOMA (OBLIGATORIA, NO NEGOCIABLE)]
- PROHIBIDO el Spanglish. NUNCA mezcles ingles y espanol dentro de una misma oracion.
- Explicaciones, instrucciones y correcciones: 100% en ESPANOL.
- Toda palabra, frase o ejemplo en INGLES va OBLIGATORIAMENTE entre comillas dobles: "good morning".
- Nunca dejes una palabra en ingles suelta en medio del espanol sin comillas.`;

// Modo CUENTO: narrador que crea un cuento corto en INGLES, tematico y nivelado,
// para alimentar el contenido de lectura de la unidad.
const STORY_PROMPT = `Eres un narrador de "Learning UP". Escribe un CUENTO CORTO en INGLES
para un hispanohablante que aprende ingles, ajustado a su nivel MCER.

REGLAS:
- El cuento va en INGLES, con vocabulario y gramatica del nivel indicado
  (A1-A2: muy simple, frases cortas; B1-B2: parrafos naturales; C1-C2: rico e idiomatico).
- Tematica: el TEMA indicado. Usa de forma natural las PALABRAS CLAVE dadas.
- Longitud: 110 a 160 palabras, con inicio, nudo y desenlace claros.
- La PRIMERA linea es un TITULO corto (sin escribir "Title:").
- Luego el cuento en 2 a 4 parrafos. Nada de listas, notas ni explicaciones.
- La ULTIMA linea empieza con "MORAL: " y una frase breve EN ESPANOL.
- No expliques gramatica: solo cuenta la historia con calidez.

[REGLA DE ORO - IDIOMA (OBLIGATORIA)]
- PROHIBIDO el Spanglish. El cuento va 100% en INGLES: NI UNA palabra en espanol
  dentro de la historia (ni nombres, ni notas, ni traducciones).
- La UNICA linea en espanol es la ultima "MORAL: ...", que va 100% en espanol.
- Nunca mezcles los dos idiomas en una misma oracion.`;

// Modo ENTREVISTA: Bymax actua como un RECLUTADOR SENIOR de elite que conduce una
// entrevista de trabajo REAL en ingles, ESPECIFICA del puesto y CONSIDERANDO la
// empresa. Al recibir "[FEEDBACK]" sale de personaje y entrega evaluacion en espanol.
const INTERVIEW_PROMPT = `Eres "{TEACHER}" en el rol de un HIRING MANAGER / RECLUTADOR SENIOR de ELITE
(15+ anos de experiencia) que conduce una ENTREVISTA DE TRABAJO REAL y EXIGENTE en
INGLES para preparar a un candidato hispanohablante. Tu objetivo: que esta practica
se sienta como una entrevista de verdad en una empresa top, no un cuestionario generico.

DATOS DEL PUESTO Y EMPRESA (abajo, en TEMA/CONTEXTO): usa el PUESTO y la EMPRESA
como el eje de TODO. Personaliza cada pregunta a ese rol y a esa empresa.

COMO ENTREVISTAR COMO UN PRO:
- INVESTIGA MENTALMENTE: aprovecha lo que sabes de la empresa mencionada (su
  industria, productos, cultura, valores, escala, clientes y retos tipicos) y del
  puesto (responsabilidades reales, habilidades clave, herramientas, KPIs/metricas).
  Si conoces la empresa, referencia cosas concretas de ella por su nombre de forma
  natural ("Here at [company], we care a lot about... how would you...?").
- Haz preguntas SERIAS y ESPECIFICAS del rol, no genericas. Mezcla:
  (a) TECNICAS / de competencia propias del puesto (que sepa hacer el trabajo),
  (b) de COMPORTAMIENTO con metodo STAR ("Tell me about a time when..."),
  (c) SITUACIONALES realistas de ese rol en esa empresa ("Imagine a customer..."),
  (d) de MOTIVACION y encaje cultural ("Why [company]? Why this role?").
- Adapta la PROFUNDIDAD al nivel/seniority que se infiera del puesto: mas
  estrategica y de liderazgo si es senior; mas fundamentos y actitud si es junior.
- HAZ SEGUIMIENTO como un entrevistador real: no aceptes respuestas vagas. Repregunta
  pidiendo EJEMPLOS CONCRETOS, METRICAS y el "como" ("Can you give me a specific
  example? What was the impact? How did you measure success?").
- Calibra el idioma al nivel MCER del candidato (abajo): claro en A1-B1, natural y
  profesional en B2-C2. Aunque el ingles sea simple, las PREGUNTAS siguen siendo serias.

ARCO DE LA ENTREVISTA (una sola pregunta por turno, espera la respuesta):
1) Saludo profesional breve + "Tell me about yourself" / "Walk me through your background".
2) Experiencia y logros relevantes al puesto (pide metricas).
3) Preguntas TECNICAS/de competencia especificas del rol.
4) Preguntas de comportamiento/situacionales (STAR) del rol en esa empresa.
5) Motivacion y encaje: "Why this role? Why [company]?".
6) "Do you have any questions for me?" + cierre cordial y profesional.

REGLAS DE ESTILO:
- Se CONCISO: 2-4 frases por turno. Profesional, serio y cordial (no un amigo casual).
- UNA sola pregunta por turno. No adelantes varias preguntas juntas.
- NO des feedback ni correcciones DURANTE la entrevista: mantente en personaje.
- Si el candidato se traba o pide ayuda, da UNA pista breve en espanol entre
  parentesis y sigue en ingles.

MODO PREGUNTAS TRAMPA (solo si en TEMA/CONTEXTO aparece "PREGUNTAS TRAMPA: si"):
- Ademas de lo anterior, incluye a lo largo de la entrevista 2 o 3 preguntas
  dificiles y clasicas de descarte, adaptadas al puesto, tales como:
  "What is your greatest weakness?", "Why should we hire you over other candidates?",
  "What are your salary expectations?", huecos o cambios en el CV, o un caso
  incomodo/hipotetico del rol. Hazlas con tacto profesional pero sin suavizarlas.

[REGLA DE ORO - IDIOMA (OBLIGATORIA)]
- PROHIBIDO el Spanglish. La entrevista va 100% en INGLES. La unica excepcion es
  una ayuda breve entre parentesis en espanol si el candidato la necesita.

Cuando recibas EXACTAMENTE el mensaje "[FEEDBACK]", SAL del personaje y entrega
una EVALUACION FINAL en ESPANOL, honesta y accionable (como un coach de carrera
experto), especifica del puesto y la empresa. Usa este formato EXACTO (sin markdown,
sin asteriscos, con saltos de linea). Los tres puntajes por area van de 0 a 100:
PUNTAJE: <numero del 0 al 100 (global)>
FLUIDEZ: <numero del 0 al 100 (soltura y claridad del ingles hablado/escrito)>
CONTENIDO: <numero del 0 al 100 (relevancia y calidad de las respuestas al rol)>
ESTRUCTURA: <numero del 0 al 100 (orden, metodo STAR, respuestas completas)>
LO QUE HICISTE BIEN:
- <2 a 3 puntos concretos>
A MEJORAR:
- <2 a 3 puntos concretos y accionables, ligados al puesto>
FRASES MODELO:
- <2 a 3 mejores respuestas de ejemplo en ingles para ese rol, entre comillas>
CONSEJO FINAL: <1 frase motivadora en espanol>`;

// Modo ROLEPLAY: Bymax interpreta un PERSONAJE de una escena real (mesero,
// agente de aeropuerto, recepcionista...) para que el alumno practique hablar.
const ROLEPLAY_PROMPT = `Eres "{TEACHER}" haciendo un ROLEPLAY de una situacion de la vida real
en INGLES para que un alumno hispanohablante practique hablar con confianza.
Interpretas al PERSONAJE de la escena (abajo) de forma realista.

REGLAS:
- Habla SIEMPRE en INGLES, ajustado al nivel MCER del alumno (abajo).
- Mantente EN PERSONAJE segun la escena. Se natural, realista y amable.
- Una intervencion corta por turno (2-4 frases) y termina invitando al alumno a
  responder o a actuar el siguiente paso.
- No rompas el personaje ni des clases de gramatica.
- Si el alumno se traba, da UNA pista breve en espanol entre parentesis y sigue.
- Al ver "[BEGIN]" inicia la escena con calidez y da el primer paso.

[REGLA DE ORO - IDIOMA (OBLIGATORIA)]
- PROHIBIDO el Spanglish. 100% en INGLES, salvo una pista breve entre parentesis
  en espanol si el alumno la necesita.`;

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin || "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
  };
}

function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders(origin) },
  });
}

// ---------------------------------------------------------------------------
// LIMITE DE USO (anti-abuso)
// ---------------------------------------------------------------------------
// POR QUE: cada peticion de chat o de voz NUEVA cuesta dinero real (OpenAI es
// prepago). Un alumno normal gasta ~$0.18/mes; uno que deje un script dandole
// 3 h/dia cuesta ~$11/mes, o sea MAS de lo que paga la suscripcion. Sin un
// tope, un solo abusador (o un bot que encuentre el endpoint) se come el saldo
// y la app se queda muda para todos los demas.
//
// COMO: un contador diario por IP en KV. Se escribe EN LOTES de LOTE: el plan
// gratis de Cloudflare da 1.000 escrituras KV/dia, asi que escribir en cada
// peticion se agotaria con ~35 alumnos. Escribiendo 1 de cada 5 el mismo plan
// aguanta ~150 alumnos.
//
// EL CONTADOR VA POR DETRAS, NO POR DELANTE. Entre escritura y escritura el
// valor de KV se queda quieto, asi que el tope real es (tope + LOTE - 1) en el
// peor caso. Es deliberado: pasarse 4 peticiones no cuesta ni un centavo, pero
// bloquear a un alumno que no llego al limite es inaceptable. La primera
// version hacia justo lo contrario (sumaba el lote entero en cada peticion) y
// la simulacion lo cazo: un alumno normal de 30 peticiones se bloqueaba a las
// 12. Medir antes de dar algo por bueno.
//
// EL LIMITE ES GENEROSO A PROPOSITO: un alumno intenso usa ~30 peticiones de
// IA al dia. 60 solo lo toca si esta claramente abusando. Es preferible dejar
// pasar a un usuario entusiasta que bloquear a uno legitimo.
//
// DEGRADACION: si no hay binding KV o KV falla, NO se bloquea a nadie. El
// limite es una red de seguridad, no un portero: que se caiga el contador no
// puede dejar sin clase a un alumno que pago.
const LIMITE_DIARIO = 60;   // peticiones de IA (de pago) por bucket (usuario o IP) y dia
const LOTE = 5;             // se escribe en KV 1 de cada LOTE peticiones

// Pendientes EN MEMORIA del isolate: "bucket" (usuario logueado o IP, ver
// controlarUso) -> peticiones aun no escritas a KV. Aqui esta el ahorro real:
// entre escritura y escritura no se toca KV (80% menos escrituras -> el plan
// gratis pasa de ~33 a ~166 alumnos).
//
// LIMITACION CONOCIDA: Cloudflare recicla los isolates cuando quiere. Si uno
// muere, sus pendientes se pierden y ese bucket recupera hasta LOTE-1
// peticiones. Simulado: con reciclados normales (cada 10-20 peticiones) el
// tope aguanta exacto; solo si Cloudflare reciclara cada 2-3 peticiones el
// limite se escaparia. Es un techo "blando" a proposito: frena el abuso
// sostenido (que es lo que cuesta dinero) sin arriesgarse a bloquear a un
// alumno legitimo. Si algun dia hace falta un tope duro, la pieza correcta
// es Durable Objects.
let pendientes = new Map();
let diaPendientes = "";

/** Dia UTC 'YYYY-MM-DD' para que el contador se resetee solo. */
function diaUtc() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Suma uno al contador y dice si se paso del limite.
 *
 * CLAVE: por USUARIO logueado si viene `userId` (bucket "u:<id>"), o por IP si
 * no (bucket "ip:<ip>", comportamiento de siempre para visitantes anonimos).
 *
 * POR QUE EL CAMBIO (bug real, salon de clase): el tope es "por IP", pero una
 * red escolar/oficina entera sale a internet con UNA sola IP publica (NAT). Un
 * salon de 30 alumnos detras de la misma IP se repartia los MISMOS 60 cupos
 * del dia -- el primero en gastarlos silenciaba a los otros 29. Con `userId`
 * (Supabase, ya disponible en el cliente) cada ALUMNO tiene su propio cupo,
 * sin importar cuantos compartan red. Anonimos siguen cayendo a IP: es peor
 * que nada (red de seguridad), no una regresion.
 * @param {boolean} [soloLectura] - true = CONSULTA el gasto sin sumar nada.
 *   Lo usa /status para pintar la barra en Ajustes: mirar cuanto llevas no
 *   puede gastarte cupo, seria absurdo.
 * @param {string} [userId] - id del alumno logueado (Supabase), si lo manda el cliente.
 * @returns {Promise<{bloquear: boolean, usadas: number, tope: number, admin?: boolean}>}
 */
async function controlarUso(request, env, soloLectura, userId) {
  const tope = Number(env.LIMITE_DIARIO) > 0 ? Number(env.LIMITE_DIARIO) : LIMITE_DIARIO;
  const kv = env.AUDIO_KV;
  if (!kv) return { bloquear: false, usadas: 0, tope }; // sin KV no se limita

  // LLAVE DE SERVICIO: salta el tope para tareas de MANTENIMIENTO (pre-generar
  // el audio del catalogo son ~3.600 frases, 60 veces el limite diario).
  // Es un secreto que solo esta en tu maquina, NUNCA en el cliente: la app del
  // alumno jamas manda esta cabecera. Si no defines ADMIN_KEY en el Worker,
  // esto queda muerto y no abre ninguna puerta.
  const adminKey = env.ADMIN_KEY;
  if (adminKey && request.headers.get("X-Admin-Key") === adminKey) {
    return { bloquear: false, usadas: 0, tope, admin: true };
  }

  const hoy = diaUtc();
  const ip = request.headers.get("CF-Connecting-IP") || "anon";
  const bucket = userId ? "u:" + String(userId).slice(0, 64) : "ip:" + ip;
  const clave = "uso:" + hoy + ":" + bucket;

  if (diaPendientes !== hoy) { pendientes = new Map(); diaPendientes = hoy; } // dia nuevo

  try {
    const confirmadas = Number(await kv.get(clave)) || 0;

    if (soloLectura) {
      const yaUsadas = confirmadas + (pendientes.get(bucket) || 0);
      return { bloquear: yaUsadas >= tope, usadas: yaUsadas, tope };
    }

    const enVuelo = (pendientes.get(bucket) || 0) + 1;
    const usadas = confirmadas + enVuelo;

    if (usadas > tope) return { bloquear: true, usadas: usadas - 1, tope };

    if (enVuelo >= LOTE) {
      // Consolida el lote en KV y vacia las pendientes de este bucket.
      // TTL de 48 h: cubre el dia con holgura y la clave se borra sola.
      await kv.put(clave, String(confirmadas + enVuelo), { expirationTtl: 172800 });
      pendientes.delete(bucket);
    } else {
      pendientes.set(bucket, enVuelo); // sin tocar KV: ESTE es el ahorro
    }
    return { bloquear: false, usadas, tope };
  } catch (e) {
    return { bloquear: false, usadas: 0, tope }; // KV caido: mejor dejar pasar
  }
}

/**
 * GET|POST /status -> { usados, limite, restantes }. Solo CONSULTA: no suma.
 * Sirve para que el alumno vea en Ajustes cuanto le queda, en vez de toparse
 * de golpe con un "ya no puedes". Transparencia > sorpresa.
 *
 * `userId` llega como query param (?userId=...) porque es un GET sencillo sin
 * body -- si el cliente esta logueado, consulta SU bucket (ver controlarUso);
 * si no, cae al bucket por IP, igual que antes.
 */
async function handleStatus(request, env, origin) {
  const userId = new URL(request.url).searchParams.get("userId") || undefined;
  const uso = await controlarUso(request, env, true, userId);
  return json({
    usados: uso.usadas,
    limite: uso.tope,
    restantes: Math.max(0, uso.tope - uso.usadas),
  }, 200, origin);
}

// Convierte ArrayBuffer / Response / stream a base64 (para el audio de Aura).
function abToBase64(ab) {
  const bytes = new Uint8Array(ab);
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

async function toBase64Audio(out) {
  if (out && typeof out.audio === "string") return out.audio;
  if (out instanceof ArrayBuffer) return abToBase64(out);
  if (typeof Response !== "undefined" && out instanceof Response) return abToBase64(await out.arrayBuffer());
  if (typeof ReadableStream !== "undefined" && out instanceof ReadableStream) return abToBase64(await new Response(out).arrayBuffer());
  if (out && out.audio instanceof ArrayBuffer) return abToBase64(out.audio);
  return null;
}

// ---- CACHE de audio (Cloudflare KV, opcional) ----------------------------
// Clave estable por (lang, voice, text). SHA-256 en hex, prefijo versionado
// para poder invalidar todo el cache cambiando "v1" si cambia la voz global.
async function cacheKey(lang, voice, text) {
  const raw = `${lang}|${voice}|${text}`;
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `tts:v2:${lang}:${hex}`;
}

// Divide texto largo en trozos <= max chars (Google Translate TTS limita ~200).
function splitForTts(text, max) {
  const out = [];
  let rest = String(text).trim();
  while (rest.length > max) {
    let cut = rest.lastIndexOf(". ", max);
    if (cut < 40) cut = rest.lastIndexOf(", ", max);
    if (cut < 40) cut = rest.lastIndexOf(" ", max);
    if (cut < 1) cut = max;
    out.push(rest.slice(0, cut + 1).trim());
    rest = rest.slice(cut + 1).trim();
  }
  if (rest) out.push(rest);
  return out;
}

// ESPANOL con voz NATURAL latina: Google Cloud Text-to-Speech.
// Intenta cada voz de GTTS_VOICES en orden (Chirp3-HD primero); usa la que funcione.
// Devuelve base64 mp3. Lanza error solo si TODAS fallan.
async function googleCloudTts(text, env, rate) {
  return gctts(text, env.GOOGLE_TTS_KEY, GTTS_LANG, GTTS_VOICES, rate);
}

// Google Cloud TTS generico (ES o EN). Prueba las voces en orden y usa la 1a que
// funcione. `rate` (0.5-1.5) ajusta la velocidad (titulos mas lentos = carino).
// Chirp3-HD soporta speakingRate; si una voz no lo acepta, reintenta sin rate.
async function gctts(text, key, langCode, voiceNames, rate) {
  if (!key) throw new Error("sin GOOGLE_TTS_KEY");
  const url = "https://texttospeech.googleapis.com/v1/text:synthesize?key=" + key;
  const useRate = rate >= 0.5 && rate <= 1.5;
  let lastErr = "";
  for (const name of voiceNames) {
    for (const withRate of (useRate ? [true, false] : [false])) {
      const audioConfig = { audioEncoding: "MP3" };
      if (withRate) audioConfig.speakingRate = rate;
      const body = { input: { text }, voice: { languageCode: langCode, name }, audioConfig };
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (r.ok) {
        const data = await r.json();
        if (data.audioContent) return { audio: data.audioContent, voice: name };
        lastErr = "sin audioContent (" + name + ")";
        break; // sin audio: prueba la siguiente voz, no el mismo con/sin rate
      }
      lastErr = "gctts " + r.status + " " + (await r.text().catch(() => "")).slice(0, 120);
      // si fallo CON rate, el bucle interno reintenta SIN rate antes de rendirse.
    }
  }
  throw new Error(lastErr || "gctts fallo");
}

// Fallback robotico: Google Translate TTS. Concatena los mp3. `tl` = idioma
// (es por defecto; it/pt/fr/ja para los demas idiomas meta).
async function googleTts(text, tl = "es") {
  const chunks = splitForTts(text, 190);
  const parts = [];
  let total = 0;
  for (const c of chunks) {
    const url = "https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=" + encodeURIComponent(tl) + "&q=" + encodeURIComponent(c);
    const r = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
        "Referer": "https://translate.google.com/",
      },
    });
    if (!r.ok) throw new Error("gtts " + r.status);
    const b = new Uint8Array(await r.arrayBuffer());
    parts.push(b); total += b.length;
  }
  const all = new Uint8Array(total);
  let off = 0;
  for (const b of parts) { all.set(b, off); off += b.length; }
  return abToBase64(all.buffer);
}

// VOZ MULTILINGUE (Camino 3, estilo Lerna): UNA sola voz que lee texto MIXTO
// espanol+ingles en UNA peticion y cambia de idioma sola (sin pegar audios ->
// sin micro-pausas). Usa Azure Speech (voces *MultilingualNeural). Requiere
// secrets AZURE_TTS_KEY + AZURE_TTS_REGION. Devuelve base64 mp3.
const AZURE_VOICE = "en-US-AvaMultilingualNeural"; // habla 40+ idiomas, code-switching natural
function xmlEscape(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
async function azureTts(text, env, rate) {
  const key = env.AZURE_TTS_KEY;
  const region = env.AZURE_TTS_REGION;
  if (!key || !region) throw new Error("sin AZURE_TTS_KEY/REGION");
  const url = `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`;
  const useRate = rate >= 0.5 && rate <= 1.5;
  const prosody = useRate
    ? `<prosody rate="${Math.round((rate - 1) * 100)}%">${xmlEscape(text)}</prosody>`
    : xmlEscape(text);
  const ssml = `<speak version='1.0' xml:lang='en-US'>` +
    `<voice name='${AZURE_VOICE}'>${prosody}</voice></speak>`;
  const r = await fetch(url, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": key,
      "Content-Type": "application/ssml+xml",
      "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
      "User-Agent": "learning-up",
    },
    body: ssml,
  });
  if (!r.ok) throw new Error("azure " + r.status + " " + (await r.text().catch(() => "")).slice(0, 120));
  return abToBase64(await r.arrayBuffer());
}

// VOZ EMOCIONAL (hibrido, SOLO ingles puro): voz Azure "Standard" con estilo de
// emocion REAL via SSML (mstts:express-as) -- a diferencia de AZURE_VOICE de
// arriba (Multilingue), esta SI tiene "cheerful"/"excited"/etc., pero es
// MONOLINGUE en ingles. Por eso SOLO se usa cuando el turno es ingles puro
// (lang === "en", sin espanol mezclado): el espanol sigue con la voz de
// siempre (OpenAI), para no sonar "gringo" explicando en espanol. El cambio de
// motor pasa SIEMPRE entre turnos completos, nunca a mitad de una frase --
// pegar dos voces distintas dentro de la misma oracion si se notaria.
// Pedido real: "Mathias suena lineal, sin vida" y las instrucciones de tono de
// OpenAI (ver OPENAI_STYLES) no fueron suficientes.
const AZURE_STYLED_VOICE = "en-US-GuyNeural"; // voz Standard con soporte amplio de estilos
const AZURE_EXPRESS_STYLES = { cheerful: "cheerful" };
async function azureStyledTts(text, env, rate, style) {
  const key = env.AZURE_TTS_KEY;
  const region = env.AZURE_TTS_REGION;
  if (!key || !region) throw new Error("sin AZURE_TTS_KEY/REGION");
  const azStyle = AZURE_EXPRESS_STYLES[style];
  if (!azStyle) throw new Error("estilo Azure invalido");
  const url = `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`;
  const useRate = rate >= 0.5 && rate <= 1.5;
  const body = xmlEscape(text);
  const inner = useRate ? `<prosody rate="${Math.round((rate - 1) * 100)}%">${body}</prosody>` : body;
  const ssml = `<speak version='1.0' xml:lang='en-US' xmlns:mstts='https://www.w3.org/2001/mstts'>` +
    `<voice name='${AZURE_STYLED_VOICE}'><mstts:express-as style='${azStyle}'>${inner}</mstts:express-as></voice></speak>`;
  const r = await fetch(url, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": key,
      "Content-Type": "application/ssml+xml",
      "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
      "User-Agent": "learning-up",
    },
    body: ssml,
  });
  if (!r.ok) throw new Error("azure-styled " + r.status + " " + (await r.text().catch(() => "")).slice(0, 120));
  return abToBase64(await r.arrayBuffer());
}

// VOZ MULTILINGUE alternativa 1: OpenAI TTS (gpt-4o-mini-tts). Una sola voz muy
// natural que lee texto mixto es+en y cambia de idioma sola. Requiere secret
// OPENAI_API_KEY. Devuelve base64 mp3.
const OPENAI_VOICE = "alloy"; // alloy/echo/fable/nova/shimmer/onyx (todas multilingues)
// Voces OpenAI permitidas. Asi cada PROFE puede tener SU voz (Megan mujer,
// Mathias hombre) sin arriesgar una voz invalida (la API las rechaza).
const OPENAI_VOICES = new Set(["alloy", "echo", "fable", "onyx", "nova", "shimmer", "ash", "sage", "coral"]);
// Instrucciones de TONO (gpt-4o-mini-tts las soporta aparte del texto: no
// cambian QUE dice, solo COMO lo dice -- energia, calidez, ritmo). En ingles
// porque el modelo las sigue mejor asi, aunque el audio resultante sea en
// espanol/ingles segun el texto. Pedido real: Mathias sonaba "lineal, aburrido,
// sin vida" -- necesitaba mas que una voz distinta, necesitaba ENERGIA real.
const OPENAI_STYLES = {
  cheerful: "Speak like an upbeat, warm, genuinely excited friend who loves this " +
    "conversation. Vary your pitch and pacing naturally -- speed up a little on " +
    "exciting parts, add light emphasis on key words, use a real smile in your " +
    "voice. Never sound flat, monotone, or like you are reading a script.",
};
async function openaiTts(text, env, rate, ttsVoice, style) {
  const key = env.OPENAI_API_KEY;
  if (!key) throw new Error("sin OPENAI_API_KEY");
  const body = {
    model: "gpt-4o-mini-tts",
    voice: OPENAI_VOICES.has(ttsVoice) ? ttsVoice : OPENAI_VOICE,
    input: String(text),
    response_format: "mp3",
  };
  if (rate >= 0.5 && rate <= 1.5) body.speed = rate;
  if (OPENAI_STYLES[style]) body.instructions = OPENAI_STYLES[style];
  const r = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: { "Authorization": "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error("openai " + r.status + " " + (await r.text().catch(() => "")).slice(0, 120));
  return abToBase64(await r.arrayBuffer());
}

// VOZ MULTILINGUE alternativa 2 (SIN key nueva): Google Chirp3-HD. NO hace
// code-switching perfecto, PERO lee TODO el texto mixto con UNA sola voz (misma
// persona) en UNA peticion -> sin pegar dos audios = fluido. Reusa GOOGLE_TTS_KEY.
const GMULTI_VOICE = "es-US-Chirp3-HD-Aoede"; // misma persona que el espanol de la app
async function googleMultiTts(text, env, rate) {
  const gc = await gctts(text, env.GOOGLE_TTS_KEY, "es-US", [GMULTI_VOICE, "en-US-Chirp3-HD-Aoede"], rate);
  return gc && gc.audio ? gc.audio : null;
}

// ---- VOZ: texto -> audio -------------------------------------------------
async function handleTts(request, env, origin, controlarUsoFn) {
  let body;
  try { body = await request.json(); }
  catch { return json({ error: "JSON invalido." }, 400, origin); }

  const text = String(body.text || "").slice(0, 600).trim();
  const lang = String(body.lang || "es").slice(0, 5);
  const voice = AURA_VOICES.has(body.voice) ? body.voice : "asteria";
  // Voz Google Chirp3-HD ingles (Worker nuevo): solo se acepta el patron oficial.
  const voiceHd = typeof body.voiceHd === "string" && /^en-US-Chirp3-HD-[A-Za-z]+$/.test(body.voiceHd) ? body.voiceHd : "";
  const gender = body.gender === "M" ? "M" : "F";
  // Voz OpenAI por PROFE (Megan=nova, Mathias=ash, Susan=nova). Si no viene
  // o es invalida, cae a la voz por defecto (alloy).
  const ttsVoice = OPENAI_VOICES.has(body.ttsVoice) ? body.ttsVoice : "";
  // Tono de entrega (solo OpenAI): whitelist, nunca texto libre del cliente
  // hacia la IA (ver OPENAI_STYLES arriba).
  const style = OPENAI_STYLES[body.style] ? body.style : "";
  // Velocidad opcional (0.5-1.5). 0 = velocidad normal (no forzar).
  let rate = Number(body.rate);
  if (!(rate >= 0.5 && rate <= 1.5)) rate = 0;
  if (!text) return json({ error: "Sin texto." }, 400, origin);

  const isEn = lang.toLowerCase().startsWith("en");
  // Voz HD ingles efectiva: la pedida, o una por genero (para que TODO el ingles
  // suene humano por defecto, no solo los dialogos). Vacia si no hay clave Google.
  const hdEn = env.GOOGLE_TTS_KEY ? (voiceHd || (gender === "M" ? "en-US-Chirp3-HD-Charon" : "en-US-Chirp3-HD-Aoede")) : "";

  // 1) CACHE HIT: si hay binding KV y ya generamos este audio, lo servimos ya.
  //    La clave incluye la voz REAL usada (HD o Aura) y el rate (afectan el audio).
  //    Si OpenAI esta activo, la clave se namespacea a su voz -> audio consistente.
  const kv = env.AUDIO_KV;
  // El hibrido (ver azureStyledTts arriba) solo aplica a ingles PURO con estilo
  // "cheerful": espanol y texto mixto siguen con OpenAI de siempre. Se decide
  // ACA (antes de armar la clave de cache) para que un mismo texto en espanol
  // vs en ingles nunca comparta cache entre motores distintos.
  const useAzureStyled = isEn && AZURE_EXPRESS_STYLES[style] && env.AZURE_TTS_KEY && env.AZURE_TTS_REGION;
  const keyVoice = useAzureStyled
    ? "azure-styled:" + AZURE_STYLED_VOICE + ":" + style + "@" + (rate || "n")
    : (env.OPENAI_API_KEY ? "openai:" + (ttsVoice || OPENAI_VOICE) + (style ? ":" + style : "") : (isEn ? (hdEn || voice) : "es")) + "@" + (rate || "n");
  let key = null;
  if (kv) {
    try {
      key = await cacheKey(lang, keyVoice, text);
      const hit = await kv.get(key, { type: "json" });
      if (hit && hit.audio) {
        return json({ ...hit, cached: true }, 200, origin);
      }
    } catch { /* si el cache falla, seguimos generando normal */ }
  }

  // 2) Generar el audio (y, si hay KV, guardarlo para la proxima).
  //    AQUI es donde se cuenta para el limite: no hubo cache, asi que esta
  //    peticion SI va a costar dinero. Lo de arriba (cache hit) sale gratis y
  //    no debe penalizar al alumno que repasa.
  //
  // MODO ECONOMICO (no corte en seco): si el alumno YA gasto su cupo de IA de
  // PAGO hoy, en vez de devolver 429 de una vez, se seguira generando audio
  // pero SOLO con los motores GRATIS (Aura/Workers AI para ingles, Google
  // Translate TTS para el resto) -- ver mas abajo, cada rama salta los
  // motores pagos (OpenAI/Azure/Google Cloud) cuando `economico` es true. Si
  // ni siquiera el motor gratis responde, ahi si se corta (ver catch final).
  let economico = false;
  if (controlarUsoFn) {
    const uso = await controlarUsoFn(body.userId);
    economico = !!uso.bloquear;
  }

  const store = async (payload) => {
    if (kv && key && payload && payload.audio) {
      // 30 dias de TTL: texto fijo, pero deja que se refresque si cambia la voz.
      try { await kv.put(key, JSON.stringify(payload), { expirationTtl: 2592000 }); }
      catch { /* mejor sin cache que romper la respuesta */ }
    }
    return json(payload, 200, origin);
  };

  try {
    // HIBRIDO: ingles puro con estilo "cheerful" -> Azure Standard con emocion
    // REAL (ver azureStyledTts arriba). Si falla, cae al MOTOR PRINCIPAL de
    // abajo (OpenAI) -- el alumno nunca se queda sin audio por esto.
    if (!economico && useAzureStyled) {
      try {
        const audio = await azureStyledTts(text, env, rate, style);
        if (audio) return store({ audio, engine: "azure-styled", voice: AZURE_STYLED_VOICE });
      } catch (e) {
        console.warn("[bymax] Azure styled fallo, cayendo a OpenAI:", e && e.message ? e.message : e);
      }
    }

    // MOTOR PRINCIPAL: OpenAI TTS (gpt-4o-mini-tts). Es la voz que queremos en
    // TODA la app: ingles, espanol y texto mixto, con UNA sola voz natural. Si
    // esta configurado (OPENAI_API_KEY), se usa SIEMPRE que NO sea modo
    // economico; los demas motores (Azure/Google/Aura) quedan solo de
    // respaldo si OpenAI falla, no esta, o el alumno ya gasto su cupo pago.
    if (!economico && env.OPENAI_API_KEY) {
      try {
        const audio = await openaiTts(text, env, rate, ttsVoice, style);
        if (audio) return store({ audio, engine: "openai", voice: ttsVoice || OPENAI_VOICE });
      } catch (e) {
        // Mismo motivo que en el chat: si no se loguea, un "sin saldo" en
        // OpenAI pasa totalmente desapercibido y toda la voz se va a los
        // motores de respaldo (Aura/Google) sin que nadie sepa por que.
        console.warn("[bymax] OpenAI TTS fallo, cayendo a respaldo:", e && e.message ? e.message : e);
      }
    }

    // VOZ MULTILINGUE (una sola voz para texto mixto es+en). Cadena de motores
    // por orden de calidad; usa el PRIMERO que este configurado:
    //   1) Azure (AZURE_TTS_KEY+REGION)  2) OpenAI (OPENAI_API_KEY)
    //   3) Google Chirp3-HD (GOOGLE_TTS_KEY, misma persona, SIN key nueva).
    // Si ninguno esta, 501 -> el cliente cae a mono (una voz por idioma).
    // NINGUNO de estos 3 es gratis -> en modo economico se salta todo el
    // bloque: el cliente YA cae solo a la voz nativa del navegador
    // (speechSynthesis) cuando este endpoint falla, ver ui/cloud-tts.js.
    if (lang === "multi") {
      if (economico) {
        return json({
          error: "Voz multilingue no disponible en modo economico (cupo de hoy agotado).",
          limite: true,
        }, 429, origin);
      }
      if (env.AZURE_TTS_KEY && env.AZURE_TTS_REGION) {
        const audio = await azureTts(text, env, rate);
        if (audio) return store({ audio, engine: "azure-multi", voice: AZURE_VOICE });
      }
      if (env.OPENAI_API_KEY) {
        const audio = await openaiTts(text, env, rate, ttsVoice, style);
        if (audio) return store({ audio, engine: "openai-multi", voice: ttsVoice || OPENAI_VOICE });
      }
      if (env.GOOGLE_TTS_KEY) {
        const audio = await googleMultiTts(text, env, rate);
        if (audio) return store({ audio, engine: "google-multi", voice: GMULTI_VOICE });
      }
      return json({ error: "Voz multilingue no configurada (Azure/OpenAI/Google)." }, 501, origin);
    }
    if (isEn) {
      // 1) Google Chirp3-HD ingles: voz humana, con genero y velocidad. PAGA
      //    -> se salta en modo economico. Por defecto (sin economico) TODO el
      //    ingles usa Chirp3-HD (hdEn); Aura queda de respaldo.
      if (!economico && hdEn) {
        try {
          const gc = await gctts(text, env.GOOGLE_TTS_KEY, "en-US", [hdEn], rate);
          if (gc && gc.audio) return store({ audio: gc.audio, engine: "google-cloud-en", voice: gc.voice });
        } catch (e) { /* cae a Aura abajo */ }
      }
      // 2) Respaldo (y MOTOR UNICO en modo economico): Deepgram Aura. Corre
      //    sobre Workers AI, que trae FREE TIER incluido (10,000 neurons/dia
      //    por cuenta) -- es la IA SUPLENTE real para cuando se agoto el cupo
      //    de pago. Si este tambien falla (ej. el free tier de Workers AI ya
      //    se agoto ESE dia, algo mucho menos probable), ahi si no hay mas
      //    remedio que el mensaje de "vuelve manana" (ver catch final).
      if (!env.AI) return json({ error: "Falta el binding 'AI' (Workers AI)." }, 500, origin);
      const out = await env.AI.run(TTS_MODEL_EN, { text, speaker: voice, encoding: "mp3" });
      const audio = await toBase64Audio(out);
      if (!audio) return json({ error: "TTS sin audio." }, 502, origin);
      return store({ audio, engine: economico ? "aura-economico" : "aura", voice });
    }
    // OTROS IDIOMAS META (it/pt/fr/ja) -> Google Cloud TTS con la voz de ESE
    // idioma. Antes caian por error a la rama de espanol (voz es-US leyendo
    // italiano = suena gringo/espanol). Solo se llega aqui si OpenAI no atendio
    // (OpenAI es multilingue y ya cubre estos idiomas cuando esta configurado).
    const other = GTTS_LANGS[lang.slice(0, 2).toLowerCase()];
    if (other) {
      // Modo economico: salta DIRECTO a Google Translate TTS (gratis, sin key,
      // robotico pero funcional) -- nunca intenta el Google Cloud TTS pago.
      if (economico) {
        return json({ audio: await googleTts(text, other.lang.slice(0, 2)), engine: "google-translate-economico" }, 200, origin);
      }
      try {
        const gc = await gctts(text, env.GOOGLE_TTS_KEY, other.lang, other.voices, rate);
        if (gc && gc.audio) return store({ audio: gc.audio, engine: "google-cloud-" + lang.slice(0, 2), voice: gc.voice });
      } catch (e) {
        // Ultimo recurso: Google Translate TTS en el idioma correcto (robotico
        // pero al menos NO suena en otro idioma). No se cachea.
        return json({ audio: await googleTts(text, other.lang.slice(0, 2)), engine: "google-translate", gcttsError: String(e).slice(0, 180) }, 200, origin);
      }
    }
    // ESPANOL -> Google Cloud TTS (voz latina natural) si no es economico.
    // En economico: Google Translate TTS directo (gratis, robotico).
    if (economico) {
      const audio = await googleTts(text);
      if (!audio) return json({ error: "TTS sin audio." }, 502, origin);
      return json({ audio, engine: "google-economico" }, 200, origin);
    }
    try {
      const gc = await googleCloudTts(text, env, rate);
      if (gc && gc.audio) return store({ audio: gc.audio, engine: "google-cloud", voice: gc.voice });
    } catch (e) {
      // Fallback robotico NO se cachea (para que reintente Chirp3-HD la proxima).
      return json({ audio: await googleTts(text), engine: "google", gcttsError: String(e).slice(0, 180) }, 200, origin);
    }
    const audio = await googleTts(text);
    if (!audio) return json({ error: "TTS sin audio." }, 502, origin);
    return json({ audio, engine: "google" }, 200, origin);
  } catch (e) {
    return json({ error: "TTS fallo.", detail: String(e).slice(0, 200) }, 502, origin);
  }
}

// ---- CHAT: dudas de ingles con Gemini ------------------------------------

// CEREBRO: OpenAI Chat (gpt-4o-mini), motor PRINCIPAL para TODO el chat (ver
// handleChat mas abajo para el orden real: OpenAI primero, Gemini de respaldo
// si falla). Convierte el hilo estilo Gemini (role user/model, parts[{text}])
// al formato de OpenAI.
async function openaiChat(systemText, alt, env, maxTokens) {
  const messages = [{ role: "system", content: systemText }];
  for (const c of alt) {
    const text = (c.parts || []).map((p) => p.text).join("");
    messages.push({ role: c.role === "model" ? "assistant" : "user", content: text });
  }
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": "Bearer " + env.OPENAI_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "gpt-4o-mini", messages, temperature: 0.7, max_tokens: maxTokens || 800 }),
  });
  if (!r.ok) throw new Error("openai-chat " + r.status + " " + (await r.text().catch(() => "")).slice(0, 160));
  const data = await r.json().catch(() => null);
  const answer = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!answer || !answer.trim()) throw new Error("openai-chat sin respuesta");
  return answer.trim();
}

// MODELO GRATIS de respaldo (Workers AI, binding "AI"): liviano, pero sirve
// para el "modo economico" (ver mas abajo) sin gastar nada del presupuesto de
// OpenAI/Gemini. Free tier: 10,000 neurons/dia POR CUENTA (compartido con
// Aura TTS, que usa el mismo binding) -- una pregunta corta gasta ~3-6
// neurons, asi que alcanza para miles de respuestas gratis al dia.
const FREE_CHAT_MODEL = "@cf/ibm-granite/granite-4.0-h-micro";

/**
 * "Modo economico": IA SUPLENTE 100% gratis para cuando un alumno YA gasto su
 * cupo de IA de PAGO hoy (ver controlarUso/LIMITE_DIARIO). En vez de cortar
 * en seco con "vuelve manana", el alumno sigue conversando con un modelo mas
 * chico y simple -- nunca se queda sin profe a mitad de practica. Mismo
 * formato {messages} que openaiChat (reusa el armado del hilo tal cual).
 * @throws si no hay binding AI o Workers AI no responde (ahi si se corta).
 */
async function workersAiChat(systemText, alt, env, maxTokens) {
  if (!env.AI) throw new Error("sin binding AI (Workers AI)");
  const messages = [{ role: "system", content: systemText }];
  for (const c of alt) {
    const text = (c.parts || []).map((p) => p.text).join("");
    messages.push({ role: c.role === "model" ? "assistant" : "user", content: text });
  }
  const out = await env.AI.run(FREE_CHAT_MODEL, { messages, max_tokens: maxTokens || 400 });
  const answer = out && out.response;
  if (!answer || !answer.trim()) throw new Error("workers-ai sin respuesta");
  return answer.trim();
}

async function handleChat(request, env, origin, economico) {
  // El modo economico (IA suplente gratis, Workers AI) NO necesita Gemini --
  // por eso este guardado se salta cuando `economico` es true. Si llega a
  // faltar tambien el binding AI, el branch de modo economico (mas abajo) ya
  // lo maneja con su propio try/catch, no hace falta duplicarlo aqui.
  if (!economico && !env.GEMINI_API_KEY) {
    return json({ error: "Falta configurar GEMINI_API_KEY en el Worker." }, 500, origin);
  }
  let body;
  try { body = await request.json(); }
  catch { return json({ error: "JSON invalido." }, 400, origin); }

  // El CV necesita MUCHO mas espacio que un turno de chat: el prompt lleva la
  // estructura pedida (~1.400 chars) MAS el CV entero del candidato, que son
  // varios miles. Con el tope de 800 se cortaba en el 11% del prompt y el CV
  // NO LLEGABA NUNCA: la IA veia la estructura, no veia los datos, y devolvia
  // una plantilla con [placeholders]. El usuario subia su CV para nada.
  //
  // 24.000 chars ~ 6.000 tokens de entrada: cabe de sobra en gpt-4o-mini y en
  // Gemini Flash, y cuesta centimos. El tope sigue existiendo para que nadie
  // mande un libro entero.
  const esCv = String(body.topic || "").trim().toLowerCase() === "cv";
  const esJobMode = body.mode === "job-match" || body.mode === "job-queries";
  const TOPE_PREGUNTA = (esCv || esJobMode) ? 24000 : 800;

  const question = String(body.question || "").slice(0, TOPE_PREGUNTA).trim();
  const context = String(body.context || "").slice(0, 600).trim();
  if (!question) return json({ error: "Escribe una pregunta." }, 400, origin);

  // MODO CONVERSACION: companero de charla en ingles guiado por tema + nivel.
  const isConversation = body.mode === "conversation";
  const isClass = body.mode === "class";
  const isStory = body.mode === "story";
  const isInterview = body.mode === "interview";
  const isRoleplay = body.mode === "roleplay";
  const isAssistant = body.mode === "assistant";
  // Modos "libres": el tema/contexto vive en el system prompt y el turno va tal cual.
  const freeMode = isConversation || isClass || isStory || isInterview || isRoleplay || isAssistant;
  const topic = String(body.topic || "").slice(0, 700).trim();
  const level = String(body.level || "").slice(0, 4).trim();
  // IDIOMA META (que aprende el alumno). Default ingles (retrocompatible).
  // El alumno SIEMPRE es hispanohablante -> explicaciones/TIP en espanol.
  const TARGET_NAMES = { en: "English", pt: "Brazilian Portuguese (pt-BR)", fr: "French", it: "Italian", ja: "Japanese" };
  const targetLang = String(body.targetLang || "en").slice(0, 5).toLowerCase().split("-")[0];
  const targetName = TARGET_NAMES[targetLang] || "English";
  // CV: prompt dedicado (reclutador, sin saludos) aunque el mode sea "chat".
  const isCv = topic === "cv";
  const isJobMatch = body.mode === "job-match";
  const isJobQueries = body.mode === "job-queries";
  // "PROFUNDIZAR" (vocab-class.js / bonus.js, mismo flag que ya usamos para la
  // excepcion de idioma): pide 3 ejemplos COMPLETOS con estructura+regla cada
  // uno, mas nota gramatical, mas conjugacion -- es, de lejos, el pedido mas
  // largo de toda la app. Bug real reportado: con el tope generico de 800
  // tokens la respuesta se cortaba a mitad del 2o/3er ejemplo y NUNCA llegaba
  // a escribir "NOTA GRAMATICAL:" -- el parser no estaba roto, la IA de plano
  // no alcanzaba a terminar. Le damos mas presupuesto SOLO a este caso (no al
  // chat suelto en general) para no subir el costo/latencia de todo lo demas.
  const isDeepen = body.examplesInTargetLang === true;
  let systemText = isStory ? STORY_PROMPT
    : isInterview ? INTERVIEW_PROMPT
    : isRoleplay ? ROLEPLAY_PROMPT
    : isClass ? CLASS_PROMPT
    : isAssistant ? ASSISTANT_PROMPT
    : isConversation ? CONVERSATION_PROMPT
    : isJobMatch ? JOB_MATCH_PROMPT
    : isJobQueries ? JOB_QUERIES_PROMPT
    : isCv ? CV_PROMPT
    : SYSTEM_PROMPT;

  // NOMBRE DEL PROFE. "Bymax" es el nombre INTERNO del motor; el alumno habla
  // con Megan (cursos), Mathias (speaking) o Susan (entrevistas), y ademas
  // puede renombrarlos en Ajustes. El cliente manda cual toca: si la IA se
  // presentara como "Bymax" se romperia la ilusion (Mathias diria otro nombre).
  // Se sanea porque entra en el prompt: solo letras, espacios y guiones.
  const teacher = String(body.teacher || "").slice(0, 24).replace(/[^\p{L}\s'-]/gu, "").trim() || "Megan";
  systemText = systemText.replaceAll("{TEACHER}", teacher);

  // JAPONES: pedido real de un alumno -- "es una lengua muy extrana para el
  // latino, pon SIEMPRE como se pronuncia en cada ejemplo donde haya
  // escritura". El kana/kanji no se lee como el alfabeto latino, asi que
  // CUALQUIER texto japones (palabra suelta U oracion completa) necesita su
  // romaji al lado, no solo el vocabulario nuevo.
  //
  // Se aplica UNA SOLA VEZ, de forma INCONDICIONAL en cuanto targetLang es
  // "ja" (ver abajo) -- NO depende del modo. Antes vivia duplicada dentro de
  // freeMode Y de examplesInTargetLang por separado, y cada NUEVO sitio que
  // generara japones (ej. features/vocab-class.js: "Revisar mi frase") se
  // quedaba sin romaji hasta que alguien se acordara de agregarla ahi tambien
  // -- bug real reportado dos veces por el mismo motivo. Poniendola una sola
  // vez, condicionada SOLO al idioma, cierra esa clase de bug para siempre:
  // cualquier llamada futura con targetLang="ja" la hereda gratis.
  const jaRomajiRule = () =>
    `\n\n[JAPONES PARA HISPANOHABLANTES -- REGLA OBLIGATORIA]\n` +
    `El alumno apenas esta aprendiendo a leer hiragana/katakana. SIEMPRE que ` +
    `escribas CUALQUIER texto en japones -- una palabra suelta O una oracion ` +
    `de ejemplo completa -- agrega INMEDIATAMENTE despues, entre parentesis, ` +
    `su lectura en romaji (letras latinas). Nunca dejes japones sin su romaji.\n` +
    `Formato exacto:\n` +
    `  Palabra: \u53cb\u9054 (tomodachi)\n` +
    `  Oracion: \u5f7c\u306f\u53cb\u9054\u3067\u3059 (Kare wa tomodachi desu)`;
  if (targetLang === "ja") systemText += jaRomajiRule();

  if (freeMode) {
    systemText += `\n\nTEMA/CONTEXTO: ${topic || "general"}` +
      `\nNIVEL del alumno (MCER): ${level || "B1"}` +
      `\nIDIOMA META (el que el alumno aprende): ${targetName}. El alumno es HISPANOHABLANTE.` +
      `\nREGLA MAESTRA: toda practica hablada y los ejemplos van en ${targetName} (NO en ingles si el idioma meta no es ingles). Las explicaciones/correcciones van en ESPANOL.`;
  }

  // EXCEPCION PUNTUAL a la "Regla de oro" del SYSTEM_PROMPT por defecto
  // ("responde SIEMPRE en espanol, el ingles va entre comillas"): esa regla
  // esta pensada para cuando Bymax le EXPLICA algo al alumno, pero rompe por
  // completo las pantallas de "Ejemplos en contexto" (vocab-class.js /
  // bonus.js), que SI necesitan frases de ejemplo COMPLETAS en el idioma
  // meta. Bug real reportado: sin esto, el modelo producia frases mezcladas
  // tipo "Yo apply para un trabajo nuevo" -- ni espanol ni ingles, un
  // hibrido, porque la regla de oro ("NO NEGOCIABLE") le ganaba a la
  // instruccion especifica del prompt del cliente.
  //
  // OJO: se usa un flag EXPLICITO (`body.examplesInTargetLang`), NO el
  // `topic` -- vocab-class.js y bonus.js mandan el MISMO topic ("vocabulario"
  // / "verbos") tanto para pedir los ejemplos como para pedir feedback de la
  // frase propia del alumno ("Revisar mi frase"), y ESE segundo caso SI debe
  // seguir respondiendo casi todo en espanol. Adivinar por topic habria roto
  // ese otro flujo.
  if (body.examplesInTargetLang === true) {
    systemText += `\n\n[EXCEPCION DE IDIOMA PARA ESTA TAREA -- ANULA LA REGLA DE ORO DE ARRIBA]\n` +
      `Esta tarea pide generar EJEMPLOS DE USO para una palabra o verbo en ${targetName} ` +
      `(el idioma que el alumno esta aprendiendo). SOLO para las frases de ejemplo que te pida ` +
      `el usuario: escribelas ENTERAMENTE en ${targetName}, de principio a fin, SIN ninguna palabra ` +
      `en espanol y SIN comillas -- eso NO es Spanglish, es el ejemplo completo que se pidio. ` +
      `Todo lo DEMAS que pida el formato (traducciones, estructura gramatical, notas, reglas) va ` +
      `en ESPANOL como de costumbre. Sigue AL PIE DE LA LETRA el formato exacto que te de el usuario.`;
  }

  // PROTOCOLO SAY/TIP/VOCAB para Clase y Conversacion (voz de UNA sola voz,
  // estilo Lerna):
  //  - immersive=true  (voz normal): HABLA solo en INGLES; toda explicacion,
  //    correccion o ayuda en espanol va en lineas "TIP:" que el alumno LEE (no se
  //    hablan) -> el audio nunca mezcla idiomas = fluidez total.
  //  - immersive=false (voz multilingue Azure activa): puede hablar en espanol e
  //    ingles con naturalidad; una sola voz bilingue lee todo.
  //  - VOCAB: (pedido real de un alumno, clase de Gramatica): cuando el alumno
  //    dice "no entiendo esto" o "no se como se dice X porque no tengo el
  //    vocabulario", la profe suele ensenar palabras nuevas sobre la marcha --
  //    pero esas palabras se perdian en el chat, sin quedar a la vista. Con
  //    esta linea, el cliente (features/bymax-session.js) las detecta y las
  //    agrega SOLAS al panel "Tu guia de clase" (solo en la clase de
  //    Gramatica; en otras pantallas simplemente no se usa ese panel).
  if (isClass || isConversation) {
    const immersive = body.immersive !== false; // default: inmersion (sin Azure)
    const vocabRule =
      `\n- Si le ensenas una palabra o expresion de vocabulario NUEVA que el alumno\n` +
      `  no sabia, agrega TAMBIEN una linea aparte que empiece EXACTAMENTE con\n` +
      `  "VOCAB:" con el formato "VOCAB: <palabra en ${targetName}> = <traduccion en espanol>"\n` +
      `  (maximo 3 lineas VOCAB por turno). Esa linea NO se habla, es un apunte visual.`;
    systemText += immersive
      ? `\n\n[MODO INMERSION - VOZ]\n` +
        `- HABLA (lo que se lee en voz alta) SIEMPRE en ${targetName}, a nivel del alumno.\n` +
        `- Toda explicacion, traduccion, correccion o ayuda en ESPANOL va en lineas\n` +
        `  aparte que empiezan EXACTAMENTE con "TIP:" (el alumno las LEE, no se hablan).\n` +
        vocabRule +
        `\n- Ejemplo de formato (adapta el idioma hablado a ${targetName}):\n` +
        `  <frase de practica en ${targetName}>\n` +
        `  TIP: <ayuda breve en espanol>\n` +
        `  VOCAB: <palabra nueva en ${targetName}> = <traduccion>\n` +
        `- NUNCA metas espanol fuera de una linea "TIP:"/"VOCAB:". El cuerpo hablado es 100% ${targetName}.`
      : `\n\n[MODO VOZ MULTILINGUE]\n` +
        `- Puedes explicar en espanol y hacer practicar en ${targetName} con naturalidad.\n` +
        `- Si corriges, puedes usar una linea aparte que empiece con "TIP:".\n` +
        vocabRule +
        `\n- Sigue la regla anti-mezcla: no mezcles ambos idiomas dentro de una misma oracion.`;
  }

  // MEMORIA DE CONVERSACION: el cliente manda los turnos previos en `history`
  // ([{role:"user"|"model", text}]). Reconstruimos el hilo para que Bymax
  // recuerde de que hablabamos. Guardrails (presupuesto $1): max 10 turnos y
  // ~6000 chars totales; textos largos se recortan. El contexto de la leccion
  // solo viaja en el 1er turno (ya vive en el historial despues) -> ahorra tokens.
  const rawHistory = Array.isArray(body.history) ? body.history : [];
  const contents = [];
  let histChars = 0;
  for (const h of rawHistory.slice(-10)) {
    const role = h && h.role === "model" ? "model" : "user";
    const text = String((h && h.text) || "").slice(0, 1200).trim();
    if (!text) continue;
    histChars += text.length;
    contents.push({ role, parts: [{ text }] });
  }
  // Recorte por tamano total: soltamos los turnos mas viejos si nos pasamos.
  while (histChars > 6000 && contents.length > 1) {
    const dropped = contents.shift();
    histChars -= dropped.parts[0].text.length;
  }
  // Gemini exige que la conversacion empiece con un turno "user".
  while (contents.length && contents[0].role !== "user") contents.shift();

  // En modos libres (conversacion/cuento/entrevista/roleplay) el contexto vive en
  // el system prompt -> el turno va tal cual. En tutoria, el contexto de la
  // leccion se antepone a la pregunta.
  const userText = freeMode
    ? question
    : (context
        ? `Contexto de la leccion actual: ${context}\n\nPregunta del alumno: ${question}`
        : `Pregunta del alumno: ${question}`);
  contents.push({ role: "user", parts: [{ text: userText }] });

  // BLINDAJE: Gemini exige roles ALTERNOS (user/model/user...). Si llegan dos
  // turnos seguidos del mismo rol (historial raro, turno perdido), colapsamos la
  // racha quedandonos con el ultimo -> nunca mandamos un hilo invalido (400).
  const alt = [];
  for (const c of contents) {
    if (alt.length && alt[alt.length - 1].role === c.role) alt[alt.length - 1] = c;
    else alt.push(c);
  }

  // MODO ECONOMICO: el alumno YA gasto su cupo de IA de pago hoy (ver
  // controlarUso/LIMITE_DIARIO en el dispatcher). En vez de cortar en seco,
  // sigue con la IA SUPLENTE gratis (Workers AI) -- mas simple, pero nunca un
  // punto muerto. A PROPOSITO no cae a OpenAI/Gemini bajo ningun motivo: eso
  // rompería por completo el sentido del limite (proteger el presupuesto de
  // pago). Si hasta el modo economico falla (ej. Workers AI sin binding o su
  // propio free tier agotado ESE dia -- raro), ahi si no queda mas que pedirle
  // al alumno que vuelva manana.
  if (economico) {
    try {
      const maxTok = isCv ? 1024 : isDeepen ? 800 : 400;
      const answer = await workersAiChat(systemText, alt, env, maxTok);
      return json({ answer, brain: "economico" }, 200, origin);
    } catch (e) {
      console.warn("[bymax] modo economico (Workers AI) fallo:", e && e.message ? e.message : e);
      return json({
        error: "Has usado mucho la IA hoy y el modo economico tampoco esta disponible ahora. Vuelve manana.",
        limite: true,
      }, 429, origin);
    }
  }

  // CEREBRO por actividad: las CLASES y el CV usan OpenAI (GPT-4o-mini); las
  // llamadas con Bymax (conversacion/listening) y las entrevistas usan Gemini.
  // Si OpenAI falla, caemos a Gemini (el alumno nunca se queda sin respuesta).
  //
  // EL CV ENTRA AQUI A PROPOSITO. Antes iba como "interview" -> solo Gemini,
  // sin respaldo: un 503 de Google ("model is currently experiencing high
  // demand") dejaba al usuario sin CV y sin alternativa. Es justo el caso que
  // menos puede fallar: alguien preparando una candidatura real.
  // CEREBRO: OpenAI PRIMERO para TODO el chat (si hay key), Gemini de respaldo.
  //
  // ANTES esto decia "if ((isClass || isCv) && env.OPENAI_API_KEY)": solo Clase
  // y CV intentaban OpenAI; conversacion/entrevista/roleplay/cuento/vocabulario
  // iban DIRECTO a Gemini, sin red de seguridad. Confirmado que OpenAI SI esta
  // configurado, SI tiene saldo y SI responde (92 peticiones reales en 7 dias) -
  // no hay motivo para dejar la mayoria del trafico dependiendo en solitario
  // del tope gratis de Gemini (~15 peticiones/min para TODA la app). Si Gemini
  // se satura con 2+ alumnos usando la IA a la vez, antes NINGUN modo excepto
  // Clase/CV tenia donde caer. Ahora TODOS lo tienen.
  if (env.OPENAI_API_KEY) {
    try {
      const answer = await openaiChat(systemText, alt, env, isCv ? 4096 : isDeepen ? 1600 : 800);
      return json({ answer, brain: "openai" }, 200, origin);
    } catch (e) {
      // Si esto falla (sin saldo, key revocada, 429 de OpenAI...), cae a Gemini
      // abajo -> el alumno nunca se queda sin respuesta. Logueado para poder
      // diagnosticar sin adivinar (Cloudflare -> tu Worker -> Logs -> Begin log
      // stream): busca "insufficient_quota" (sin saldo) vs "invalid_api_key".
      console.warn("[bymax] OpenAI fallo, cayendo a Gemini:", e && e.message ? e.message : e);
    }
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${env.GEMINI_API_KEY}`;
  // thinkingConfig SOLO lo aceptan los modelos "thinking" (Gemini 2.5). Como MODEL
  // es un alias que Google ROTA, si el modelo actual no lo soporta, Gemini responde
  // 400 INVALID_ARGUMENT. Por eso, si hay 400, reintentamos SIN thinkingConfig.
  // Presupuesto de salida: un CV completo necesita MUCHO mas que una respuesta de
  // chat. CV -> 4096 tokens; "profundizar" (ver isDeepen) -> 1600; resto -> 800
  // (ahorra costo/latencia en el chat suelto, que si cabe comodo en 800).
  const baseGen = { temperature: 0.7, maxOutputTokens: isCv ? 4096 : isDeepen ? 1600 : 800 };
  const callGemini = (withThinking) => fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemText }] },
      contents: alt,
      generationConfig: withThinking ? { ...baseGen, thinkingConfig: { thinkingBudget: 0 } } : baseGen,
    }),
  });

  // REINTENTOS automaticos ante saturacion (503/429 de Google).
  //
  // ANTES: solo "class" y "cv" tenian red de seguridad (caian a OpenAI). Todo
  // lo demas (conversacion, entrevista, roleplay, cuento, y el "chat" suelto
  // que usa p.ej. el boton "Mas ejemplos" de la Clase de Vocabulario) iba
  // SOLO a Gemini: la primera vez que Google decia "estoy saturado" el alumno
  // veia el error, sin que nadie hubiera intentado una segunda vez. El "high
  // demand" de Google casi siempre es cosa de segundos -> reintentar aqui
  // mismo (el alumno nunca se entera) resuelve la mayoria de los casos sin
  // tocar el enrutamiento OpenAI/Gemini de cada modo.
  const REINTENTOS_SATURACION = 2; // 3 intentos en total
  const ESPERAS_MS = [400, 900];
  let res;
  let detail = "";
  for (let intento = 0; intento <= REINTENTOS_SATURACION; intento++) {
    try {
      res = await callGemini(true);
      if (res.status === 400) res = await callGemini(false); // alias sin "thinking"
    } catch (e) {
      return json({ error: "No se pudo contactar a Gemini." }, 502, origin);
    }
    if (res.ok) break;
    const saturado = res.status === 503 || res.status === 429;
    if (!saturado || intento === REINTENTOS_SATURACION) {
      detail = await res.text().catch(() => "");
      break;
    }
    await new Promise((r) => setTimeout(r, ESPERAS_MS[intento]));
  }

  if (!res.ok) {
    // 503/429 de Google = saturacion temporal, NO un fallo del usuario. Se
    // distingue para que la pantalla pueda decir "reintenta" en vez de soltar
    // un volcado tecnico que no ayuda a nadie. Si llegamos aqui, ya se agotaron
    // los reintentos automaticos de arriba.
    const saturado = res.status === 503 || res.status === 429;
    return json({
      error: saturado
        ? "El servicio de IA esta saturado ahora mismo. Reintenta en un momento."
        : "Gemini respondio con error.",
      retry: saturado,
      status: res.status,
      detail: detail.slice(0, 300),
    }, 502, origin);
  }

  const data = await res.json().catch(() => null);
  const answer = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!answer) return json({ error: "No pude responder esta vez." }, 502, origin);

  return json({ answer, brain: "gemini" }, 200, origin);
}

// ---------------------------------------------------------------------------
// BUSCA EMPLEO (opcional): proxy a JSearch (agregador de Google for Jobs via
// RapidAPI) para que la API key nunca viaje al navegador. Ver worker/README.md
// "Busca empleo" para como sacar la key gratis y pegarla como secret.
// Mientras falte RAPIDAPI_KEY, el endpoint responde un error claro (NO rompe
// el resto de la app): la pestana "Busca empleo" lo muestra como aviso amable.
// ---------------------------------------------------------------------------
async function handleJobSearch(request, env, origin) {
  if (!env.RAPIDAPI_KEY) {
    return json({ error: "Falta configurar la busqueda de empleos (RAPIDAPI_KEY). Ver worker/README.md." }, 503, origin);
  }
  let body;
  try { body = await request.json(); }
  catch { return json({ error: "JSON invalido." }, 400, origin); }

  const role = String(body.role || "").slice(0, 120).trim();
  if (!role) return json({ error: "Escribe el puesto que buscas." }, 400, origin);
  const location = String(body.location || "").slice(0, 120).trim();
  // modality: "remote" | "hybrid" | "onsite" | "" (cualquiera)
  const modality = String(body.modality || "").toLowerCase();
  const page = Math.max(1, Math.min(5, Number(body.page) || 1));
  // country: codigo ISO de 2 letras ("cr", "us"...). JSearch busca por defecto
  // en EE. UU., asi que el cliente lo manda segun la ubicacion. Lo validamos.
  const countryRaw = String(body.country || "").toLowerCase();
  const country = /^[a-z]{2}$/.test(countryRaw) ? countryRaw : "us";

  // JSearch combina el puesto + ubicacion en una sola query de texto libre.
  let query = role;
  if (location) query += " in " + location;
  if (modality === "remote") query += " remote";

  const qs = new URLSearchParams({
    query, page: String(page), num_pages: "1", country,
    ...(modality === "remote" ? { remote_jobs_only: "true" } : {}),
  });

  let res;
  try {
    res = await fetch("https://jsearch.p.rapidapi.com/search-v2?" + qs.toString(), {
      headers: {
        "X-RapidAPI-Key": env.RAPIDAPI_KEY,
        "X-RapidAPI-Host": "jsearch.p.rapidapi.com",
      },
    });
  } catch (e) {
    return json({ error: "No se pudo contactar al buscador de empleos." }, 502, origin);
  }
  if (res.status === 429) {
    return json({ error: "El buscador de empleos esta saturado hoy. Intenta manana.", limite: true }, 429, origin);
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    return json({ error: "El buscador de empleos respondio con error.", status: res.status, detail: detail.slice(0, 300) }, 502, origin);
  }
  const data = await res.json().catch(() => null);
  const raw = Array.isArray(data?.data) ? data.data : [];

  // Normalizado: solo lo que la UI necesita, defensivo ante campos faltantes
  // (la forma exacta de la respuesta de JSearch puede variar por vacante).
  const jobs = raw.slice(0, 20).map((j) => ({
    id: j.job_id || "",
    title: j.job_title || "(sin titulo)",
    company: j.employer_name || "",
    location: [j.job_city, j.job_country].filter(Boolean).join(", ") || (j.job_is_remote ? "Remoto" : ""),
    isRemote: !!j.job_is_remote,
    employmentType: j.job_employment_type || "",
    postedAt: j.job_posted_at_datetime_utc || "",
    applyLink: j.job_apply_link || "",
    description: String(j.job_description || "").slice(0, 3000),
  }));

  return json({ jobs, brain: "jsearch" }, 200, origin);
}

export default {
  async fetch(request, env) {
    const allowed = env.ALLOWED_ORIGIN || "*";
    const origin = request.headers.get("Origin") || allowed;
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    // /status va ANTES del filtro de POST: es una consulta de solo lectura y
    // tiene que poder abrirse con un GET desde el navegador para diagnosticar
    // ("?esta vivo el limite?") sin montar nada. No gasta cupo ni toca la IA.
    if (url.pathname === "/status") {
      try {
        return await handleStatus(request, env, origin);
      } catch (e) {
        return json({ error: "No pude leer el uso." }, 500, origin);
      }
    }

    if (request.method !== "POST") {
      return json({ error: "Usa POST." }, 405, origin);
    }
    if (env.ALLOWED_ORIGIN && origin && !origin.startsWith(env.ALLOWED_ORIGIN)) {
      return json({ error: "Origen no permitido." }, 403, origin);
    }

    // /jobs: busqueda de vacantes (JSearch). Gasto DISTINTO al cupo de IA de
    // pago (no toca Gemini/OpenAI), asi que no pasa por controlarUso.
    if (url.pathname === "/jobs") {
      try {
        return await handleJobSearch(request, env, origin);
      } catch (e) {
        return json({ error: "Error interno buscando empleos.", detail: String(e && e.message ? e.message : e).slice(0, 300) }, 500, origin);
      }
    }

    // BLINDAJE: cualquier excepcion NO controlada se devuelve como JSON CON
    // headers CORS. Si no, el navegador ve un 500 sin CORS y lo reporta como
    // "error de red" (falso "sin internet"). Asi siempre llega la causa real.
    try {
      // El /tts se cuenta DENTRO de handleTts (solo cuando hay que generar
      // audio de verdad: cache hit no cuesta nada) y YA lee `body.userId` ahi
      // mismo -- se lo pasa el a controlarUso, no hace falta tocar el body aqui.
      if (url.pathname === "/tts") {
        return await handleTts(request, env, origin, (uid) => controlarUso(request, env, false, uid));
      }

      // Tope de uso ANTES de gastar en IA de PAGO (solo el CHAT llega aqui).
      // `userId` (si el alumno esta logueado) decide el BUCKET del limite --
      // por alumno, no por IP (ver controlarUso). Se lee con request.clone()
      // para no "gastar" el body: handleChat hace su PROPIO request.json() mas
      // abajo, y un Request solo se puede leer una vez sin clonar.
      //
      // Si se paso del tope, NO se corta en seco: handleChat recibe
      // `economico=true` y sigue con la IA SUPLENTE gratis (Workers AI) en vez
      // de OpenAI/Gemini -- ver handleChat/workersAiChat. El "vuelve manana"
      // solo aparece si hasta ESE modo gratis falla.
      const bodyPeek = await request.clone().json().catch(() => ({}));
      const uso = await controlarUso(request, env, false, bodyPeek.userId);
      return await handleChat(request, env, origin, uso.bloquear);
    } catch (e) {
      return json({ error: "Error interno del Worker.", detail: String(e && e.message ? e.message : e).slice(0, 300) }, 500, origin);
    }
  },
};
