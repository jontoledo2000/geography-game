# S5 — Flags & Capitals — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dos modos de opción múltiple, «Banderas» y «Capitales», bidireccionales y con mezcla por defecto, sobre un generador común en TypeScript puro y la sesión de S3 sin modificar, con datos de banderas y capitales generados, versionados y validados.

**Architecture:** El pipeline genera `src/data/capitals.json` (Natural Earth 5.1.2 + overrides documentados) y `public/flags/*.svg` + `src/data/flags.json` (region-flags, commit fijado). En `core`, `choice.ts` crea partidas de opción múltiple con la estrategia Balanced a partir de un `DistractorSource` que aporta cada categoría (`flags.ts`, `capitals.ts`). Una pantalla `ChoiceGame` y un `ChoiceResults` sirven a ambos modos sobre los componentes compartidos de S4.

**Tech Stack:** React 19, Vite 8, TypeScript 6.0, Vitest 5, Node 24. Sin dependencias nuevas.

**Spec:** `docs/superpowers/specs/2026-11-02-s5-flags-capitals-design.md` (leer entero; §N = sección de la spec).

## Estado

**Implementado** (2026-11-02) en `feat/flags-capitals`: 10 tareas (un commit por tarea, más dos arreglos: binarios de banderas en Git y una comprobación de Place no atómica) y cuatro correcciones de la revisión independiente (nombres de archivo de banderas neutros, Almaty y Banja Luka, bandera anterior visible al cambiar de pregunta, revelado sin depender del color). `npm run check` (708 tests), `npm run build`, `browser:check` 36/36, `browser:locate` 24/24, `browser:place` 31/31, `browser:seams` 9/9 y `browser:choice` 99/99. Pendiente: pruebas manuales en Safari/iPhone (lista más abajo).

## Global Constraints

