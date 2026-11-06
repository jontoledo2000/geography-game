# S6 — Atlas, corte 1 — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Recorrido vertical jugar → aprender → guardar → volver → repasar: todas las respuestas de los cuatro modos se registran localmente, un modelo de dominio por _(entidad, habilidad)_ se deriva del registro, y Bienvenida, Hoy, sesiones guiadas/de repaso y un Atlas mínimo lo hacen visible.

**Architecture:** `src/core/learning/` (TS puro) define el documento de progreso (registro de sesiones con respuestas), su validación y fusión, la derivación del dominio (`MASTERY_RULES`) y los generadores de Hoy (`TODAY_RULES`). `src/platform/` guarda el documento en `localStorage` y exporta/importa archivos. Las pantallas de partida existentes aceptan una lista explícita de preguntas y notifican cada respuesta; `App.tsx` registra y enruta las pantallas nuevas.

**Tech Stack:** React 19, Vite, TypeScript ~6.0, Vitest (entorno `node`), Node ≥ 24. Sin dependencias nuevas.

**Spec:** `docs/superpowers/specs/2026-11-06-s6-atlas-diseno-funcional.md` (v2; «§N» = sección de la spec). Leer §2, §5, §6, §7.3, §10.1, §11.3–11.5 y §12 antes de empezar.

## Estado

**Implementado** (2026-11-06) en `feat/s6-atlas` (desde `main` = `0a97109`, S5 integrada): 13 tareas, un commit por tarea, más los arreglos de las revisiones independientes (tareas 2–3, 4, 6 y 7–8, y revisión general de la rama). Cada arreglo tiene su test de regresión.

- `npm run check`: 911 tests. `npm run build`: correcto.
- Comprobaciones de navegador: `browser:check` 36/36, `browser:locate` 34/34, `browser:place` 31/31, `browser:choice` 99/99, `browser:seams` 9/9, `browser:atlas` 25/25 (nuevo), `browser:perf` ≤ 0,2 % de fotogramas perdidos con CPU ×4.
- Huellas de 30 semillas × sets × direcciones de los cuatro modos fijadas antes de tocar `choice.ts` (A14).
- Desviaciones del plan: todas registradas como decisiones en el ledger de la ejecución (resumen en el informe final). Las más relevantes: `upsertSession` vive en `merge.ts`; la regla 2 de Hoy no se aplica al experto (`placementMinKnown`); la variedad para «Dominado» solo cuenta respuestas contadas; la evidencia débil no quita «por comprobar»; Hoy sustituye a la portada como salida; los browser checks antiguos entran por Hoy → «Jugar libre».
- Pendiente: pruebas manuales en Safari/iPhone (pestaña y web instalada; exportar/importar entre ambas) y la validación con 5–6 personas (spec §12.3).

## Global Constraints

