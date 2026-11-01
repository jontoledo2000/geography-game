# S3 — Locate Countries — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Primer modo jugable (Locate Countries): 10 preguntas, 3 intentos, puntuación 100/60/30, resultados con revisión de fallos sobre el mapa, en español con estructura para inglés.

**Architecture:** Motor en TS puro (`src/core/random.ts`, `seed.ts`, `game/session.ts`, `game/locate.ts`); el modo evalúa y la sesión genérica gestiona intentos, puntos y transiciones. `MapView` gana props genéricas (resaltados, política de marcadores, encuadre, nombres) sin reglas de juego. Pantallas en `src/features/{home,locate}` con un reducer puro por pantalla de partida; navegación en `App` sin router.

**Tech Stack:** React 19, Vite 8, TypeScript 6.0, Vitest 5, Node 24 (Intl/CLDR 48 para nombres). Sin dependencias nuevas.

**Spec:** `docs/superpowers/specs/2026-11-01-s3-locate-countries-design.md` (leer entero antes de empezar).

## Estado

**Implementado** (2026-11-01) en `feat/locate-countries`: 11 tareas, una por commit, más un commit de correcciones de la revisión independiente. `npm run check` (319 tests), `npm run build`, `browser:check` 36/36 y `browser:locate` 23/23 en verde; ~60 fps en explorador y partida (escritorio y móvil emulado, CPU ×1 y ×4). Pendiente: verificación manual en iPhone.

Decisiones tomadas durante la ejecución:

- `summarize(s, rules)`: `maxScore` depende de las reglas.
- Los toques de los tests caen a 3 px del `labelPoint`: un toque exacto acierta polígonos de microestados de menos de un píxel.
- `frameBounds` aplica `minK` solo a países que necesitan marcador.
- La cámara no se reinicia entre preguntas.
- En móvil, la barra superior mantiene una fila y deja que el nombre ocupe dos líneas (unos 80 px en lugar de ≈ 64).
- Textos de feedback sin concordancia con el nombre del país.
- Con los marcadores ocultos, un país pequeño no compite por tolerancia de costa con uno grande.

Pendientes menores de la revisión: ver el resumen de cierre de S3 (resaltado rojo sin desvanecer, foco en la confirmación, Escape en el menú, enlace con ruta base, semilla visible en resultados).

## Global Constraints