- **No modificar** `src/core/game/session.ts`, `locate.ts`, `place.ts`, `placement.ts`, `gameSet.ts`, `src/core/geo/*`, `src/core/camera/*`, `src/map/*`. Si una tarea parece necesitarlo, parar y registrar una decisión.
- `src/core` sin React, DOM ni dependencias. Funciones puras, tipos explícitos, sin `any`, sin enums, imports relativos con extensión.
- Sin dependencias nuevas (ni de desarrollo). El pipeline usa Node 24 (`fetch`, `crypto`, `fs`).
- Reglas por modo, objetos separados: `version: 1`, `questionsPerGame: 10`, `optionsPerQuestion: 4`, `maxAttempts: 2`, `pointsByAttempt: [100, 40]`, `autoAdvanceMs: 1200`.
- Estrategia Balanced: un distractor por cubo `similar → nearby → random`, con caída al siguiente cubo; `nearby` = 8 países elegibles más próximos por `labelPoint`.
- Fuentes fijadas: Natural Earth `ne_10m_populated_places` v5.1.2 (SHA-256 `9b8e3de09048ef00dfc70357dbb9fa324493f214b5e0ae4daf1aa79a8d10116b`); region-flags commit `c7f54514b5094f124e53c5e58c776c857f757a04` (Q1).
- Señuelos: mayor `POP_MIN` no capital (`Admin-0 capital`/`capital alt` excluidas) con `POP_MIN ≥ 50 000`.
- Overrides con motivo y referencia; ningún dato geográfico inventado. KAZ → Astaná/Astana; `KOS → XKX`; NLD = Ámsterdam (La Haya nunca opción en NLD); notas de §3.1–§3.2.
- Ids de opción: país `ESP`, capital `cap:ESP`, señuelo `city:<wikidata>`. La sesión recibe `questions = countryIds` y `answerId = optionId`.
- Interfaz en español con estructura en inglés completa (tipo `Messages`); textos sin concordancia con el nombre. Nombres de modos: «Banderas», «Capitales».
- Banderas como `<img>` con su proporción (`aspect-ratio`, `object-fit: contain`), nunca deformadas; `alt="Bandera"` en el enunciado y `aria-label="Opción N"` en opciones-bandera.
- Objetivos táctiles ≥ 44 px; `safe-area-inset-*`; `prefers-reduced-motion`. Los diálogos tienen prioridad sobre Enter y las teclas 1–4.
- URL: `?mode=flags|capitals&set=<id>&seed=<seed>&q=mix|to-country|from-country`.
- Al final de **cada** tarea: `npm run check`. En tareas de interfaz además `npm run build`, `browser:check` (36), `browser:locate` (24), `browser:place` (31) con `npm run preview` sobre el build nuevo.
- Commit local por tarea (Conventional Commits, trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`). Sin push, merge ni despliegue.

## Review Focus

1. **Pregunta con dos respuestas defendibles o ninguna:** La Haya en una pregunta de NLD, un señuelo que sea capital de otro país, una capital duplicada entre países → tests de datos (Task 1) y del motor (Tasks 4–5).
2. **Opciones que se ven iguales:** dos opciones con el mismo texto (país = capital, p. ej. «Luxemburgo» como capital y otra opción) o dos banderas idénticas → `sameLook` por texto en el idioma activo y por hash (Tasks 4–5) + prueba de navegador (Task 10).
3. **Reproducibilidad:** misma semilla, conjunto, dirección, reglas y datos → misma partida, incluida la variante de cada pregunta en «Mezcla» y el orden de opciones → semillas de referencia fijadas por modo y dirección (Task 5).
4. **Pistas en la propia pregunta:** `alt`, `aria-label`, `title` o nota que nombren la respuesta antes de responder → tests del reductor (Task 7) y comprobación en navegador (Task 10).
5. **Teclas 1–4 / Enter con el diálogo de reiniciar/abandonar abierto o con el foco en un botón** → test del reductor y navegador (Tasks 7 y 10).

---

### Task 1: Capitales desde Natural Earth

**Files:**

- Modify: `data-pipeline/sources.ts`, `data-pipeline/README.md`, `package.json` (`data:capitals`)
- Create: `data-pipeline/capitals.ts`, `data-pipeline/capitals.overrides.ts`, `src/data/capitals.json`, `src/data/capitals.test.ts`, `docs/geo/capitales.md`
- Modify: `docs/geo/europa-territorios.md` (enlace)

**Interfaces:**

- Produces: `naturalEarthPopulatedPlaces10m: PinnedSource` (versión, URL, SHA-256 de Global Constraints); `capitals.json`:
  ```ts
  { source: { name, version, sha256, overridesNote },
    capitals: Record<string /* id alfa-3 nuestro */, {
      es: string; en: string; wikidata: string;
      note?: { es: string; en: string };
      decoy?: { es: string; en: string; wikidata: string };
    }> }
  ```
  para **todos** los países de los tres GameSets (51).
- `capitals.overrides.ts`: `CAPITAL_OVERRIDES` (KAZ: de «Nur-Sultan» a Astaná/Astana, motivo y referencia Wikidata Q1520; esperado en la fuente para detectar huérfanos), `ADM0_ALIASES` (`KOS → XKX`), `CAPITAL_NOTES` (NLD, CHE, LUX, MCO, SMR, VAT con textos de §3.1–§3.2 en `es` y `en`).

- [ ] **Step 1: Tests que fallan** (`src/data/capitals.test.ts`, sobre el JSON generado y los GameSets):
  - Los 51 ids de los GameSets tienen capital; ningún id extra.
  - Valores fijados: KAZ `{ es: 'Astaná', en: 'Astana', wikidata: 'Q1520' }`; XKX Pristina; NLD Ámsterdam con nota que menciona La Haya; CHE Berna con nota; ESP Madrid; UKR Kiev/Kyiv; GEO Tiflis/Tbilisi; AND «Andorra la Vieja».
  - Notas presentes exactamente en NLD, CHE, LUX, MCO, SMR, VAT, con `es` y `en`.
  - Nombres `es` y `en` no vacíos; ninguna capital repetida en el mismo idioma.
  - Señuelos: TUR Estambul, CHE Zúrich, DEU Hamburgo, ITA Milán, ESP Barcelona, POL Łódź, RUS San Petersburgo, MDA Bălți, KAZ Alma Ata; **sin** señuelo AND, VAT, MLT, MNE, SMR, LIE, LUX, MCO, ISL; ningún señuelo coincide (es/en) con una capital ni con un nombre de país (`names.es/en.json`); NLD no tiene La Haya como señuelo.
  - `source.sha256` = el de Global Constraints.
- [ ] **Step 2:** `npx vitest run src/data/capitals.test.ts` → FALLA (JSON inexistente).
- [ ] **Step 3:** Implementar `capitals.ts` (lee la caché verificada con `fetchSource`, aplica alias y overrides, falla si un override no encuentra su valor esperado en la fuente, escribe el JSON ordenado por id); `npm run data:fetch` para la nueva fuente y `npm run data:capitals`. Escribir `docs/geo/capitales.md` (fuente, regla, tabla de excepciones de §3.1–§3.3 con motivos, señuelos generados y cómo regenerar).
- [ ] **Step 4:** PASA + `npm run check`. Revisar a mano el diff del JSON (nombres en español) y anotar cualquier corrección como override con motivo.
- [ ] **Step 5:** Commit `feat(data): add capitals from Natural Earth with documented overrides`.

**Aceptación:** capitales y señuelos de los 51 países, reproducibles desde la fuente fijada; toda diferencia con Natural Earth documentada.

### Task 2: Banderas locales y validadas

**Files:**

- Modify: `data-pipeline/sources.ts`, `data-pipeline/README.md`, `package.json` (`data:flags`)
- Create: `data-pipeline/flags.ts`, `public/flags/<id>.svg` (51), `public/flags/COPYING`, `src/data/flags.json`, `src/data/flags.test.ts`, `docs/geo/banderas.md`

**Interfaces:**

- Produces: `regionFlags` (commit, URL base, licencia); `flags.json`: `{ source: { name, commit, license }, flags: Record<id, { file: string; sha256: string; ratio: number }> }`; `flagSrc(id): string` en `src/features/choice/display.ts` (Task 6) usará `file`.
- Alfa-2 de cada id: el mismo mapeo que `data-pipeline/names.ts` (`ISO_A2_EH`, `XKX → XK`); reutilizarlo, no duplicarlo.

- [ ] **Step 1: Tests que fallan** (`src/data/flags.test.ts`, leyendo `public/flags/*.svg` con `?raw` vía `import.meta.glob`):
  - Exactamente los 51 ids de los GameSets, ningún archivo más en `public/flags/` salvo `COPYING`.
  - Cada SVG: raíz `<svg`; sin `<script`, `<foreignObject`, `<image`, atributos `on[a-z]+=`, ni `href`/`xlink:href` que no empiecen por `#`; SHA-256 igual a `flags.json`.
  - `ratio` = ancho/alto de `viewBox` (o `width`/`height`); valores fijados: CHE 1, DEU 5/3, GBR 2, BEL 15/13, DNK 37/28 (±0,01).
  - Todos los hashes distintos (ninguna bandera idéntica a otra).
  - `public/flags/COPYING` existe y menciona el origen (region-flags, Wikimedia, dominio público).
- [ ] **Step 2:** FALLA.
- [ ] **Step 3:** Implementar `flags.ts`: descarga cada SVG desde `raw.githubusercontent.com/fonttools/region-flags/<commit>/svg/<A2>.svg` y el `COPYING` del mismo commit (URLs inmutables por commit), los guarda **sin modificar**, calcula hash y proporción, valida (mismas reglas que el test; un SVG inválido aborta) y escribe `flags.json`. Regenerar con hashes distintos a los versionados exige revisar el diff. Documentar en `docs/geo/banderas.md` (fuente, licencia y casos exentos por ley nacional de su `COPYING`, Belarús/Kosovo/Chipre, grupos de similitud de §2.3, peso por archivo).
- [ ] **Step 4:** PASA + `npm run check` + `npm run build` (comprobar que `dist/flags/` contiene los 51 SVG y `COPYING`, y nada más del origen).
- [ ] **Step 5:** Commit `feat(data): add public-domain flags with integrity checks`.

**Aceptación:** 51 banderas locales, seguras, con proporción oficial y atribución; offline.

### Task 3: Datos curados de similitud y confusión

**Files:**

- Create: `src/data/flagSimilarity.ts`, `src/data/capitalConfusions.ts`, `src/data/curated.test.ts`
- Modify: `docs/geo/banderas.md`, `docs/geo/capitales.md`

**Interfaces:**

- Produces: `FLAG_SIMILARITY_GROUPS: readonly { name: string; ids: readonly string[] }[]` (tabla de §2.3) y `CAPITAL_CONFUSION_GROUPS` (lista de §3.4); helper `groupmates(groups, id): readonly string[]` (en `src/data/curated.ts`, sin duplicados, sin el propio id).
- [ ] **Step 1: Tests que fallan:** todos los ids existen en el dataset y en algún GameSet; cada grupo ≥ 2 ids sin repetidos; `groupmates(FLAG_SIMILARITY_GROUPS, 'SVK')` contiene `SVN` y `RUS`; `groupmates(CAPITAL_CONFUSION_GROUPS, 'SVK')` contiene `SVN` y `CZE`; los documentos contienen cada grupo (test que lee los `.md` con `?raw`).
- [ ] **Step 2–4:** FALLA → implementar y documentar → PASA + `npm run check`.
- [ ] **Step 5:** Commit `feat(data): add curated flag similarity and capital confusion groups`.

### Task 4: Motor de opción múltiple (Balanced)

**Files:**

- Create: `src/core/game/choice.ts`, `src/core/game/choice.test.ts`

**Interfaces:**

- Consumes: `createRng`, `sampleWithoutReplacement`; `createSession`, `SessionRules`, `SessionState`.
- Produces:
  ```ts
  type ChoiceKind = 'flag-to-country' | 'country-to-flag' | 'capital-to-country' | 'country-to-capital';
  interface ChoiceQuestion { countryId: string; kind: ChoiceKind; options: readonly string[]; correctId: string }
  interface ChoiceRules extends SessionRules { version: number; questionsPerGame: number; optionsPerQuestion: number; autoAdvanceMs: number }
  interface DistractorSource {
    optionId(countryId: string): string;
    similar(countryId: string): readonly string[];
    nearby(countryId: string): readonly string[];
    pool: readonly string[];
    sameLook(a: string, b: string): boolean;
    forbidden?(countryId: string): readonly string[]; // p. ej. La Haya en NLD
  }
  interface ChoiceGame { session: SessionState; questions: readonly ChoiceQuestion[] }
  createChoiceGame(countryIds: readonly string[], kinds: readonly ChoiceKind[], sourceFor: (kind: ChoiceKind) => DistractorSource, seed: number, rules: ChoiceRules): ChoiceGame
  isCorrectChoice(q: ChoiceQuestion, optionId: string): boolean
  ```
- Orden del RNG (fijo, documentado en el código): 1) muestreo de `questionsPerGame` países; 2) por pregunta en orden, variante (si `kinds.length > 1`), luego un distractor por cubo, luego barajado de opciones. Cambiarlo exige subir `version`.
- [ ] **Step 1: Tests que fallan** (fuentes sintéticas):
  - Cada pregunta: `options.length === 4`, exactamente una igual a `correctId`, sin repetidos, ninguna pareja `sameLook`, ningún `forbidden`.
  - Balanced: con `similar`, `nearby` y `pool` disjuntos y suficientes, cada pregunta tiene exactamente un distractor de cada cubo; con `similar` vacío, salen dos de `nearby` y uno de `pool`; con `similar` y `nearby` vacíos, tres de `pool`.
  - `sameLook`: si el único `similar` se ve igual que la respuesta, se descarta y se cae al siguiente cubo.
  - Reproducible: misma entrada → mismas preguntas, variantes y orden; otra semilla → diferencias.
  - Con `kinds` de una sola variante, todas las preguntas la usan; con dos, ambas aparecen en 20 semillas.
  - Pool menor que `optionsPerQuestion` o países < `questionsPerGame` → error explícito.
  - Integración con la sesión: `submitAnswer(..., optionId, isCorrectChoice(...), rules)` con `maxAttempts 2` y `[100, 40]`: acierto 100; fallo + acierto 40; dos fallos → revelado, 0; `summarize` coherente.
- [ ] **Step 2–4:** FALLA → implementar → PASA + `npm run check`.
- [ ] **Step 5:** Commit `feat(core): add multiple-choice question generator with balanced distractors`.

### Task 5: Reglas y fuentes de Banderas y Capitales

**Files:**

- Create: `src/core/game/flags.ts`, `src/core/game/capitals.ts`, `src/core/game/flags.test.ts`, `src/core/game/capitals.test.ts`, `src/core/game/choice.integration.test.ts`

**Interfaces:**

- Consumes: Task 4; `resolveGameSet`; dataset (`labelPoint`); datos de Tasks 1–3 **pasados como parámetros** (core no importa `src/data`).
- Produces:
  - `FLAGS_RULES`, `CAPITALS_RULES` (valores de Global Constraints, objetos distintos).
  - `type Direction = 'mix' | 'to-country' | 'from-country'`; `flagKinds(d)`, `capitalKinds(d)`.
  - `nearestIds(countryId, poolIds, dataset, n = 8): readonly string[]`.
  - `flagSource(input: { pool, dataset, similarity, flagHash }, kind)` y `capitalSource(input: { pool, dataset, confusions, capitals, names }, kind)` → `DistractorSource`. En `country-to-capital`: `similar` = `[city:<wikidata del señuelo>, …cap:<grupo de confusión>]`; `forbidden('NLD')` incluye cualquier opción con el nombre de La Haya; `sameLook` compara el texto mostrado en `es` **y** `en`.
  - `createFlagsGame(set, dataset, data, seed, direction, rules?)`, `createCapitalsGame(...)`.
- [ ] **Step 1: Tests que fallan** (datos reales):
  - Elegibles: 44/46/51 por conjunto en ambos modos.
  - `nearestIds('HUN', …)` contiene SVK, AUT, ROU, SRB, HRV y no PRT.
  - En 3 conjuntos × 3 direcciones × 20 semillas por modo: ninguna pregunta inválida (una correcta, 4 distintas, sin `sameLook`); ninguna opción `city:` fuera de `country-to-capital`; en preguntas de NLD nunca aparece La Haya; todo id de opción resuelve a un texto o bandera existente.
  - Semillas de referencia: `1x9k2q` en `europe-extended`, `mix`, para cada modo → lista exacta de `(countryId, kind, options)` fijada al implementar.
  - `choice.integration.test.ts`: partidas perfectas = 1000 en todas las combinaciones; partidas con dos fallos en todas = 0 y 10 reveladas.
- [ ] **Step 2–4:** FALLA → implementar → PASA + `npm run check`.
- [ ] **Step 5:** Commit `feat(core): add Flags and Capitals rules and distractor sources`.

### Task 6: Presentación, textos y parámetros de lanzamiento

**Files:**

- Create: `src/features/choice/display.ts`, `src/features/choice/display.test.ts`
- Modify: `src/features/game/launch.ts` (+ test), `src/i18n/messages.es.ts`, `src/i18n/messages.en.ts`, `src/i18n/i18n.ts` (+ test)

**Interfaces:**

- Produces: `GameMode` gana `'flags' | 'capitals'`; `LaunchParams.direction: Direction` y aviso `'unknown-direction'`; `optionLabel(optionId, locale): string` (país → nombre CLDR; `cap:X` → capital; `city:Q…` → señuelo); `flagSrc(id)`, `flagRatio(id)`; `capitalNote(id, locale)`; textos `t.flags.*`, `t.capitals.*`, `t.choice.*` (enunciados, feedback, direcciones, «Opción N», «Bandera»).
- [ ] **Step 1: Tests que fallan:** `readLaunchParams('?mode=flags&q=from-country')` → `mode 'flags'`, `direction 'from-country'`; `?mode=capitals` → `direction 'mix'`; `q=zzz` → `mix` + aviso; modos de S3/S4 intactos; `optionLabel('cap:KAZ','es') === 'Astaná'`, `('city:Q406','es') === 'Estambul'`, `('LUX','en') === 'Luxembourg'`; todos los países elegibles tienen etiqueta en ambos idiomas; ninguna etiqueta de opción-bandera contiene un nombre de país.
- [ ] **Step 2–4:** FALLA → implementar → PASA + `npm run check`.
- [ ] **Step 5:** Commit `feat(choice): add option labels, texts and launch parameters`.

### Task 7: Reductor de la partida de opción múltiple

**Files:**

- Create: `src/features/choice/choiceGame.ts`, `src/features/choice/choiceGame.test.ts`

**Interfaces:**

- Produces: `ChoiceGameState { gameKey; game: ChoiceGame; discarded: readonly string[]; feedback; }`; acciones `{ type: 'choose'; optionId }`, `{ type: 'key'; key: string; dialogOpen: boolean }` (1–4 → opción visible N; Enter → `next` si está revelada), `{ type: 'next'; expectedIndex }`; `choiceAutoAdvanceDelay`, `optionState(state, optionId): 'idle' | 'discarded' | 'correct' | 'wrong' | 'revealed'`; feedback `{ kind: 'correct'; points } | { kind: 'wrong'; attemptsLeft } | { kind: 'revealed'; correctId; note? }` (la nota solo tras responder).
- [ ] **Step 1: Tests que fallan:** elegir la correcta → 100 y avance único; fallo → opción descartada, volver a elegirla no cuesta; fallo + acierto → 40; dos fallos → revelado con `correctId`, espera a `next`; teclas 1–4 eligen la opción en esa posición; tecla con `dialogOpen` → sin efecto; `next` duplicado → un solo avance; el feedback de fallo no incluye la opción elegida ni la correcta; la nota (LUX) solo aparece en `correct`/`revealed`.
- [ ] **Step 2–4:** FALLA → implementar → PASA + `npm run check`.
- [ ] **Step 5:** Commit `feat(choice): add multiple-choice game reducer`.

### Task 8: Pantalla de partida, configuración e inicio

**Files:**

- Create: `src/features/choice/ChoiceGame.tsx`, `src/features/choice/ChoiceOption.tsx`, `src/features/choice/FlagImage.tsx`, `src/features/choice/Choice.css`
- Modify: `src/features/game/GameSetup.tsx` (ranura opcional `children` para el selector de dirección), `src/App.tsx`, `src/features/home/Home.tsx`, `src/ui/global.css`

- Comportamiento (§6): `GameHud` con `onDialogChange`; enunciado (bandera con `aspect-ratio` y `alt="Bandera"`, o texto «¿De qué país es esta bandera?» / «¿Cuál es la bandera de X?» / «¿Cuál es la capital de X?» / «¿De qué país es capital la ciudad de Y?»); rejilla 2×2 de `ChoiceOption` (≥ 44 px, deshabilitada si descartada, `aria-label="Opción N"` si es bandera); precarga (`new Image()`) de las banderas de la pregunta siguiente; teclas 1–4 y Enter con prioridad de diálogos y sin actuar con el foco en un botón; `GameFeedback` con «Continuar» tras revelar y la nota si existe; `GameSetup` con selector de dirección; inicio con «Banderas» y «Capitales».
- [ ] **Step 1:** Implementar (lógica ya probada en Tasks 4–7).
- [ ] **Step 2:** `npm run check`, build, `browser:check` 36/36, `browser:locate` 24/24, `browser:place` 31/31; prueba manual rápida (escritorio y móvil emulado, ambos modos, capturas fuera del repo).
- [ ] **Step 3:** Commit `feat(choice): add Flags and Capitals game screens`.

### Task 9: Resultados con revisión en el mapa

**Files:**

- Create: `src/features/choice/ChoiceResults.tsx`, `src/features/choice/results.ts`, `src/features/choice/results.test.ts`
- Modify: `src/App.tsx`, `src/i18n/*`

- Produces: `choiceMistakes(game, session)`; `mistakeText(question, chosen, locale)`: «Bandera de Eslovaquia: elegiste Eslovenia», «Capital de Turquía: elegiste Estambul», «Bandera de X: elegiste otra bandera» (para `country-to-flag`, con miniaturas); `ResultsSummary` compartido; mapa (MapView sin cambios) con `focusRequest` del país al tocar un error; enlace `shareUrl` con `q`.
- [ ] **Step 1: Tests que fallan:** textos de error de las cuatro variantes en `es` y `en`; `shareUrl(..., 'flags', set, seed)` + `q` reproduce `readLaunchParams`.
- [ ] **Step 2–4:** FALLA → implementar → PASA + `npm run check`, build, regresión de navegador.
- [ ] **Step 5:** Commit `feat(choice): add results with map review`.

### Task 10: Pruebas de navegador, documentación y revisión

**Files:**

- Create: `scripts/browser/choice.mjs`
- Modify: `scripts/browser/README.md`, `package.json` (`browser:choice`), `CLAUDE.md` (comandos), plan («Estado»)

- [ ] **Step 1:** `choice.mjs` (escritorio 1280×800 y móvil 390×844 táctil), semilla fija, para **Banderas y Capitales**:
  1. Ambos botones en el inicio; configuración con dirección; URL con `q`.
  2. Las 4 direcciones puras + mezcla: el enunciado y las opciones son del tipo esperado; 4 opciones con textos o imágenes distintos.
  3. Ninguna `<img>` rota (`naturalWidth > 0`); cada bandera conserva su proporción (relación ancho/alto en pantalla = `ratio` ± 2 %).
  4. `alt`/`aria-label` del enunciado y de opciones-bandera sin nombres de país.
  5. Acierto → +100 y un único avance; fallo → opción deshabilitada, repetir no cuesta; dos fallos → revelado y «Continuar»; nota de LUX tras responder.
  6. Teclas 1–4 eligen; con el diálogo de abandonar abierto, 1–4 y Enter no hacen nada.
  7. Partida completa → resultados con errores y mapa encuadrando el país; enlace reproducible (mismas preguntas y opciones al reabrirlo).
  8. Sin errores de ejecución.
- [ ] **Step 2:** Regresión completa: `npm run check`, build, `browser:check` 36/36, `browser:locate` 24/24, `browser:place` 31/31, `browser:seams` 9/9, `browser:choice`.
- [ ] **Step 3:** Revisión independiente de la rama (superpowers:requesting-code-review, modelo más capaz) con la «Review Focus»; correcciones importantes con TDD.
- [ ] **Step 4:** Documentación y «Estado»; commit `test(choice): add browser checks for Flags and Capitals`.

## Pruebas manuales en iPhone

1. Partidas de Banderas y de Capitales en las tres direcciones; botones cómodos, sin toques erróneos.
2. Banderas con proporciones muy distintas (Suiza 1:1, Reino Unido 1:2, Bélgica 13:15) sin deformarse en enunciado y opciones.
3. Carga de las banderas pesadas (Malta, Serbia, Andorra, San Marino) con datos móviles: sin parpadeos al pasar de pregunta.
4. Banderas blancas o claras (Japón no; Chipre, Kosovo) con borde visible en modo claro y oscuro.
5. Notas de capitales (Países Bajos, Suiza, Luxemburgo, Mónaco, San Marino, Vaticano) legibles tras responder.
6. Resultados con el mapa: encuadre del país al tocar un error.
7. Explorar, Localizar y Colocar: repaso rápido sin cambios.

## Revisión crítica del plan

| #   | Problema encontrado                                                                                                                                                  | Resolución                                                                            |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 1   | `flag-icons` redibuja todo a 4:3: incumple «proporciones originales» (D7).                                                                                           | Fuente region-flags con proporciones oficiales (Q1); proporción validada por test.    |
| 2   | Señuelo por área metropolitana daba Tiráspol (Transnistria) para Moldavia, Katowice y Stuttgart.                                                                     | `POP_MIN` + umbral 50 000; lista revisada en la spec y fijada por test (Task 1).      |
| 3   | Natural Earth 5.1.2 aún dice Nur-Sultán.                                                                                                                             | Override KAZ con referencia y test de override huérfano.                              |
| 4   | Kosovo tiene otro código en la fuente (`KOS`).                                                                                                                       | Alias `KOS → XKX` (excepción ya documentada).                                         |
| 5   | La Haya podía colarse como señuelo o distractor en preguntas de NLD.                                                                                                 | Excluida por la regla del señuelo (`capital alt`) y por `forbidden`; test.            |
| 6   | Suiza no tiene capital de iure.                                                                                                                                      | Berna con nota explicativa tras responder.                                            |
| 7   | Capital con el mismo nombre que su país (LUX, MCO, SMR, VAT): enunciado confuso.                                                                                     | «la ciudad de …» en `capital-to-country` y notas; países mantenidos (D6).             |
| 8   | Un distractor de capital podría tener el mismo texto que otra opción (Luxemburgo capital vs Luxemburgo país no se mezclan, pero sí dos capitales homónimas futuras). | `sameLook` por texto en ambos idiomas; test con todas las semillas.                   |
| 9   | `alt` o `aria-label` con el nombre del país revelan la respuesta.                                                                                                    | `alt="Bandera"`, «Opción N»; tests en reductor y navegador.                           |
| 10  | El orden de consumo del RNG en «Mezcla» puede cambiar sin querer y romper enlaces compartidos.                                                                       | Orden documentado en el código y semillas de referencia fijadas por test.             |
| 11  | Banderas casi idénticas (LUX/NLD) podrían verse como "iguales" en pantalla pequeña.                                                                                  | Permitidas (D8); solo se impide la igualdad exacta (hash). Revisión en iPhone.        |
| 12  | `core` importando datos de `src/data` rompería la separación.                                                                                                        | Datos pasados como parámetros a `flagSource`/`capitalSource`.                         |
| 13  | Peso de algunas banderas (Malta 310 KB).                                                                                                                             | Precarga de la siguiente pregunta; revisión en iPhone; sin optimizador (dependencia). |
| 14  | Teclas 1–4 activas con un diálogo abierto (como el Enter de S3).                                                                                                     | `dialogOpen` en el reductor; test y navegador.                                        |

Pruebas técnicas específicas: integridad y seguridad de SVG (Task 2), regla del señuelo (Task 1), Balanced con cubos vacíos (Task 4), reproducibilidad con semillas de referencia (Task 5), proporción real en pantalla (Task 10).

## Criterios de cierre de S5

- Tareas 1–10 con sus commits locales; `npm run check`, build y todos los scripts de navegador en verde.
- Ninguna pregunta inválida en las combinaciones probadas; datos y correcciones documentados.
- Revisión independiente sin hallazgos críticos o importantes pendientes.
- Explorar, Localizar y Colocar sin cambios (36, 24 y 31 comprobaciones).
- Sin push, merge ni despliegue sin autorización.