- Sin dependencias nuevas (ni de desarrollo).
- `src/core` sin React, DOM, `window`, `navigator`, `localStorage` ni capas superiores (lo impone ESLint). Funciones puras, tipos explícitos, sin `any`, sin enums, imports relativos con extensión `.ts`.
- `core` nunca lee la hora ni genera aleatoriedad: recibe `day` (número de día local, Task 1), `t`/`z` o una función `random` como parámetros. `Date.now()`, `getTimezoneOffset()`, `crypto` y `localStorage` solo en `src/features`, `src/platform` o `App.tsx`.
- **No modificar** `src/core/game/session.ts`, `locate.ts`, `place.ts`, `placement.ts`, `gameSet.ts`. Las partidas por semilla existentes deben generar exactamente las mismas preguntas (A14).
- Valores fijados por la spec: intervalos `[1, 3, 7, 16, 35]` días, huecos mínimos `[0, 1, 2, 4, 8]`, crecimiento ×2 tras la caja 5 hasta 120 días, fallo repetido −2 cajas (§6.3); Hoy: repaso mínimo 3, tamaño 5, máximo 10 repasos/día, máximo 2 grupos nuevos/día, «probar habilidad» con ≥ 10 elementos Sabidos o más, partidas libres de 10 (§5.1). Límites del documento: tabla de §11.4.
- Totales por habilidad siempre vía `skillPool` (Task 1); ninguna pantalla los fija.
- Textos de interfaz en `src/i18n/messages.es.ts` y `messages.en.ts` (tipo `Messages` completo), sin concordancia con el nombre del país. Nunca prometer conservación garantizada del progreso (§11.3), ni afirmar que varias pestañas no pueden perder datos (§11.5.1).
- Objetivos táctiles ≥ 44 px; Pointer Events; nada exclusivo de Chromium (Safari iOS es objetivo).
- Al final de **cada** tarea: `npm run check`. En tareas de interfaz además `npm run build` y, con `npm run preview` activo, `browser:check`, `browser:locate`, `browser:place`, `browser:choice`.
- **Commits:** un commit local por tarea (Conventional Commits, inglés, trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`), autorizado por el usuario. Los defectos confirmados por las revisiones se corrigen con test de regresión y commit `fix(...)`. Nunca push, merge ni despliegue; no tocar `main`.

## Review Focus

1. **Dos pestañas abiertas a la vez** escriben el progreso: guardado síncrono con fusión, reparación al recibir el evento `storage` y aviso; la pérdida residual (pestaña cerrada dentro de la ventana de carrera) está documentada, no negada → Task 8.
2. **Cambio de huso u hora de verano** entre sesiones (viaje, DST): el día local sale del `z` de cada sesión; nunca dos respuestas «primeras del día» para el mismo día local ni pérdida de una subida → Task 1 y Task 4.
3. **Reloj del dispositivo retrasado** (una sesión con `t` anterior a otra ya guardada): derivación determinista, sin excepciones ni huecos negativos → Task 4.
4. **Archivo de importación inválido, editado a mano, de esquema superior o enorme**: se rechaza con mensaje, antes de leerlo entero si excede el tamaño, y el progreso local no cambia → Task 2 y Task 11.
5. **Entidades del registro que ya no están en el set** (cambio de datos o de GameSet): no rompen la derivación ni cuentan en los totales del Atlas ni en Hoy → Task 4 y Task 6.

---

## Mapa de archivos

| Archivo                                              | Responsabilidad                                                                                                  |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `src/core/learning/day.ts`                           | Día local a partir de `t`/`z`; aritmética de días                                                                |
| `src/core/learning/skills.ts`                        | `Skill`, `ModeId`, modo ↔ habilidad, `skillPool`                                                                 |
| `src/core/learning/progress.ts`                      | Tipos del documento, ids, combinación e inserción idempotente de sesiones, validación con límites, serialización |
| `src/core/learning/merge.ts`                         | Fusión de dos documentos (conflictos sin pérdida)                                                                |
| `src/core/learning/mastery.ts`                       | `MASTERY_RULES`, fuerza de evidencia, plegado por respuesta, derivación, niveles y marcadores                    |
| `src/core/learning/groups.ts`                        | Tipo `DidacticGroup`, comprobación de partición, GameSet de grupo                                                |
| `src/data/didacticGroups.ts`                         | Grupos de Europa (§7.3)                                                                                          |
| `src/core/learning/today.ts`                         | `TODAY_RULES`, recomendación, repaso de 5, grupo nuevo                                                           |
| `src/core/learning/answers.ts`                       | Resultados de sesión → respuestas del registro; cambios de nivel y confusiones                                   |
| `src/core/game/choice.ts`, `flags.ts`, `capitals.ts` | Variante de creación con lista explícita (sin cambiar la existente)                                              |
| `src/platform/progressStore.ts`                      | Carga/guardado en `localStorage`, fusión al guardar, evento `storage`, cuota                                     |
| `src/platform/files.ts`                              | Descarga de texto como archivo                                                                                   |
| `src/map/MapView.tsx`, `map.css`                     | Prop opcional de relleno por país y contorno discontinuo                                                         |
| `src/features/learning/*`                            | Bienvenida, Hoy, Presentación, Resumen de aprendizaje, Línea de aprendizaje, Datos, avisos de guardado           |
| `src/features/map-explorer/MapExplorer.tsx`          | Atlas mínimo (niveles de ubicación + leyenda)                                                                    |
| `src/features/{locate,place,choice}/*`               | Lista explícita de preguntas, `onAnswer`, línea de aprendizaje                                                   |
| `src/App.tsx`                                        | Estado del progreso, registro, pantallas nuevas                                                                  |
| `docs/geo/grupos-didacticos.md`                      | Documentación de los grupos                                                                                      |
| `scripts/browser/atlas.mjs`                          | Comprobaciones de navegador del recorrido                                                                        |
| `scripts/validation/*`                               | Resumen de archivos exportados para la validación                                                                |

---

### Task 1: Días locales, habilidades y conjuntos elegibles

**Files:**

- Create: `src/core/learning/day.ts`, `src/core/learning/skills.ts`
- Test: `src/core/learning/day.test.ts`, `src/core/learning/skills.test.ts`
- Modify: `src/features/game/launch.ts` (que `GameMode` sea alias de `ModeId`)

**Interfaces:**

- Produces:
  - `localDay(t: number, z: number): number` — número de día local (días enteros desde 1970-01-01 del calendario local), con `z` = `Date#getTimezoneOffset()` en minutos.
  - `dayString(day: number): string` — `'YYYY-MM-DD'`.
  - `type ModeId = 'locate' | 'place' | 'flags' | 'capitals'`
  - `type Skill = 'location' | 'shape' | 'flag' | 'capital'`
  - `SKILLS: readonly Skill[] = ['location', 'shape', 'flag', 'capital']`
  - `skillOfMode(mode: ModeId): Skill` y `modeOfSkill(skill: Skill): ModeId`
  - `interface SkillData { readonly flags: FlagsData; readonly capitals: CapitalsData }`
  - `skillPool(skill: Skill, set: GameSet, dataset: Pick<MapDataset, 'countries'>, data: SkillData): readonly string[]` — delega en `resolveGameSet` / `placeableIds` / `flagsEligible` / `capitalsEligible`.

- [ ] **Step 1: Write the failing tests**

```ts
// day.test.ts
it('uses the local calendar day of the session offset', () => {
  // 2026-11-07T23:30Z: Madrid (z = -60) is already 2026-11-08; New York (z = 300) is 2026-11-07
  const t = Date.UTC(2026, 10, 7, 23, 30);
  expect(dayString(localDay(t, -60))).toBe('2026-11-08');
  expect(dayString(localDay(t, 300))).toBe('2026-11-07');
});
it('is stable across a DST change within the same local day', () => {
  // 2026-10-25 Madrid: 01:30 at z = -120 and 10:00 at z = -60 are the same local day
  expect(localDay(Date.UTC(2026, 9, 24, 23, 30), -120)).toBe(
    localDay(Date.UTC(2026, 9, 25, 9, 0), -60),
  );
});

// skills.test.ts (real data: src/data/europe.ts, choiceData.ts, gameSets.ts)
it.each([
  ['location', 46],
  ['shape', 42],
  ['flag', 46],
  ['capital', 46],
] as const)('europe-extended %s pool has %i items', (skill, n) => {
  expect(
    skillPool(skill, europeExtended, europe, { flags: flagsData, capitals: capitalsData }),
  ).toHaveLength(n);
});
it('shape pool excludes RUS, VAT, MCO and SMR', () => {
  /* not.toContain each */
});
it('maps modes and skills both ways', () => {
  /* locate↔location, place↔shape, flags↔flag, capitals↔capital */
});
```

- [ ] **Step 2: Run** `npx vitest run src/core/learning` — Expected: FAIL (módulos inexistentes).
- [ ] **Step 3: Implement** `day.ts` y `skills.ts` con las firmas de arriba. `localDay` = `Math.floor((t - z * 60_000) / 86_400_000)`. En `launch.ts`: `export type GameMode = ModeId` (importado de `core`), sin cambiar `MODES`.
- [ ] **Step 4: Run** `npx vitest run src/core/learning` y `npm run check` — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(learning): add local days, skills and per-skill pools`

---

### Task 2: Documento de progreso

**Files:**

- Create: `src/core/learning/progress.ts`
- Test: `src/core/learning/progress.test.ts`

**Interfaces:**

- Consumes: `ModeId` (Task 1).
- Produces:
  - `type Outcome = 0 | 1 | 2` (0 `first`, 1 `later`, 2 `revealed`)
  - `type AnswerTuple = readonly [entity: string, outcome: Outcome, wrong: readonly string[] | 0, direction?: 0 | 1]`
  - `type SessionContext = 'guided' | 'review' | 'free' | 'daily' | 'daily-practice'`
  - `type SessionOrigin = 'welcome' | 'today' | 'play' | 'link'`
  - `interface SessionMeta { i: string; t: number; z: number; m: ModeId; g: string; s: string; v: number; x: SessionContext; o: SessionOrigin }` y `interface SessionRecord extends SessionMeta { a: readonly AnswerTuple[] }` (todo `readonly`; §11.4)
  - `interface ProgressDoc { readonly schema: 1; readonly sessions: readonly SessionRecord[] }`
  - `CURRENT_SCHEMA = 1`
  - `PROGRESS_LIMITS = { maxChars: 5_000_000, maxSessions: 100_000, maxAnswersPerSession: 500, maxWrongPerAnswer: 10 }` (y los patrones de §11.4 como constantes del módulo)
  - `newSessionId(randomUint32: () => number): string` — dos llamadas, cada una en base36 rellenada a 7 caracteres → 14 caracteres `[0-9a-z]`.
  - `emptyProgress(): ProgressDoc`
  - `type Combined = { kind: 'same' | 'extended'; record: SessionRecord } | { kind: 'conflict' }`
  - `combineSessions(a: SessionRecord, b: SessionRecord): Combined` — `same` si son iguales; `extended` (con la más larga) si los metadatos coinciden y una lista de respuestas es prefijo de la otra; `conflict` en cualquier otro caso. Simétrica.
  - `type UpsertChange = 'inserted' | 'extended' | 'unchanged' | 'conflict'`
  - `upsertSession(doc: ProgressDoc, record: SessionRecord): { doc: ProgressDoc; change: UpsertChange }` — inserta si `i` no existe; si existe usa `combineSessions` (`same` o la nueva es prefijo → `unchanged`, mismo objeto `doc`); en `conflict` delega en la regla de §11.5 (se conservan ambas; Task 3 aporta `conflictCopyId`, así que en esta tarea `conflict` devuelve el doc sin cambios y la tarea 3 completa el comportamiento y su test). Nunca lanza por callbacks tardíos.
  - `type ParseResult = { kind: 'ok'; doc: ProgressDoc } | { kind: 'invalid'; reason: string } | { kind: 'newer'; schema: number }`
  - `parseProgress(raw: string): ParseResult` — primero `raw.length > maxChars` → `invalid` sin parsear; después `JSON.parse` y validación estructural completa con los límites y patrones de §11.4 (claves desconocidas → `invalid`; `i` únicos). `schema > 1` → `newer`; ausente o < 1 → `invalid`. Política de migraciones como comentario (§11.4).
  - `serializeProgress(doc: ProgressDoc): string` — `JSON.stringify` sin espacios.