- `src/core` sin React, DOM ni dependencias externas (ESLint lo impone). Funciones puras, tipos explícitos, sin `any`, sin enums, imports relativos con `.ts`/`.tsx`.
- `MapView` y `hitTest` no contienen reglas de Locate: solo opciones genéricas.
- Sin Testing Library, jsdom, router, librería de estado ni de i18n. Sin backend, cuentas, rankings ni persistencia.
- Reglas: `questionsPerGame: 10`, `maxAttempts: 3`, `pointsByAttempt: [100, 60, 30]`, `autoAdvanceMs: 1200`, `version: 1`.
- Política de marcadores en Locate: `LOCATE_MARKER_SPAN_KM = 1500` (convertido a unidades con `dataset.projection.kmPerUnit`).
- Semilla: base 36, 1–7 caracteres `[0-9a-z]` (sin distinguir mayúsculas), valor ≤ 4294967295; inválida → aleatoria + aviso. URL: `?mode=locate&set=<gameSetId>&seed=<seed>`.
- Interfaz en español; ningún texto visible usa `CountryShape.name` ni `GameSet.name`. Textos sin artículos dependientes del país.
- Objetivos táctiles ≥ 44 px; respetar `safe-area-inset-*` y `prefers-reduced-motion`.
- `npm run check` en verde al final de cada tarea; `npm run build` y `npm run browser:check` en las tareas de interfaz.
- Commits locales por tarea (Conventional Commits, trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`) **solo si el usuario los autoriza**; sin push.

## Review Focus

1. **Avance automático y abandono/reinicio simultáneos**: pulsar "Continuar" justo cuando vence el temporizador, o reiniciar durante la espera, no avanza dos preguntas ni afecta a la partida nueva → tests de `nextQuestion` idempotente (Task 2) y del reducer con `gameKey` (Task 9).
2. **Toque sobre un descartado o sobre un no jugable en el tercer intento**: no revela ni consume → tests en Task 2 (`repeated`) y Task 3 (`not-in-game`).
3. **Microestado preguntado en la vista general**: no hay marcador ni zona ambigua; tocar Roma da Italia por geometría; ampliando aparece el marcador y se puede acertar → tests en Task 4 y Task 7.
4. **Semilla manipulada** (`?seed=ZZZZZZZZ`, `?seed=-1`, `?seed=`, `set` inexistente): partida aleatoria con aviso, sin excepción → tests en Task 1 y Task 8.
5. **Rotar o redimensionar durante el revelado o la revisión de resultados**: el encuadre pedido no deja una cámara inválida → `focusRequest` usa `clampCamera` y re-ancla (Task 6) + paso manual en iPhone.

---

### Task 1: RNG con semilla y formato de semillas

**Files:**

- Create: `src/core/random.ts`, `src/core/random.test.ts`, `src/core/seed.ts`, `src/core/seed.test.ts`

**Interfaces:**

- Produces:
  - `interface Rng { next(): number }`, `createRng(seed: number): Rng` (mulberry32 sobre `seed >>> 0`)
  - `sampleWithoutReplacement<T>(items: readonly T[], count: number, rng: Rng): T[]`
  - `parseSeed(raw: string | null): number | null`, `formatSeed(seed: number): string`, `randomSeed(source: () => number): number` (convierte un uint32 dado; la fuente la aporta la UI)

- [ ] **Step 1: Tests que fallan**
  - `createRng(42)` produce la misma secuencia de 5 valores en dos instancias; `createRng(42)` ≠ `createRng(43)`; todos en `[0, 1)`.
  - `sampleWithoutReplacement` de 46 ids con `count 10`: longitud 10, sin repetidos, todos del origen; misma semilla → mismo resultado; `count === items.length` devuelve una permutación; `count > length` y `count < 0` lanzan error; no muta la entrada.
  - Distribución laxa: 10 000 muestras de 1 entre 4 → cada uno entre 2 200 y 2 800.
  - `parseSeed('1x9k2q')` = valor base 36; `parseSeed('1X9K2Q')` igual; `parseSeed('0')` = 0; `parseSeed('1z141z3')` = 4294967295; `null` para `null`, `''`, `'-1'`, `'abc!'`, `'12345678'` (8 caracteres), `'1z141z4'` (> uint32).
  - `parseSeed(formatSeed(s)) === s` para `0`, `1`, `123456789`, `4294967295`.
- [ ] **Step 2:** `npx vitest run src/core/random src/core/seed` → FALLA (módulos inexistentes / stub).
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Tests → PASAN; `npm run check` → PASA.
- [ ] **Step 5:** Commit `feat(core): add seeded RNG and seed parsing`.

**Aceptación:** reproducibilidad y validación de semillas cubiertas; sin dependencias de DOM.

### Task 2: Sesión genérica

**Files:**

- Create: `src/core/game/session.ts`, `src/core/game/session.test.ts`

**Interfaces:**

- Produces (exactos, ver spec §3.3): `SessionRules`, `QuestionResult`, `SessionPhase`, `SessionState`, `AnswerOutcome = 'correct' | 'wrong' | 'revealed' | 'repeated' | 'ignored'`, `createSession(questions, seed)`, `submitAnswer(s, answerId, correct, rules): { state; outcome }`, `nextQuestion(s, expectedIndex)`, `SessionSummary { score; maxScore; total; correct; firstTry; revealed; accuracy; mistakes: readonly QuestionResult[] }`, `summarize(s)`.

- [ ] **Step 1: Tests que fallan** (reglas de prueba `{ maxAttempts: 3, pointsByAttempt: [100, 60, 30] }`, preguntas `['A','B','C']`):
  - acierto al 1.º → `outcome 'correct'`, fase `answered`, `result.points 100`, `score 100`.
  - fallo `X` y acierto → 60; fallos `X`,`Y` y acierto → 30; `wrongAnswers` en orden.
  - fallos `X`,`Y`,`Z` → `outcome 'revealed'`, `result.outcome 'revealed'`, 0 puntos.
  - fallo `X` dos veces → segunda `outcome 'repeated'`, estado idéntico (`toBe`), quedan 2 intentos.
  - `submitAnswer` en `answered` o `finished` → `'ignored'`, mismo estado.
  - `nextQuestion(s, 0)` desde `answered` en índice 0 → índice 1, `asking`, `wrongAnswers []`; llamarlo otra vez con `0` → mismo estado (`toBe`); `nextQuestion` en `asking` → mismo estado.
  - tras la última → `finished`; `summarize`: 3 preguntas (100, 30, revelada) → `score 130`, `maxScore 300`, `correct 2`, `firstTry 1`, `revealed 1`, `accuracy ≈ 0.667`, `mistakes` = las 2 con errores.
  - `createSession([])` lanza error; preguntas duplicadas lanzan error.
- [ ] **Step 2:** FALLA. **Step 3:** Implementar. **Step 4:** PASA + `npm run check`.
- [ ] **Step 5:** Commit `feat(core): add generic game session state machine`.

**Aceptación:** todas las transiciones y la puntuación cubiertas; la sesión no conoce países, GameSets ni React.

### Task 3: Reglas de Locate

**Files:**

- Create: `src/core/game/locate.ts`, `src/core/game/locate.test.ts`

**Interfaces:**

- Consumes: Task 1 (`createRng`, `sampleWithoutReplacement`), Task 2, `resolveGameSet` (`src/core/game/gameSet.ts`).
- Produces: `LocateRules`, `LOCATE_RULES = { version: 1, questionsPerGame: 10, maxAttempts: 3, pointsByAttempt: [100, 60, 30], autoAdvanceMs: 1200 }`, `createLocateGame(set: GameSet, dataset: Pick<MapDataset, 'countries'>, seed: number, rules?: LocateRules): SessionState`, `LocateAnswer`, `classifyLocateAnswer(state: SessionState, set: GameSet, dataset: Pick<MapDataset, 'countries'>, selectedId: string | null): LocateAnswer`.

- [ ] **Step 1: Tests que fallan** (dataset real `src/data/europe.ts`, GameSets reales):
  - para los 3 GameSets y semillas `1, 2, 999`: 10 preguntas, sin repetidos, todas del set; misma semilla → mismas preguntas; semillas distintas → al menos una diferencia en 2 de 3 pares.
  - GameSet de 5 ids con `questionsPerGame 10` → error explícito.
  - clasificación en `asking`: id de la pregunta → `evaluate correct true`; otro país del set → `evaluate correct false`; `ALA` → `not-in-game reason 'territory'`; `TUR` en `europe-extended` → `not-in-game reason 'outside-set'`; `null` → `ignore`; id inexistente → `ignore`; en fase `answered` → `ignore`.
- [ ] **Step 2–4:** FALLA → implementar → PASA + `npm run check`.
- [ ] **Step 5:** Commit `feat(core): add Locate Countries rules`.

**Aceptación:** reglas como datos; generación reproducible; no jugables nunca llegan a `submitAnswer`.

### Task 4: Soporte genérico de mapa en `core` (marcadores y encuadre)

**Files:**

- Modify: `src/core/geo/hitTest.ts`, `src/core/geo/hitTest.test.ts`, `src/core/camera/camera.ts`, `src/core/camera/camera.test.ts`

**Interfaces:**

- Produces:
  - `HitOptions.showMarkers: boolean` (`DEFAULT_HIT_OPTIONS.showMarkers = true`). Con `false`, `hitTest` no considera marcadores (ni disco ni radio táctil).
  - `type MarkerPolicy = 'always' | { readonly maxVisibleSpan: number }` y `markersVisible(policy: MarkerPolicy, k: number, viewport: Viewport): boolean` (en `hitTest.ts`): `min(width, height) / k <= maxVisibleSpan`.
  - `minKForMarkers(policy: MarkerPolicy, viewport: Viewport): number` (0 para `'always'`).
  - `frameBounds(bounds: BBox, viewport: Viewport, limits: CameraLimits, opts: { paddingPx: number; minK?: number }): Camera` en `camera.ts`: `fitBounds` + `k = clamp(max(k, minK))` centrado en `bounds` + `clampCamera`.

- [ ] **Step 1: Tests que fallan:**
  - `hitTest` con `showMarkers: false` y el dataset real, cámara inicial de móvil: tocar el `labelPoint` del Vaticano → `{ kind: 'country', id: 'ITA', via: 'geometry' }`; tocar 15 px al este del Vaticano → `ITA` (no `ambiguous`); con `showMarkers: true` ese mismo toque sigue siendo `ambiguous` (comportamiento S2 intacto).
  - `markersVisible` con política `{ maxVisibleSpan: 219 }`: viewport 390×844 → `false` con `k = 0.6`, `true` con `k = 1.8`; `'always'` → `true` siempre. `minKForMarkers` → `390 / 219`.
  - `frameBounds` del bbox del Vaticano con `minK` regional → `k ≥ minK`, centro de pantalla ≈ centro del bbox, `k ≤ limits.maxK`; bbox de Rusia → `k` de ajuste (sin `minK` efectivo) y cámara válida (`clampCamera` idempotente).
- [ ] **Step 2–4:** FALLA → implementar → PASA (incluidos todos los tests de S2) + `npm run check`.
- [ ] **Step 5:** Commit `feat(core): add marker visibility policy and bounds framing`.

**Aceptación:** sin cambios de comportamiento con las opciones por defecto (los 251 tests previos pasan).

### Task 5: Nombres geográficos e i18n

**Files:**

- Create: `data-pipeline/names.ts`, `data-pipeline/names.overrides.ts`, `src/data/names.es.json`, `src/data/names.en.json`, `src/data/names.test.ts`, `src/i18n/messages.es.ts`, `src/i18n/messages.en.ts`, `src/i18n/I18nProvider.tsx`, `src/i18n/i18n.ts`, `src/i18n/i18n.test.ts`
- Modify: `package.json` (script `data:names`), `data-pipeline/README.md`, `docs/geo/europa-territorios.md` (sección "Nombres")

**Interfaces:**

- Produces:
  - JSON: `{ "locale": "es", "source": "CLDR 48 via Node Intl.DisplayNames", "overrides": ["PSE", "ALA"], "names": { "DEU": "Alemania", ... } }`.
  - `type Locale = 'es' | 'en'`; `Messages` = tipo de `messages.es.ts` (objeto `as const` con valores `string` o funciones `(args) => string`); `messages.en.ts` declarado `satisfies Messages`.
  - `i18n.ts`: `getMessages(locale): Messages`, `countryName(locale, id): string` (lanza si falta), `gameSetName(locale, setId): string`.
  - `I18nProvider({ locale, children })` y `useI18n(): { t: Messages; countryName(id): string; gameSetName(id): string }`.

- [ ] **Step 1:** `data-pipeline/names.ts`: lee el GeoJSON en caché y el dataset; id → `ISO_A2_EH` de su primer `sourceId` con valor ≠ `-99`; nombre con `new Intl.DisplayNames([locale], { type: 'region' })`; aplica `names.overrides.ts` (`PSE` es "Palestina"/en "Palestine"; `ALA` es "Islas Åland"; `BIH` en "Bosnia and Herzegovina"; cada uno con un comentario con su fuente); escribe ambos JSON con claves ordenadas. Ejecutar `npm run data:names`.
- [ ] **Step 2: Tests que fallan → pasan:**
  - `names.test.ts`: las claves de ambos JSON = ids del dataset (73); ningún nombre vacío; `DEU` → "Alemania"/"Germany"; `PSE` → "Palestina"; `ALA` → "Islas Åland"; `XKX` → "Kosovo"; `BIH` en → "Bosnia and Herzegovina".
  - `i18n.test.ts`: `countryName('es', 'NLD')` → "Países Bajos"; id desconocido lanza; `gameSetName('es', 'europe-extended')` existe para los 3 sets; `getMessages('en')` tiene las mismas claves de primer nivel que `es`.
- [ ] **Step 3:** `npm run check` → PASA.
- [ ] **Step 4:** Commit `feat(i18n): add Spanish/English UI messages and CLDR country names`.

**Aceptación:** nombres verificables (CLDR 48 + 3 correcciones documentadas con fuente); ids independientes del idioma; estructura para inglés completa y comprobada por el compilador.

### Task 6: `MapView` genérico y explorador en español

**Files:**

- Modify: `src/map/MapView.tsx`, `src/map/map.css`, `src/features/map-explorer/MapExplorer.tsx`, `src/App.tsx` (envolver en `I18nProvider locale="es"`), `scripts/browser/interact.mjs` (nombres en español)

**Interfaces:**

- Consumes: Task 4, Task 5.
- Produces — nuevas props de `MapView` (sustituyen `selectedId`):
  - `highlights: ReadonlyMap<string, HighlightKind>` con `type HighlightKind = 'selected' | 'correct' | 'wrong' | 'discarded' | 'revealed'` (exportado desde `MapView.tsx`)
  - `showLabel: boolean` (etiqueta del primer id con `'selected'`)
  - `markers: MarkerPolicy`
  - `focusRequest: { id: string; nonce: number } | null` → `animateTo(frameBounds(bbox, viewport, limits, { paddingPx: 48, minK: minKForMarkers(markers, viewport) }))` cuando cambia `nonce`; usa `setCamera` externo (re-ancla el gesto)
  - `nameOf: (id: string) => string` (etiqueta y selector de candidatos)
  - `onSelect` sin cambios

- [ ] **Step 1:** Implementar. Marcadores: `draw()` calcula `markersVisible(markers, k, viewport)`; si es `false`, no hay marcadores y `hitTest` recibe `showMarkers: false`. Estilos CSS por `HighlightKind` en paths y marcadores (tokens nuevos en `global.css`, claro y oscuro: `--map-correct`, `--map-wrong`, `--map-discarded`).
- [ ] **Step 2:** Explorador: `highlights = selectedId ? new Map([[selectedId, 'selected']]) : new Map()`, `showLabel`, `markers: 'always'`, `nameOf` y textos del panel desde `useI18n` (nombres en español, estado, soberanía, nombre del GameSet).
- [ ] **Step 3:** `npm run check`, `npm run build`, `npm run preview` + `npm run browser:check` → 36/36 (actualizar en el script solo los nombres esperados a español).
- [ ] **Step 4:** Commit `refactor(map): generalise MapView highlights, markers and framing`.

**Aceptación:** explorador sin regresiones y en español; `MapView` sin referencias a Locate.

### Task 7: Integración del motor con el mapa real

**Files:**

- Create: `src/core/game/locate.integration.test.ts`

**Interfaces:**

- Consumes: Tasks 1–4 (`createLocateGame`, `classifyLocateAnswer`, `submitAnswer`, `nextQuestion`, `summarize`, `hitTest`, `markersVisible`, `minKForMarkers`, `frameBounds`, `fitBounds`, `limitsFor`).

- [ ] **Step 1: Tests (deben pasar con el código de Tasks 1–4; si alguno falla, corregir el módulo responsable con un test unitario que lo reproduzca):**
  - Para semillas `1..20` y viewports 390×844 y 1280×800, con política `{ maxVisibleSpan: 1500 / kmPerUnit }`: por cada pregunta, encuadrar con `frameBounds(bbox, …, { minK: minKForMarkers })`, tocar `labelPoint` con `hitTest(..., { showMarkers: markersVisible(...) }, coverage)`, clasificar y enviar → `summarize().score === 1000`.
  - Tocar tres vecinos distintos del set → `revealed`, 0 puntos.
  - Pregunta `FIN` (sesión creada a mano), tocar `ALA` → `not-in-game`, intentos intactos.
  - Vista inicial (móvil y escritorio) con la política de Locate → `markersVisible === false`.
  - Cámara inicial, pregunta `VAT`, tocar su `labelPoint` → `ITA` por geometría (respuesta incorrecta, sin ambigüedad).
- [ ] **Step 2:** `npm run check` → PASA.
- [ ] **Step 3:** Commit `test(core): add Locate game integration tests on real map data`.

**Aceptación:** una partida perfecta es alcanzable en móvil y escritorio, incluidos los microestados a escala regional.

### Task 8: Navegación e inicio

**Files:**

- Create: `src/features/home/Home.tsx`, `src/features/home/Home.css`, `src/features/locate/launch.ts`, `src/features/locate/launch.test.ts`
- Modify: `src/App.tsx`

**Interfaces:**

- Consumes: Task 1 (`parseSeed`), Task 5 (`useI18n`), `GAME_SETS`, `DEFAULT_GAME_SET`.
- Produces:
  - `readLaunchParams(search: string): { mode: 'locate' | null; setId: string; seed: number | null; notices: readonly ('invalid-seed' | 'unknown-set')[] }` (usa `URLSearchParams`; sin `window`).
  - `type Screen = { name: 'home' } | { name: 'explorer' } | { name: 'locate-setup'; setId: string; seed: number | null; notices: readonly string[] } | { name: 'locate-game'; setId: string; seed: number; gameKey: number } | { name: 'locate-results'; setId: string; session: SessionState }` en `App.tsx`.
  - `Home({ onExplore, onLocate })`.

- [ ] **Step 1: Tests que fallan → pasan (`launch.test.ts`):** `''` → `mode null`, set por defecto, sin avisos; `?mode=locate&set=europe-m49&seed=1x9k2q` → set y semilla; `?mode=locate&seed=ZZZZZZZZ` → `seed null`, `notices ['invalid-seed']`; `?mode=locate&set=nope` → set por defecto, `['unknown-set']`; `?seed=` vacío → `seed null` sin aviso.
- [ ] **Step 2:** `Home` (dos botones grandes: "Explorar el mapa", "Localizar países") y `App` con `Screen` en `useState`, carga diferida del dataset (como ahora) y lectura de `location.search` una vez al arrancar. Las pantallas de Locate son marcadores de posición hasta Task 9.
- [ ] **Step 3:** `npm run check`, `npm run build`; `browser:check` adaptado para entrar al explorador desde el inicio → todo PASA.
- [ ] **Step 4:** Commit `feat(app): add home screen and in-memory navigation`.

**Aceptación:** Inicio → Explorar → volver funciona; parámetros de URL validados sin excepciones.

### Task 9: Configuración y partida de Locate

**Files:**

- Create: `src/features/locate/locateGame.ts`, `src/features/locate/locateGame.test.ts`, `src/features/locate/LocateSetup.tsx`, `src/features/locate/LocateGame.tsx`, `src/features/locate/Locate.css`
- Modify: `src/App.tsx`

**Interfaces:**

- Consumes: Tasks 2, 3, 5, 6, 8.
- Produces (puro, en `locateGame.ts`):
  - `type Feedback = { kind: 'wrong'; id: string; attemptsLeft: number } | { kind: 'correct'; points: number } | { kind: 'revealed'; id: string } | { kind: 'not-in-game'; id: string } | { kind: 'repeated'; id: string }`
  - `interface LocateGameState { readonly gameKey: number; readonly session: SessionState; readonly feedback: Feedback | null; readonly focus: { id: string; nonce: number } | null }`
  - `type LocateAction = { type: 'select'; id: string | null } | { type: 'next'; expectedIndex: number }`
  - `initLocateGame(set, dataset, seed, gameKey): LocateGameState`, `locateGameReducer(set, dataset, rules) => (state, action) => LocateGameState`
  - `highlightsFor(state): ReadonlyMap<string, HighlightKind>`: descartados → `'discarded'`, último fallo de la pregunta actual → `'wrong'`, acierto → `'correct'`, revelado → `'revealed'`.

- [ ] **Step 1: Tests que fallan → pasan (`locateGame.test.ts`):**
  - `select` de la respuesta → `feedback correct 100`, highlight `correct`.
  - `select` incorrecto → `feedback wrong attemptsLeft 2`, highlight `wrong`; un segundo fallo deja el primero `discarded` y el nuevo `wrong`.
  - `select` del descartado → `feedback repeated`, sesión idéntica.
  - `select` de `ALA` → `feedback not-in-game`, sesión idéntica; `select null` → estado idéntico (`toBe`).
  - tercer fallo → `feedback revealed`, `focus.id` = respuesta con `nonce` nuevo.
  - `next` con índice antiguo → estado idéntico (`toBe`); `next` válido → `feedback null`, sin highlights.
  - partida completa por el reducer → `session.phase.kind === 'finished'`.
- [ ] **Step 2: `LocateSetup`:** selector de GameSet (nombres por `gameSetName`, por defecto `europe-extended`), avisos de lanzamiento, texto fijo sobre países pequeños, botón "Empezar". La semilla se toma de la URL o de `randomSeed(() => crypto.getRandomValues(new Uint32Array(1))[0]!)`.
- [ ] **Step 3: `LocateGame`:** `useReducer` + `MapView` (`highlights = highlightsFor`, `showLabel false`, `markers { maxVisibleSpan: LOCATE_MARKER_SPAN_KM / kmPerUnit }`, `focusRequest = state.focus`, `nameOf = countryName`, `activeIds` del set). Barra superior (móvil) y panel lateral (≥ 900 px) con pregunta, `n/10`, intentos, puntuación y menú Reiniciar/Abandonar con confirmación en línea si hay respuestas; franja de feedback `aria-live="polite"` que solo captura su botón. Avance automático: un `useEffect([gameKey, index, phase.kind, outcome])` con `setTimeout(LOCATE_RULES.autoAdvanceMs)` + limpieza, que despacha `next(index)`; "Continuar" y Enter despachan lo mismo. Al `finished`, `App` pasa a resultados.
- [ ] **Step 4:** `npm run check`, `npm run build`, comprobación manual rápida en `npm run dev`.
- [ ] **Step 5:** Commit `feat(locate): add Locate Countries setup and game screens`.

**Aceptación:** partida completa jugable con ratón y táctil; sin transiciones duplicadas; en móvil el mapa recibe los toques fuera de la barra y del botón de la franja.

### Task 10: Resultados con revisión en el mapa

**Files:**

- Create: `src/features/locate/LocateResults.tsx`, `src/features/locate/results.ts`, `src/features/locate/results.test.ts`
- Modify: `src/App.tsx`, `src/features/locate/Locate.css`

**Interfaces:**

- Consumes: Task 2 (`summarize`), Task 1 (`formatSeed`), Tasks 5, 6.
- Produces: `reviewHighlights(result: QuestionResult): ReadonlyMap<string, HighlightKind>` (pregunta → `'revealed'`, tocados → `'discarded'`), `shareUrl(origin: string, setId: string, seed: number): string`.

- [ ] **Step 1: Tests que fallan → pasan:** `reviewHighlights` con 2 errores → 3 entradas con los tipos indicados; `shareUrl('https://x.dev', 'europe-extended', 123)` → `'https://x.dev/?mode=locate&set=europe-extended&seed=3f'`, y `readLaunchParams` de su query devuelve set y semilla.
- [ ] **Step 2:** `LocateResults`: puntuación x/1000, precisión (%), aciertos a la primera, lista de fallados ("Eslovenia: tocaste Croacia y Austria"); tocar uno → `highlights = reviewHighlights` + `focusRequest`; acciones Jugar otra vez (nueva semilla), Repetir (misma semilla), copiar enlace (`navigator.clipboard`, con el enlace visible como alternativa), Inicio.
- [ ] **Step 3:** `npm run check`, `npm run build`.
- [ ] **Step 4:** Commit `feat(locate): add results screen with mistake review`.

**Aceptación:** el resumen coincide con `summarize`; cada fallo se puede revisar en el mapa; repetir con la misma semilla produce las mismas preguntas.

### Task 11: Comprobaciones en navegador, documentación y revisión

**Files:**

- Create: `scripts/browser/locate.mjs`
- Modify: `package.json` (`browser:locate`), `scripts/browser/README.md`, `docs/superpowers/plans/2026-11-01-s3-locate-countries.md` (estado), `CLAUDE.md` si cambian comandos

- [ ] **Step 1: `locate.mjs`** (escritorio y móvil emulado, `?mode=locate&set=europe-extended&seed=1x9k2q`), con PASS/FAIL y código de salida:
  - sin marcadores en la vista inicial;
  - acierto → "+100" y avance automático una sola vez (el índice sube exactamente 1 tras 1,5 s);
  - fallo → intentos 2; tocar el mismo país → intentos siguen en 2;
  - territorio → aviso, intentos intactos;
  - tres fallos → revelado + "Continuar" obligatorio;
  - abandonar con confirmación → inicio; reiniciar → `1/10` y puntuación 0;
  - resultados → revisar un fallo (resaltado) → jugar otra vez;
  - semilla inválida → aviso;
  - en móvil, un toque en el mapa justo encima de la franja de feedback llega al mapa;
  - sin errores de consola.
- [ ] **Step 2:** `npm run check`, `npm run build`, `browser:check` (36/36), `browser:locate` (todo PASA), `browser:perf` sin regresión (≥ 55 fps en escritorio) durante una partida.
- [ ] **Step 3:** Revisión técnica independiente (subagente) del diff de la rama; corregir los hallazgos confirmados con tests.
- [ ] **Step 4:** Actualizar el estado del plan y preparar la lista de verificación manual en iPhone.
- [ ] **Step 5:** Commit `test(locate): add browser checks for the Locate flow`.

**Aceptación:** criterios de cierre de S3 cumplidos (abajo), salvo la verificación manual en iPhone, que queda anotada como pendiente.

---

## Criterios de cierre de S3

- `npm run check`, `npm run build`, `browser:check` y `browser:locate` en verde.
- Partida perfecta (1000) alcanzable en móvil y escritorio (test de integración).
- Sin marcadores ni zonas ambiguas en la vista general durante una partida; microestados elegibles ampliando.
- Interfaz y nombres en español; `messages.en` completo.
- Revisión independiente hecha y hallazgos confirmados corregidos.
- Verificación manual en iPhone: partida completa, microestados, abandonar a mitad, rotar durante un revelado.
