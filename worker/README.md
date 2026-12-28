# Bymax IA - Guia de despliegue (gratis, en tu propia cuenta)

Bymax puede responder dudas libres del alumno usando **Gemini** (gratis) escondido
detras de un **Cloudflare Worker** (gratis). El navegador nunca ve tu API key.

```
Navegador (Learning UP)  ->  Cloudflare Worker (esconde la key)  ->  Gemini  ->  respuesta
```

---

## Paso 1 — Sacar tu API key de Gemini (gratis, ~2 min)

1. Entra a **https://aistudio.google.com** con tu cuenta Google **personal**.
2. Clic en **"Get API key"** (arriba a la izquierda) -> **"Create API key"**.
3. Copia la key (empieza con `AIza...`). **Guardala, NO la pegues en el repo ni en el chat.**

> Free-tier: ~15 peticiones/min, ~1,500/dia. De sobra para Learning UP.

---

## Paso 2 — Crear el Cloudflare Worker (gratis, ~3 min)

1. Entra a **https://dash.cloudflare.com** y crea cuenta (gratis) si no tienes.
2. Menu izquierdo: **Workers & Pages** -> **Create** -> **Create Worker**.
3. Ponle nombre (ej. `bymax-ia`) -> **Deploy** (crea uno de ejemplo).
4. Clic en **"Edit code"**.
5. **Borra todo** y **pega el contenido de `bymax-worker.js`** (el archivo de esta carpeta).
6. Clic **Deploy** (arriba a la derecha).

---

## Paso 3 — Meter tu key como "secret" (segura)

1. En tu Worker: **Settings** -> **Variables and Secrets**.
2. **Add** -> tipo **Secret**:
   - Name: `GEMINI_API_KEY`
   - Value: tu key `AIza...`
3. (Opcional pero recomendado) **Add** -> tipo **Text**:
   - Name: `ALLOWED_ORIGIN`
   - Value: `https://TU-USUARIO.github.io`  (candado: solo tu app puede usar el Worker)
4. **Deploy / Save** para aplicar.

---

## Paso 3.5 — Activar la VOZ de Bymax (Workers AI, gratis)

Esto le da a Bymax voz de espanol nativo en cualquier dispositivo (endpoint /tts).

1. En tu Worker: **Settings** -> **Bindings** (o "Variables and Bindings").
2. **Add** -> tipo **"Workers AI"**.
   - Variable name: `AI`  (exactamente asi, en mayusculas)
3. **Deploy / Save**.

No requiere key ni tarjeta: Workers AI trae free-tier incluido.

---

## Paso 3.6 — Activar el CACHE de audio (KV, opcional pero recomendado)

Los textos de la app son fijos (reglas, ejemplos, lecciones). Con este cache,
cada audio se genera **una sola vez** y luego se sirve al instante desde KV.
Resultado: costo ~**$0** y carga inmediata. Si NO haces este paso, el Worker
funciona igual (solo se salta el cache).

1. En Cloudflare: **Workers & Pages** -> **KV** -> **Create a namespace**.
   - Nombre sugerido: `bymax-audio` (el nombre interno da igual).
2. Vuelve a tu Worker: **Settings** -> **Bindings** -> **Add** -> tipo **"KV namespace"**.
   - Variable name: `AUDIO_KV`  (exactamente asi, en mayusculas)
   - KV namespace: elige `bymax-audio`
3. **Deploy / Save**.

Detalles tecnicos (ya implementados en `bymax-worker.js`):
- Clave = `tts:v1:<lang>:<sha256(lang|voice|text)>`. El prefijo `v1` permite
  invalidar TODO el cache de golpe (subir a `v2`) si cambias la voz global.
- Los audios cacheados devuelven `"cached": true` en el JSON (util para diagnostico).
- El fallback robotico (Google Translate) NO se cachea, para que reintente
  Chirp3-HD la proxima vez.
- TTL de 30 dias por entrada (se regenera solo si caduca).

---

## Paso 3.7 — Limite de uso diario (anti-abuso, GRATIS)

**Por que importa (dinero real).** OpenAI es PREPAGO: cada clase y cada audio
nuevo gastan saldo. Un alumno normal cuesta ~$0.18/mes, pero uno que deje un
script pidiendo 3 h/dia cuesta ~$11/mes, o sea MAS de lo que paga una
suscripcion de $5. Sin tope, un solo abusador se come el saldo y la app se
queda muda **para todos**.

**No hay que configurar nada**: si ya hiciste el Paso 3.6, el limite usa el
MISMO binding `AUDIO_KV` y se activa solo. Sin `AUDIO_KV` no se limita nada
(el Worker funciona igual, pero quedas expuesto).

### Como funciona

- **60 peticiones de IA por IP y dia.** Un alumno intenso usa ~30, asi que solo
  toca a quien esta claramente abusando. Para cambiarlo: **Settings** ->
  **Variables** -> `LIMITE_DIARIO` = el numero que quieras.