- [ ] **Step 1: Write the failing tests**

```ts
it('session ids are 14 base36 chars and differ for different random draws', () => {
  const seq = [1, 2, 3, 4];
  const r = () => seq.shift()!;
  const a = newSessionId(r),
    b = newSessionId(r);
  expect(a).toMatch(/^[0-9a-z]{14}$/);
  expect(a).not.toBe(b);
});
it('two tabs starting from the same document never share an id (independent random draws)', () => {
  // two generators seeded differently → 10 000 ids each → no intersection
});
it('upsert is idempotent and ignores stale callbacks', () => {
  // insert [x] → inserted; same record again → unchanged (same doc object);
  // [x,y] → extended; late [x] → unchanged; [x,y] again → unchanged
});
it('combineSessions is symmetric', () => {
  // prefix both ways → extended with the longer; divergent answers or different meta → conflict both ways
});
it('round-trips through serialize/parse', () => {
  expect(parseProgress(serializeProgress(doc))).toEqual({ kind: 'ok', doc });
});
it.each([
  ['not json', '{'],
  ['array root', '[]'],
  ['wrong mode' /* m: 'chess' */],
  ['bad outcome' /* outcome 3 */],
  ['duplicated session id'],
  ['unknown key' /* session with extra field */],
  ['bad entity' /* 'es' or '<script>' */],
  ['too many wrong answers' /* 11 */],
  ['t out of range' /* 0 or year 2200 */],
  ['z out of range' /* 900 */],
  ['too many answers in a session' /* 501 */],
])('rejects %s', (_, raw) => expect(parseProgress(raw).kind).toBe('invalid'));
it('rejects text above maxChars without parsing it', () => {
  expect(parseProgress(' '.repeat(5_000_001)).kind).toBe('invalid');
});
it('reports a newer schema without touching it', () =>
  expect(parseProgress('{"schema":2,"sessions":[]}')).toEqual({ kind: 'newer', schema: 2 }));
it('measures the serialized size of a realistic 10-answer session', () => {
  // session of §11.4 (10 answers, 3 with one wrong id, 14-char id) → length < 320
});
```

- [ ] **Step 2: Run** `npx vitest run src/core/learning/progress.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `progress.ts` (validación con funciones de tipo propias, sin dependencias).
- [ ] **Step 4: Run** tests y `npm run check` — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(learning): add the versioned progress document`

---

### Task 3: Fusión de documentos

**Files:**

- Create: `src/core/learning/merge.ts`
- Modify: `src/core/learning/progress.ts` (`upsertSession` en conflicto usa la regla de copia)
- Test: `src/core/learning/merge.test.ts`, `progress.test.ts`

**Interfaces:**

- Consumes: `ProgressDoc`, `SessionRecord`, `combineSessions`, `serializeProgress` (Task 2).
- Produces:
  - `fnv1a32(text: string): number` (en `merge.ts`, exportada para tests)
  - `conflictCopyId(record: SessionRecord): string` → `record.i + '-c' + fnv1a32(JSON.stringify(record)).toString(36)` (si `record.i` ya lleva sufijo `-c…`, se sustituye: los ids no crecen sin límite).
  - `interface MergeReport { readonly doc: ProgressDoc; readonly added: number; readonly extended: number; readonly conflicts: readonly { readonly id: string; readonly copyId: string }[] }`
  - `mergeProgress(a: ProgressDoc, b: ProgressDoc): MergeReport` — §11.5: unión por `i`; `same`/`extended` como `combineSessions`; en `conflict` se conservan ambas: la de `JSON.stringify` menor (orden de cadena) mantiene `i`, la otra pasa a `conflictCopyId` (si esa copia ya existe idéntica, se deduplica). Salida ordenada por `(t, i)`. `added`/`extended` cuentan respecto a `a`.

- [ ] **Step 1: Write the failing tests**

```ts
const allAnswers = (d: ProgressDoc) => d.sessions.flatMap((s) => s.a.map((x) => JSON.stringify(x)));
it('adds sessions from another device, sorted by (t, i)', () => { … });
it('extends a partially written session', () => { /* a=[x], b=[x,y] → [x,y], extended 1 */ });
it('keeps both versions on a real conflict and loses no answer', () => {
  const r = mergeProgress(a, b);
  expect(r.conflicts).toHaveLength(1);
  for (const x of [...allAnswers(a), ...allAnswers(b)]) expect(allAnswers(r.doc)).toContain(x);
});
it('is idempotent', () => expect(mergeProgress(mergeProgress(a, b).doc, b).doc).toEqual(mergeProgress(a, b).doc));
it('is commutative, also with conflicts', () =>
  expect(mergeProgress(a, b).doc).toEqual(mergeProgress(b, a).doc));
it('is associative, also with conflicts', () => {
  expect(mergeProgress(mergeProgress(a, b).doc, c).doc).toEqual(mergeProgress(a, mergeProgress(b, c).doc).doc);
});
it('conflict copy ids are stable and never grow', () => { /* merging a copy again keeps one '-c' suffix */ });
// progress.test.ts
it('upsertSession keeps both versions on conflict', () => { … });
```

- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** `merge.ts` y el caso de conflicto de `upsertSession`.
- [ ] **Step 4: Run** tests y `npm run check` — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(learning): merge progress documents without losing answers`
- [ ] **Step 6: Revisión independiente** (esquema, identificadores y fusión): un revisor nuevo compara Tasks 2–3 con §11.4–11.5 y busca colisiones, pérdidas, falta de simetría y huecos de validación. Defectos confirmados → test de regresión + `fix(learning): …`.

---

### Task 4: Derivación del dominio

**Files:**

- Create: `src/core/learning/mastery.ts`
- Test: `src/core/learning/mastery.test.ts`

**Interfaces:**

- Consumes: `localDay` (Task 1), `Skill`, `ModeId`, `skillOfMode` (Task 1), `ProgressDoc`, `Outcome`, `SessionContext` (Task 2).
- Produces:
  - `interface MasteryRules { version: number; intervalsDays: readonly number[]; minGapDays: readonly number[]; growthAfterMax: number; maxIntervalDays: number; repeatedLapseDrop: number }`
  - `MASTERY_RULES: MasteryRules = { version: 1, intervalsDays: [1, 3, 7, 16, 35], minGapDays: [0, 1, 2, 4, 8], growthAfterMax: 2, maxIntervalDays: 120, repeatedLapseDrop: 2 }` (índice = caja − 1)
  - `type Strength = 'weak' | 'medium' | 'strong'`
  - `strengthOf(mode: ModeId, context: SessionContext): Strength` — locate+guided → weak; locate otro → strong; place → strong; flags/capitals → medium.
  - `type Box = 1 | 2 | 3 | 4 | 5`
  - `interface ItemState { box: Box; lastPromotionDay: number; dueDay: number; intervalDays: number; lastCountedOutcome: Outcome; toCheck: boolean; strongFirst: boolean; firstInDirection: readonly [boolean, boolean]; answers: number; counted: number }` (todos `readonly`)
  - `interface CountedAnswer { day: number; outcome: Outcome; strength: Strength; direction?: 0 | 1 }`
  - `foldAnswer(item: ItemState | undefined, answer: CountedAnswer, counted: boolean, rules: MasteryRules): ItemState` — aplica las tablas de §6.3 si `counted`; si no, solo actualiza `answers` y la variedad.
  - `itemKey(entity: string, skill: Skill): string` → `` `${entity}|${skill}` ``
  - `deriveItems(doc: ProgressDoc, rules?: MasteryRules): ReadonlyMap<string, ItemState>` — sesiones por `(t, i)`, respuestas por índice; día de cada respuesta = `localDay(session.t, session.z)`; contada = primera respuesta de ese elemento en ese día.
  - `type Level = 'new' | 'learning' | 'known' | 'mastered'`
  - `levelOf(item: ItemState | undefined, skill: Skill): Level` — variedad: `location` → `strongFirst`; `flag`/`capital` → ambas direcciones; `shape` → siempre.
  - `isDue(item: ItemState, day: number): boolean` → `day >= dueDay`
  - `canPromote(item: ItemState, day: number, rules?: MasteryRules): boolean` → `day - lastPromotionDay >= minGapDays[min(box, 4)]`
  - `needsReview(item: ItemState, day: number): boolean` → `toCheck || day > dueDay + Math.floor(intervalDays / 2)`
  - `isRecentError(item: ItemState): boolean` → `lastCountedOutcome !== 0`

Notas de implementación que las firmas no fijan:

- Entrada nueva: `first`+strong → caja 2; `first`+medium/weak → caja 1; fallo → caja 1. `lastPromotionDay = day`; `dueDay = day + intervalo(caja)`, salvo fallo → `day + 1`.
- `first` con `toCheck`: quita la marca y mantiene la caja, `dueDay = day + intervalDays`.
- `first` con `canPromote` y fuerza ≠ weak: caja + 1 (en caja 5: `intervalDays = min(intervalDays × growthAfterMax, maxIntervalDays)`), `lastPromotionDay = day`.
- Fallo ocasional (caja ≥ 2 y anterior contada = 0): caja igual, `toCheck = true`, `dueDay = day + 1`. Fallo repetido: caja `max(1, caja − repeatedLapseDrop)`, `toCheck = caja resultante ≥ 2`, `dueDay = day + 1`. Fallo en caja 1: caja 1, `toCheck = false`, `dueDay = day + 1`.
- Un `t` desordenado (reloj atrasado) solo afecta al orden; un hueco negativo nunca permite subir.

- [ ] **Step 1: Write the failing tests** (cada fila de las tablas de §6.3 con `foldAnswer`, más trayectorias con `deriveItems` sobre documentos construidos con sesiones en días fijos)

```ts
it('new strong first → known (box 2); new medium first → learning (box 1)', () => { … });
it('beginner fastest path: day 1 guided, 2, 4, 8 → mastered on day 8', () => {
  // locate guided d1, locate free d2, d4, d8 (all first) → levels learning, known, known, mastered
});
it('expert fastest path: day 0 strong, 2, 6 → mastered on day 6', () => { … });
it('a correct answer before the minimum gap does not promote', () => { /* d0 box2, d1 first → still box 2 */ });
it('only the first answer of the local day counts', () => {
  // d2: first then revealed → promoted, not lapsed; d2: revealed then first → lapsed
});
it('§4.2 example: ESP, BEL, DEU, IRL → known; LUX stays learning', () => { … });
it('§6.5: mastered, one slip → mastered + needsReview; next day first → clean mastered', () => { … });
it('§6.5: mastered, two consecutive lapses → known (box 2) with toCheck', () => { … });
it('§6.5: known (box 2), two consecutive lapses → learning, no toCheck', () => { … });
it('§6.5: lapse, first, lapse → second lapse is occasional', () => { … });
it('flags need both directions for mastered', () => { /* box 4 only to-country → known */ });
it('location needs a strong first for mastered', () => { … });
it('box 5 interval doubles up to 120', () => { … });
it('time alone never lowers the level, only needsReview', () => { /* known, day far later → levelOf known, needsReview true */ });
it('changing MASTERY_RULES changes derivation without touching the document', () => {
  // same doc, rules with minGapDays [0,1,1,1,1] → mastered earlier
});
it('sessions saved out of time order derive deterministically', () => {
  // shuffle sessions array → deriveItems equal
});
it('a DST change does not create two counted answers on one local day', () => { … });
it('unknown entity ids are derived but harmless', () => { /* 'ZZZ' in log → item exists, no throw */ });
```

- [ ] **Step 2: Run** `npx vitest run src/core/learning/mastery.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `mastery.ts`.
- [ ] **Step 4: Run** tests y `npm run check` — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(learning): derive mastery from the answer log`
- [ ] **Step 6: Revisión independiente** (reglas de dominio y trayectorias): un revisor nuevo contrasta `mastery.ts` y sus tests con §6.2–6.7 fila a fila (incluidas PD1–PD4) y recalcula a mano las trayectorias de §6.4 y los ejemplos de §4.2 y §6.5. Defectos confirmados → test de regresión + `fix(learning): …`.

---

### Task 5: Grupos didácticos

**Files:**

- Create: `src/core/learning/groups.ts`, `src/data/didacticGroups.ts`, `docs/geo/grupos-didacticos.md`
- Test: `src/core/learning/groups.test.ts`, `src/data/didacticGroups.test.ts`

**Interfaces:**

- Consumes: `GameSet` (`core/game/gameSet.ts`).
- Produces:
  - `interface DidacticGroup { readonly id: string; readonly countryIds: readonly string[] }`
  - `interface GroupList { readonly setId: string; readonly groups: readonly DidacticGroup[] }`
  - `checkPartition(list: GroupList, set: GameSet): { duplicates: readonly string[]; missing: readonly string[]; extra: readonly string[] }`
  - `groupGameSet(group: DidacticGroup, base: GameSet): GameSet` → `{ id: 'group:' + group.id, name: base.name, region: base.region, criteria: 'Didactic group ' + group.id + ' of ' + base.id, countryIds: group.countryIds }`
  - `EUROPE_GROUPS: GroupList` en `src/data/didacticGroups.ts` con `setId: 'europe-extended'` y los 9 grupos de §7.3, en ese orden e ids `anchors`, `atlantic`, `central`, `nordic`, `east`, `baltic`, `west-balkans`, `south-balkans`, `microstates`.
  - Nombres visibles en i18n: `t.learning.groups[id]` (es: «Anclas», «Atlántico», «Centro», «Nórdicos», «Este», «Bálticos», «Balcanes occidentales», «Balcanes del sur y Mediterráneo oriental», «Microestados»).

- [ ] **Step 1: Write the failing tests**

```ts
// groups.test.ts
it('detects duplicates, missing and extra ids', () => { … });
// didacticGroups.test.ts
it('EUROPE_GROUPS is an exact partition of its GameSet', () => {
  expect(checkPartition(EUROPE_GROUPS, europeExtended)).toEqual({ duplicates: [], missing: [], extra: [] });
});
it('every group has 3 to 6 countries', () => { … });
it('every group has a name in every locale', () => { /* es and en messages */ });
```

- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** los módulos, los textos i18n y `docs/geo/grupos-didacticos.md` (tabla de §7.3, criterio: anclas → vecindad → microestados; partición exacta de `europe-extended`, comprobada por test; ampliación: una `GroupList` por set).
- [ ] **Step 4: Run** tests y `npm run check` — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(learning): add Europe didactic groups`