- **El audio en cache NO cuenta.** Si la frase ya estaba en KV no cuesta nada,
  asi que repasar (que es justo lo que queremos) nunca gasta cupo.
- **Se escribe en KV 1 de cada 5 peticiones** (las otras 4 viven en memoria del
  isolate). Eso baja las escrituras un 80%: el plan gratis de Cloudflare
  (1.000 escrituras/dia) aguanta ~166 alumnos en vez de ~33.
- **Si KV falla o no existe, NO se bloquea a nadie.** El limite es una red de
  seguridad, no un portero: que se caiga el contador no puede dejar sin clase
  a alguien que pago.
- Al pasarse, el Worker responde **429** con
  `{ error: "Has usado mucho la IA hoy...", limite: true }`. La app lo muestra
  como aviso amable, no como error rojo.

### Limitacion conocida (techo blando)

Las peticiones "en vuelo" (las que aun no se han escrito a KV) viven en la
memoria del isolate, y Cloudflare los recicla cuando quiere. Si uno muere, esa
IP recupera hasta 4 peticiones. Simulado: con reciclados normales el tope
aguanta exacto; solo se escaparia si Cloudflare reciclara cada 2-3 peticiones.
Es deliberado: frena el abuso **sostenido** (que es lo que cuesta dinero) sin
arriesgarse a bloquear a un alumno legitimo. Si algun dia hiciera falta un tope
duro de verdad, la pieza correcta son los **Durable Objects**.

---

## Paso 3.8 — Activar "Busca empleo" (JSearch, opcional)

Le da a la pestana Trabajo un buscador real de vacantes (Google for Jobs via
JSearch) + el match contra tu CV. Mientras no hagas este paso, la pantalla
"Busca empleo" muestra un aviso amable y el resto de la app sigue igual.

### 1) Sacar tu API key de JSearch (gratis, ~3 min)

1. Entra a **https://rapidapi.com** y crea una cuenta (gratis).
2. Busca **"JSearch"** en el marketplace (lo publica `letscrape`).
3. En la pagina de JSearch, clic **Subscribe** y elige el plan **Basic (Free)**
   (unas 200 peticiones/mes, de sobra para empezar).
4. En la pestana **"Endpoints"** de JSearch, en el panel derecho ("Code
   Snippets") veras tu header `X-RapidAPI-Key: xxxxxxxx...`. Copia ese valor.
   **Guardalo, NO lo pegues en el repo ni en el chat.**

### 2) Meter la key como "secret" en tu Worker (igual que el Paso 3)

1. En tu Worker: **Settings** -> **Variables and Secrets**.
2. **Add** -> tipo **Secret**:
   - Name: `RAPIDAPI_KEY`
   - Value: la key que copiaste de RapidAPI.
3. **Deploy / Save**.
4. Pide a Horus que pegue la version actualizada de `bymax-worker.js` (ya trae
   el endpoint `/jobs`) en **Edit code** -> **Deploy**, si todavia no lo hiciste.

Listo: la pestana "Busca empleo" ya puede buscar vacantes reales y calcular el
match contra tu CV (esto ultimo usa el mismo cupo de IA del Paso 3.7, no gasta
aparte).

### Limitacion conocida

El plan Basic de JSearch tiene un tope mensual de peticiones (no diario). Si se
agota, `/jobs` responde un error claro ("saturado hoy, intenta manana") en vez
de romper la app. No hay cache de resultados todavia (cada busqueda nueva gasta
cuota) -- si el uso real lo justifica, se puede agregar despues con el mismo
patron de `AUDIO_KV` (ver Paso 3.6).

---

## Paso 4 — Copiar la URL del Worker

En la pagina del Worker veras una URL tipo:

```
https://bymax-ia.TU-SUBDOMINIO.workers.dev
```

**Copiala y pegala en `src/config.js`** (variable `BYMAX_WORKER_URL`).
Eso ultimo lo hace Horus por ti: solo pasale la URL.

---

## Probar rapido (opcional, desde tu terminal)

```bash
curl -X POST https://bymax-ia.TU-SUBDOMINIO.workers.dev ^
  -H "Content-Type: application/json" ^
  -d "{\"question\":\"por que se usa would en el segundo condicional?\"}"
```

Debe responder un JSON con `{ "answer": "..." }`.

---

## Costos

| Pieza | Costo |
|-------|-------|
| Gemini API (free-tier) | $0 |
| Cloudflare Worker (free-tier: 100k req/dia) | $0 |
| **Total** | **$0** |

## Privacidad
En el free-tier de Gemini, Google puede usar los textos para mejorar sus modelos.
Bymax solo manda la pregunta de ingles del alumno (nada sensible). No envies datos
personales por el chat.