---

### Task 6: Recomendación de Hoy y generadores de sesión

**Files:**

- Create: `src/core/learning/today.ts`
- Test: `src/core/learning/today.test.ts`

**Interfaces:**

- Consumes: Tasks 1, 2, 4, 5; `createRng`, `sampleWithoutReplacement` (`core/random.ts`).
- Produces:
  - `interface TodayRules { version: number; reviewMin: number; reviewSize: number; maxReviewsPerDay: number; maxNewGroupsPerDay: number; tryMinKnown: number; skillTieOrder: readonly Skill[]; quickModeOrder: readonly ModeId[] }`
  - `TODAY_RULES = { version: 1, reviewMin: 3, reviewSize: 5, maxReviewsPerDay: 10, maxNewGroupsPerDay: 2, tryMinKnown: 10, skillTieOrder: ['location', 'shape', 'capital', 'flag'], quickModeOrder: ['locate', 'flags', 'capitals', 'place'] }`
  - `interface LearningContext { doc: ProgressDoc; items: ReadonlyMap<string, ItemState>; day: number; pools: Readonly<Record<Skill, readonly string[]>>; groups: GroupList }`
  - `type Recommendation = { kind: 'review'; skill: Skill; questions: readonly string[] } | { kind: 'group'; group: DidacticGroup } | { kind: 'try-skill'; skill: Skill } | { kind: 'quick'; mode: ModeId }`
  - `recommend(ctx: LearningContext, rules?: TodayRules): Recommendation` — reglas 1, 2, 3 y 5 de §5.1 (la 4 es del corte 2).
  - `buildReview(ctx: LearningContext, rules?: TodayRules): { skill: Skill; questions: readonly string[] } | null` — §5.2; `null` con menos de `reviewMin` candidatos.
  - `nextGroup(ctx: LearningContext): DidacticGroup | null` — primer grupo con algún país cuyo elemento `location` es nuevo.
  - `groupQuestions(group: DidacticGroup, seed: number): readonly string[]` — permutación con `sampleWithoutReplacement(ids, ids.length, createRng(seed))`.
  - `reviewsAnsweredToday(doc: ProgressDoc, day: number): number` (respuestas en sesiones `review` de hoy) y `groupsStartedToday(doc: ProgressDoc, day: number): number` (sesiones `guided` de hoy con `g` distinto).

Solo cuentan elementos cuya entidad está en `pools[skill]` (Review Focus 5).

- [ ] **Step 1: Write the failing tests**

```ts
it('§4.2: beginner day 2 → review of location [ESP, LUX, BEL, DEU, IRL]', () => {
  // doc from §4.2 day 1 (guided anchors + atlantic with DEU/IRL/BEL later, LUX revealed)
  expect(recommend(ctx)).toEqual({ kind: 'review', skill: 'location', questions: ['ESP', 'LUX', 'BEL', 'DEU', 'IRL'] });
});
it('errors first (revealed before later), then most overdue, then promotable early items', () => { … });
it('no review with fewer than 3 candidates; never fills with new items', () => { … });
it('after 10 review answers today, review is no longer recommended', () => { … });
it('fresh profile → group anchors; after two groups today → no third group', () => { … });
it('§4.3: expert with 7 due flags → review of flag; nothing due and 10 known → try-skill capital', () => { … });
it('otherwise quick game in the least played mode (tie order locate, flags, capitals, place)', () => { … });
it('ignores entities outside the pools', () => { /* 'ZZZ' due item never appears */ });
it('is deterministic for the same context', () => { … });
it('groupQuestions is a permutation stable per seed', () => { … });
```

- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** `today.ts`. Selección y orden exactamente como §5.2 pasos 2–3 (calentamiento = candidato sin error reciente de caja más alta; luego prioridad: revelados, `later`, vencidos por retraso descendente y caja ascendente, adelantables; un candidato sin error de caja ≥ 2 restante va al final); desempates por id de entidad.
- [ ] **Step 4: Run** tests y `npm run check` — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(learning): recommend today's session and build reviews`
- [ ] **Step 6: Revisión independiente** (recomendaciones de Hoy y selección de repasos): un revisor nuevo contrasta `today.ts` con §5.1–5.4 (orden de reglas, límites diarios, selección y orden del repaso, determinismo, entidades fuera del pool). Defectos confirmados → test de regresión + `fix(learning): …`.

---

### Task 7: Partidas con lista explícita y notificación de respuestas

**Files:**

- Create: `src/core/learning/answers.ts`; Test: `src/core/learning/answers.test.ts`
- Modify: `src/core/game/choice.ts`, `flags.ts`, `capitals.ts` (+ sus tests); `src/features/locate/locateGame.ts`, `LocateGame.tsx`; `src/features/place/placeGame.ts`, `PlaceGame.tsx`; `src/features/choice/ChoiceGame.tsx`

**Interfaces:**

- Consumes: `SessionState`, `QuestionResult` (`session.ts`), `ChoiceQuestion`, `AnswerTuple`, `Outcome` (Task 2), `ItemState`, `levelOf`, `itemKey` (Task 4).
- Produces:
  - `outcomeOf(r: QuestionResult): Outcome` — `revealed` → 2; acierto con `wrongAnswers.length > 0` → 1; si no → 0.
  - `answersFromLocate(session: SessionState): readonly AnswerTuple[]` (erróneas = `wrongAnswers` o `0`)
  - `answersFromPlace(session: SessionState): readonly AnswerTuple[]` (erróneas siempre `0`: los ids `drop-n` no son entidades)
  - `answersFromChoice(questions: readonly ChoiceQuestion[], session: SessionState): readonly AnswerTuple[]` (dirección 0 para `*-to-country`, 1 para `country-to-*`; erróneas = ids de opción)
  - `interface LevelChange { entity: string; skill: Skill; from: Level; to: Level }`
  - `levelChanges(before: ReadonlyMap<string, ItemState>, after: ReadonlyMap<string, ItemState>, entities: readonly string[], skill: Skill): readonly LevelChange[]` (solo los que cambian)
  - `confusions(answers: readonly AnswerTuple[]): readonly { entity: string; wrong: string }[]` (primer error de cada respuesta fallada)
  - `createChoiceGameFor(asked: readonly string[], kinds, sourceFor, seed, rules): ChoiceGame` en `choice.ts`; `createChoiceGame` pasa a usar un ayudante común **con el mismo orden de sorteos**.
  - `createFlagsGameFor(questions, set, dataset, data, seed, direction, rules?)` y `createCapitalsGameFor(...)` (el pool de distractores sigue siendo el set completo).
  - `initLocateGame(set, dataset, seed, gameKey, questions?: readonly string[])` e `initPlaceGame(set, dataset, seed, gameKey, rules?, questions?)`: con `questions` → `createSession(questions, seed)`.
  - Props opcionales nuevas: `LocateGame`/`PlaceGame`/`ChoiceGame` `questions?: readonly string[]`; `LocateGame.onAnswer?: (session: SessionState) => void`, `PlaceGame.onAnswer?: (result: PlaceResult) => void`, `ChoiceGame.onAnswer?: (result: ChoiceResult) => void`. Se llaman cada vez que crece `session.results`. Si se pasa `questions`, el componente no comprueba el mínimo de `questionsPerGame`.

- [ ] **Step 1: Write the failing tests**

```ts
// answers.test.ts
it('maps first / later / revealed outcomes', () => { … });
it('place answers never store drop ids', () => { … });
it('choice answers carry direction and option ids', () => {
  // flag-to-country → dir 0; country-to-capital wrong 'cap:BEL' → stored as is
});
it('levelChanges lists only changed items', () => { … });
// choice.test.ts / flags.test.ts / capitals.test.ts
it('createChoiceGame keeps generating the same games for fixed seeds', () => {
  // snapshot of the existing reference seeds per mode and direction, recorded BEFORE the refactor
});
it('createFlagsGameFor asks exactly the given countries in order, distractors from the whole set', () => { … });
// locateGame / placeGame reducers
it('initLocateGame with questions uses them in order', () => { … });
// idempotency of answer reporting (pure part): answersFrom* over the same session twice → equal lists;
// the components call onAnswer from an effect keyed on session.results.length, and App records through
// the idempotent upsert (Task 8), so a repeated callback cannot duplicate an answer.
```

- [ ] **Step 2: Run** — Expected: FAIL. Antes del refactor, guardar las partidas de referencia de las semillas existentes como datos de test (A14).
- [ ] **Step 3: Implement** `answers.ts`, las variantes `*For`, los parámetros `questions` y las props `onAnswer` (un `useEffect` sobre `session.results.length`).
- [ ] **Step 4: Run** `npm run check`, `npm run build` y, con `npm run preview`, `browser:check`, `browser:locate`, `browser:place`, `browser:choice` — Expected: todo PASS, sin cambios de comportamiento.
- [ ] **Step 5: Commit** — `feat(game): accept explicit question lists and report each answer`

---

### Task 8: Almacén local y registro en la app

**Files:**

- Create: `src/platform/progressStore.ts`; Test: `src/platform/progressStore.test.ts`
- Create: `src/features/learning/recording.ts`; Test: `src/features/learning/recording.test.ts`
- Create: `src/features/learning/SaveNotice.tsx`
- Modify: `src/App.tsx`, `src/i18n/messages.es.ts`, `messages.en.ts`

**Interfaces:**

- Consumes: Tasks 2, 3, 7.
- Produces:
  - `interface KeyValueStorage { getItem(key: string): string | null; setItem(key: string, value: string): void }`
  - `PROGRESS_KEY = 'geo-app:progress'`, `SIZE_BUDGET_CHARS = 2_500_000`, `SIZE_WARN_RATIO = 0.7`
  - `type LoadResult = { kind: 'ok' | 'fresh'; doc: ProgressDoc } | { kind: 'unavailable'; doc: ProgressDoc } | { kind: 'invalid'; doc: ProgressDoc; preservedKey: string | null } | { kind: 'newer'; schema: number; doc: ProgressDoc }`
  - `type SaveResult = { kind: 'saved'; doc: ProgressDoc; size: number; nearLimit: boolean } | { kind: 'failed' } | { kind: 'read-only' }`
  - `openProgressStore(storage: KeyValueStorage | null, now: () => number): ProgressStore` con
    - `load(): LoadResult` — sin clave → `fresh` (`emptyProgress()`); ilegible o inválido → copia el texto crudo a `PROGRESS_KEY + ':invalid:' + now()` (`preservedKey`; si la copia falla → `null` y el almacén pasa a **solo lectura**) y devuelve un doc vacío; `newer` → solo lectura; `storage === null` o excepción → `unavailable`.
    - `save(doc: ProgressDoc): SaveResult` — **bloque síncrono**: leer la clave, `mergeProgress(guardado, doc)` si es legible, escribir; devuelve el doc fusionado (la app lo adopta) y el tamaño. Excepción → `failed`; solo lectura → `read-only` sin escribir.
    - `external(raw: string | null): { doc: ProgressDoc; needsRepair: boolean } | null` — para el evento `storage`: parsea el valor nuevo; `null` si es inválido. `needsRepair` = el doc en memoria que se le pase después tiene sesiones o respuestas que faltan en el externo (lo decide `mergeProgress(externo, memoria)` ≠ externo).
  - `recording.ts` (lógica pura de la app, testeable sin React):
    - `interface ActiveSession { readonly meta: SessionMeta }` — creada en el manejador que abre la partida (`newSessionId(() => crypto.getRandomValues(new Uint32Array(1))[0]!)`), guardada en el estado de la pantalla `game`.
    - `recordAnswers(doc: ProgressDoc, active: ActiveSession, answers: readonly AnswerTuple[]): ProgressDoc` → `answers.length === 0 ? doc : upsertSession(doc, { ...active.meta, a: answers }).doc` (idempotente por construcción).
  - En `App.tsx`: estado `progress`, `lastSave: SaveResult | LoadResult['kind']`, `otherTab: boolean`. Al abrir cualquier partida se crea `ActiveSession` con `{ t: Date.now(), z: new Date().getTimezoneOffset(), m, g, s: formatSeed(seed), v: reglas del modo, x, o }`; **reiniciar** crea otra. En cada `onAnswer`: `recordAnswers` + `save`. Listener `storage` (filtrado por `PROGRESS_KEY`): adopta `mergeProgress(memoria, externo)`, marca `otherTab` y, si `needsRepair`, vuelve a guardar. Origen: `link` para partidas abiertas desde URL, `play` desde la pantalla de modos, `today`/`welcome` según la pantalla (Tasks 10–11).
  - `SaveNotice`: aviso persistente si el estado es `failed`, `read-only`, `unavailable` o `invalid` («El progreso no se está guardando en este navegador», o «Hemos guardado aparte una copia ilegible de tu progreso», con acceso a Datos); aviso suave con `nearLimit`; aviso informativo con `otherTab`.

- [ ] **Step 1: Write the failing tests**

```ts
// progressStore.test.ts — fake storage in memory, with a hook to run code between getItem and setItem
it('fresh storage → fresh empty doc', () => { … });
it('saves and loads the same doc', () => { … });
it('preserves an unreadable document under another key and never overwrites it', () => { … });
it('read-only when the unreadable copy cannot be preserved', () => { … });
it('save merges with what another tab saved meanwhile', () => {
  // tabs A and B load the same doc; B saves session y; A saves session x → stored has x and y
});
it('interleaved write: lost session is detected and repaired via the storage event', () => {
  // hook: during A.save, between getItem and setItem, B writes y → after A's write, y is missing;
  // B.external(storedRaw) with B's memory → needsRepair true; B.save → stored has x and y
});
it('setItem throwing → failed; getItem throwing / null storage → unavailable', () => { … });
it('newer schema → read-only, never written', () => { … });
it('reports nearLimit above 70% of the budget', () => { … });
// recording.test.ts
it('recording the same answers twice, or a stale shorter list, changes nothing', () => { … });
it('no session is stored before the first answer', () => { … });
it('a restart is a new session: answers never mix', () => { … });
it('an abandoned game keeps its answered questions', () => { /* 2 answers recorded, no finish → 2 stored */ });
```

- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** el almacén, `recording.ts`, el cableado en `App.tsx` para las partidas libres de los cuatro modos (todavía sin pantallas nuevas), el listener `storage` y `SaveNotice`.
- [ ] **Step 4: Run** `npm run check`, `npm run build`, browser checks existentes. Manual: una partida de cada modo, recargar y comprobar en DevTools que `geo-app:progress` contiene 4 sesiones con exactamente 10 respuestas cada una (sin duplicados, también en `npm run dev`, que usa el modo estricto de React si `main.tsx` lo activa); abandonar a mitad y comprobar que se conservan las respondidas (A4, A5); dos pestañas jugando a la vez → ambas sesiones guardadas y aviso de otra pestaña.
- [ ] **Step 5: Commit** — `feat(learning): persist every answer locally`
- [ ] **Step 6: Revisión independiente** (integración, idempotencia y persistencia): un revisor nuevo revisa Tasks 7–8 contra §11.3–11.5.1 buscando duplicados, pérdidas, escrituras durante el render y promesas de conservación indebidas. Defectos confirmados → test de regresión + `fix(...)`.

---

### Task 9: Relleno por país en el mapa y Atlas mínimo

**Files:**

- Modify: `src/map/MapView.tsx`, `src/map/map.css`, `src/features/map-explorer/MapExplorer.tsx`, `MapExplorer.css`, `src/App.tsx`, i18n
- Create: `src/features/learning/levels.ts`; Test: `src/features/learning/levels.test.ts`

**Interfaces:**

- Consumes: Tasks 1, 4.
- Produces:
  - En `MapView`: `type FillKind = 'tint-1' | 'tint-2' | 'tint-3'`; props opcionales `fills?: ReadonlyMap<string, FillKind>` y `dashed?: ReadonlySet<string>`, dibujados bajo los resaltes (`map__fill--tint-N`, `map__dashed`). El mapa no sabe qué significan.
  - En `features/learning/levels.ts`: `fillOf(level: Level): FillKind | null` (learning → tint-1, known → tint-2, mastered → tint-3, new → null) y `atlasSummary(items: ReadonlyMap<string, ItemState>, pool: readonly string[], skill: Skill, day: number): { levels: ReadonlyMap<string, Level>; review: ReadonlySet<string>; counts: Readonly<Record<Level, number>>; total: number }` (solo entidades del pool).
  - `MapExplorer` acepta `atlas?: ReturnType<typeof atlasSummary>` y, si está, colorea y muestra la leyenda «Ubicación: N dominados · N sabidos · N aprendiendo · N nuevos» (de `counts`; `total` = `pool.length`).

- [ ] **Step 1: Write the failing tests**

```ts
it('atlasSummary counts only pool entities and sums to the pool size', () => {
  // pool europe-extended location (46), items include 'ZZZ' → total 46, sum(counts) 46
});
it('marks needsReview items as review', () => { … });
```

- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** las props del mapa (sin cambiar el comportamiento cuando no se pasan), `levels.ts`, el Atlas (la pantalla `explorer` pasa `atlas` calculado con `deriveItems` y `skillPool('location', DEFAULT_GAME_SET, …)` y el día actual) y los textos. Rampa de un solo tono con tres intensidades; contorno discontinuo para «para repasar» (no depender solo del color).
- [ ] **Step 4: Run** `npm run check`, `npm run build`, `browser:check`, `browser:seams`, `browser:perf` (sin regresión de fps con relleno) — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(atlas): colour the map by location mastery`

---

### Task 10: Bienvenida, Hoy, Presentación y Resumen de aprendizaje

**Files:**

- Create: `src/features/learning/Welcome.tsx`, `Today.tsx`, `GroupIntro.tsx`, `LearningSummary.tsx`, `LearningLine.tsx`, `Learning.css`
- Modify: `src/App.tsx`, `src/features/locate/LocateResults.tsx`, `src/features/place/PlaceResults.tsx`, `src/features/choice/ChoiceResults.tsx`, `src/features/home/Home.tsx` (vuelta a Hoy), i18n

**Interfaces:**

- Consumes: Tasks 4–9.
- Produces:
  - Pantallas nuevas en `Screen` de `App.tsx`: `{ name: 'welcome' }`, `{ name: 'today' }`, `{ name: 'intro'; groupId: string; origin: SessionOrigin }`, `{ name: 'learning-summary'; sessionId: string; skill: Skill; before: ReadonlyMap<string, ItemState> }`. La pantalla `game` gana `plan?: { questions: readonly string[]; context: SessionContext; origin: SessionOrigin; groupId?: string }`.
  - Pantalla inicial: si hay `mode` en la URL → la partida, como ahora (origen `link`); si no y `load()` devolvió `fresh`, o `ok` con 0 sesiones → `welcome`; en otro caso → `today`.
  - `Welcome`: «Empezar» → `intro` del primer grupo (`origin: 'welcome'`); «Ya sé geografía: ponme a prueba» → partida libre Locate del set por defecto, origen `welcome`.
  - `GroupIntro({ dataset, group, onDone, onSkip })`: un país cada vez (encuadre con `focusRequest`, resalte `selected`, nombre); avanza con «Siguiente», tocando el país resaltado o Enter; «Saltar» siempre visible; **sin temporizador**. Al terminar → `game` Locate con `set = groupGameSet(group, DEFAULT_GAME_SET)`, `plan.questions = groupQuestions(group, seed)`, `context: 'guided'`.
  - `Today({ recommendation, onPlay, onAtlas, onFreePlay, onData })`: una tarjeta con la frase de la recomendación (textos i18n por `kind`: repaso «Comprueba lo que viste — N países/banderas/capitales/siluetas · 1 min», grupo «Conoce {grupo}: N países · ~2 min», probar habilidad, partida rápida) y un botón; enlaces «Mi atlas», «Jugar libre», «Copia de seguridad». Sin contadores de pendientes.
  - Repaso: `game` del modo de la habilidad con `plan.questions` = `buildReview(...).questions`, `context: 'review'`, origen `today`, set por defecto; Banderas/Capitales en `mix`.
  - `LearningSummary`: tras sesiones `guided` y `review` (en lugar de los resultados de partida): lista de `levelChanges` («4 países pasan a Sabido…»), «vuelve mañana» para los fallados, línea de `confusions` («Lo confundiste con Bélgica»), mapa con `fills` de las entidades de la sesión; botones «Siguiente grupo» (si `recommend` devuelve `group`) o «Seguir» con la nueva recomendación, e «Ir a Hoy».
  - `LearningLine({ changes })`: una línea bajo el resumen de los resultados de partidas libres («3 pasan a Sabido · 1 por comprobar»); prop opcional `learningLine?: ReactNode` en los tres `*Results`.
  - «Jugar libre» abre la pantalla de modos actual (`Home`), cuyo botón de volver lleva a Hoy; «Explorar el mapa» abre el Atlas.

- [ ] **Step 1: Write the failing tests** para la lógica pura nueva que haya quedado en `features/learning` (texto de la recomendación por `kind` con conteos, elección de la pantalla inicial):

```ts
it('initial screen: link → game; fresh or no sessions → welcome; otherwise today', () => { … });
it('recommendation copy uses the skill noun and count', () => { … });
```

- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** las pantallas, el enrutado y los textos (es y en).
- [ ] **Step 4: Run** `npm run check`, `npm run build`, browser checks existentes; verificación manual en escritorio y móvil (Safari iOS si es posible): A1, A2, A3, A7 de §12.2; la presentación no avanza sola; tocar fuera del grupo en la práctica muestra el aviso y no cuenta.
- [ ] **Step 5: Commit** — `feat(learning): add welcome, today, guided sessions and learning summary`

---

### Task 11: Datos: exportar, importar y estado del guardado

**Files:**

- Create: `src/platform/files.ts`, `src/features/learning/DataScreen.tsx`
- Modify: `src/App.tsx`, i18n

**Interfaces:**

- Consumes: Tasks 2, 3, 8.
- Produces:
  - `downloadText(filename: string, text: string): void` (Blob + enlace temporal; sin APIs exclusivas de Chromium).
  - Importar: si `file.size > PROGRESS_LIMITS.maxChars * 4` (bytes UTF-8 máximos posibles) se rechaza **sin leerlo**; si no, `File.text()` y `parseProgress` (que vuelve a comprobar `maxChars` y todos los límites).
  - Pantalla `{ name: 'data' }`: texto fijo «Tu progreso se guarda en este navegador. Los navegadores pueden borrarlo; haz una copia de vez en cuando.» (nunca «para siempre» ni «protegido»); estado del último guardado (`SaveResult`) y tamaño relativo al presupuesto; botón **Exportar** → `geo-progreso-YYYY-MM-DD.json` con `serializeProgress`; **Importar** (`<input type="file" accept="application/json,.json">`, `File.text()`) → `parseProgress` → `invalid`/`newer` muestran el mensaje y no tocan nada; `ok` → `mergeProgress(progress, incoming)`, se guarda y se muestra el informe («N sesiones añadidas, N completadas, N conflictos») y el antes/después de los totales de ubicación.

- [ ] **Step 1: Write the failing test** de la lógica pura del informe de importación si queda fuera de `merge.ts` (p. ej. `importSummary(before, after)`); si no queda lógica nueva, este paso se omite y se justifica en el informe de la tarea.
- [ ] **Step 2: Implement** `files.ts` y `DataScreen`.
- [ ] **Step 3: Run** `npm run check`, `npm run build`; manual: exportar, borrar el almacenamiento del sitio, importar → mismo Atlas (A12); importar el mismo archivo dos veces → «0 sesiones añadidas»; importar un archivo con `{"schema":2}` y otro con texto basura → mensaje, progreso intacto (Review Focus 4); en Safari iOS, que la exportación llegue a Archivos.
- [ ] **Step 4: Commit** — `feat(learning): export and import progress`

---

### Task 12: Comprobaciones de navegador del recorrido

**Files:**

- Create: `scripts/browser/atlas.mjs`
- Modify: `package.json` (script `browser:atlas`), `scripts/browser/README.md`

**Interfaces:**

- Consumes: la app construida (`npm run build && npm run preview`); ayudantes de `scripts/browser/cdp.mjs` y el patrón de `locate.mjs` (clic sobre un país por su `labelPoint`).

Comprobaciones (cada una `PASS`/`FAIL`, como los demás scripts):

1. Perfil limpio → Bienvenida visible (A1).
2. URL `?mode=locate&set=europe-extended&seed=1x9k2q` con perfil limpio → partida, sin Bienvenida (A1).
3. «Empezar» → presentación; tras 5 s sin interacción sigue en el primer país (no avanza sola); «Siguiente» y Enter avanzan; «Saltar» lleva a la práctica (A2).
4. Práctica: la pregunta es un país del grupo «Anclas»; tocar Portugal muestra el aviso y no cuenta intento; responder las 5 → Resumen de aprendizaje con 5 países (A2, A3).
5. Recarga → Hoy (no Bienvenida); `localStorage['geo-app:progress']` es válido y tiene una sesión `guided` con 5 respuestas (A4).
6. Abandonar una partida libre tras 2 respuestas y recargar → la sesión guardada tiene 2 respuestas (A5).
7. `localStorage.setItem` sustituido por una función que lanza → la partida sigue y aparece el aviso de que no se guarda (A13).
8. Una partida libre completa de Banderas deja exactamente 10 respuestas en el registro (sin duplicados por renders o callbacks).
9. Viewport de móvil (390×844, táctil): Bienvenida, presentación y Hoy sin desbordamiento horizontal; botones principales ≥ 44 px de alto; foco visible al navegar con teclado y botones con nombre accesible.
10. Sin errores de consola en todo el recorrido.

- [ ] **Step 1: Write** `atlas.mjs` con las 8 comprobaciones.
- [ ] **Step 2: Run** `npm run build`, `npm run preview` (otra terminal), `npm run browser:atlas` — Expected: todas PASS; y todos los `browser:*` existentes PASS.
- [ ] **Step 3: Run** `npm run check` — Expected: PASS. Actualizar la sección «Estado» de este plan con los resultados.
- [ ] **Step 4: Commit** — `test(learning): add browser checks for the Atlas cut 1 journey`

---

### Task 13 (PD5, incluida): Resumen de validación

**Files:**

- Create: `scripts/validation/summarize.ts`, `scripts/validation/README.md`

**Interfaces:**

- Consumes: `parseProgress`, `deriveItems`, `localDay` (Tasks 1, 2, 4) importados directamente (Node 24 ejecuta TS).
- Produces: `node scripts/validation/summarize.ts <archivo.json>...` imprime por archivo, en tres bloques separados (§12.3):
  1. **Empezar:** ¿hay una primera sesión `guided` u origen `welcome` completa? ¿Cuántas respuestas tiene?
  2. **Aprender:** para cada elemento visto un día y re-preguntado otro día posterior, % `first` en la primera re-pregunta, más el número de elementos medidos (con la advertencia «muestra pequeña, descriptivo»).
  3. **Volver:** días distintos con sesiones, sesiones por origen (`today`, `play`, `link`, `welcome`).
  - Sin agregar actividad y aprendizaje en un mismo número.

- [ ] **Step 1: Write** el script y un test mínimo de su función de cálculo del eje 2 si se separa a un módulo; si no, ejecutar sobre un archivo de ejemplo generado con la app.
- [ ] **Step 2: Run** sobre un archivo exportado real — Expected: los tres bloques con valores coherentes.
- [ ] **Step 3: Commit** — `chore(validation): summarise exported progress files`

---

## Fuera de este plan (corte 2 y posteriores)

Desafío diario (§9, definido), récords, Perfil, pestañas, Atlas completo y ficha de país, capas guiadas de capitales/banderas, `persist()` y avisos de instalación/importación, hitos, formatos arcade, sesiones mixtas, repetición dentro de la sesión, retos con puntuación y compactación del registro.

## Verificación final

- `npm run check`, `npm run build`, todos los `browser:*` (incluido `browser:atlas`).
- Criterios A1–A15 de §12.2 revisados uno a uno, anotando en «Estado» cómo se verificó cada uno.
- Prueba manual en Safari iOS (pestaña y web instalada): recorrido A1–A5 y exportar/importar entre ambos almacenes.
