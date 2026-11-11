# S6 — Rutas, primer corte (Sección 1 de Europa) — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un usuario aprende la Sección 1 de Europa (Anclas, Atlántico, Centro) por una ruta de lecciones mixtas con desafío de unidad y examen de sección, puede practicar cada habilidad por separado, y todo ello comparte un único registro de progreso con Arcade.

**Architecture:** Vertical nueva de lecciones (`src/core/lesson/`, `src/features/lesson|path|practice|shell|profile/`) junto a los cuatro modos, que no se reescriben. El registro pasa a esquema 2 de forma aditiva (sesiones `mixed` con formato y marca de repetición por respuesta); el dominio se deriva por respuesta con la política «primera respuesta independiente del día»; el estado de la ruta se deriva del propio registro. Las preguntas de opción múltiple se generan llamando a los generadores existentes, sin modificarlos.

**Tech Stack:** React 19, Vite, TypeScript ~6.0, Vitest (entorno `node`), Node ≥ 24. Sin dependencias nuevas.

**Spec:** `docs/superpowers/specs/2026-11-10-s6-rutas-diseno-tecnico.md` («DT §N»). Contexto de producto: `docs/superpowers/specs/2026-11-10-s6-rutas-propuesta-producto.md`. Leer DT §3–§8 y §11 antes de empezar.

## Estado

**En ejecución** (2026-11-10). Diseño aprobado con los ajustes de DT §13, que prevalecen sobre este plan: formatos `fm` y `km` dentro; las prácticas presentan lo nuevo; revisiones independientes tras A1 (esquema y migración), tras A2 (dominio), al final de B, de C y de la rama.

**Fases A–D técnicas terminadas** (2026-11-11), en `feat/s6-rutas` (21 commits locales sobre `7118c92`; sin push, sin merge, `main` intacto). Pendiente de decisión del usuario: integrar o no.

- **Tests:** `npm run check` 1141/1141; `npm run build` correcto.
- **Navegador (build actual):** check 36, locate 34, place 31, choice 99, seams 9, atlas 25 (adaptado: Hoy → Aprender), path 48 (nuevo). Sin errores de consola.
- **Revisiones independientes:** esquema y dominio (1 importante), fase B (1 importante + 2 menores elevadas + 1 defecto de maquetación), fase C (2 importantes + 1 menor elevada), rama completa (1 crítica + 1 menor elevada). Todas corregidas con test de regresión; menores aplazadas en el registro de ejecución.
- **Rendimiento y tamaño:** `docs/perf/2026-11-11-s6-lecciones.md`. Sin bloqueos entre ejercicios; abrir una lección, una tarea de 96–114 ms con CPU ×4; pan/zoom en lección 0,3–0,7 % de descartados (**umbral 0,2 % no cumplido**, causa sin aislar). JS principal +11,3 KB gzip.
- **Migración:** ensayo automático (`migration.rehearsal.test.ts`) con documentos del esquema 1 generados; no había archivos reales exportados del corte 1.
- **Desviaciones principales:** `UnitEnd` integrado en `LessonEnd`; prácticas de ubicación, bandera y capital con el motor de lecciones (Formas sigue en Place clásico); el repaso incluye un bloque de Colocar (3 países) para que las formas se repasen; prácticas con como mucho 3 países nuevos (DT §7), sin rellenar hasta 10; `buildReview`/`reviewCandidates` retirados con Hoy; comprobaciones de Hoy de `browser:atlas` retiradas.
- **Limitaciones conocidas:** la copia `v1-backup` solo se escribe (restaurarla es manual) y no se reemplaza si ya existe; un documento del esquema 1 demasiado grande para copiarlo no se puede guardar; una versión que solo conoce el esquema 1 no importa archivos del esquema 2; una lección interrumpida no se reanuda (las respuestas se conservan y la lección empieza de nuevo).
- **Pasada de estabilización (2026-11-11):** recuperación ante errores de pantalla (`ScreenBoundary`), mapa de la práctica por habilidad, una sola regla de aprobación (`challengeScore`), nombres accesibles únicos en la ruta, aviso claro al salir de una lección y test de lección interrumpida; contorno de 1 px en los resaltados de las lecciones (perfil y A/B en `docs/perf/2026-11-11-s6-lecciones.md`). Revisión independiente: 2 importantes y 4 menores, corregidas. Validación con el código final (`26715a7`): `npm run check` 1147, build correcto, compatibilidad con el esquema 1 + semillas + enlaces 34, check 36, locate 34, place 31, choice 99, seams 9, atlas 32, path 50. **Excepción:** el umbral de pan/zoom en lecciones (≤ 0,2 % de fotogramas perdidos) sigue sin cumplirse; no se toca más el motor del mapa en este corte.
- **Pendiente del usuario:** Safari en iPhone (C11) y validación con 5–6 personas (D2), según `docs/superpowers/specs/2026-11-11-s6-rutas-validacion.md`.

## Global Constraints

- Rama `feat/s6-rutas`, creada desde `feat/s6-atlas`. **No tocar `main`. Nunca push, merge ni despliegue.**
- Sin dependencias nuevas (ni de desarrollo). Sin cambios en `data-pipeline/`.
- **No modificar:** `src/core/game/session.ts`, `locate.ts`, `place.ts`, `placement.ts`, `gameSet.ts`, `choice.ts`, `flags.ts`, `capitals.ts`, `nearest.ts`, `src/core/random.ts`, `src/core/seed.ts`, `src/data/gameSets.ts`, `flagSimilarity.ts`, `capitalConfusions.ts`, `src/features/game/launch.ts`, `share.ts`. `src/core/game/seedRegression.test.ts` debe pasar **sin editarse** en todas las tareas.
- `src/core` sin React, DOM, `window`, `localStorage` ni capas superiores. Funciones puras, tipos explícitos, sin `any`, sin enums, imports relativos con extensión. `core` no lee la hora ni genera aleatoriedad: recibe `day`, `t`/`z`, semillas o `randomUint32`.
- Valores fijados por el DT: tabla de formatos de DT §4.3; reglas R1–R6 de DT §4.2; forma del esquema 2 de DT §5.1; clave de copia `geo-app:progress:v1-backup`; umbral de desafío y examen 0,8; examen de 24 preguntas (8 por habilidad); 3 preguntas de unidades anteriores en el desafío; práctica de 10 preguntas con 3 nuevas como máximo; `MASTERY_RULES.version = 2`; `LESSON_RULES.version = 1`.
- El motor de lecciones es una unión cerrada de cinco tipos de ejercicio (DT §6.1). Sin registro de tipos, plugins ni plantillas declarativas.
- Totales y elegibilidad siempre vía `skillPool`.
- Textos en `src/i18n/messages.es.ts` y `messages.en.ts` (tipo `Messages` completo), sin concordancia con el nombre del país. Nunca prometer conservación garantizada del progreso.
- Objetivos táctiles ≥ 44 px; Pointer Events; nada exclusivo de Chromium; `prefers-reduced-motion` respetado.
- Al final de **cada** tarea: `npm run check`. En tareas de interfaz además `npm run build` y, con `npm run preview` activo, `browser:check`, `browser:locate`, `browser:place`, `browser:choice`.
- **Commits:** uno local por tarea (Conventional Commits, inglés, trailer `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`), **solo si el usuario autoriza P3**. Los defectos confirmados en revisión se corrigen con test de regresión y commit `fix(...)`.

## Review Focus

1. **Lección interrumpida** (pestaña cerrada, recarga o medianoche a mitad): las respuestas dadas se conservan, el nodo no queda completado, y repetir la lección no cuenta dos veces el mismo día → Task A2, A5, B3.
2. **Doble toque o temporizador tardío** en la franja de respuesta: nunca se registra dos veces ni se salta un ejercicio → Task A3, B3.
3. **Documento editado a mano o de otra versión:** esquema 1 con sesiones `mixed`, formato desconocido, `n`/`q` en una sesión clásica, `q` menor que las respuestas → se rechaza entero y el progreso local no cambia → Task A1.
4. **Dos pestañas o dos dispositivos** completan el mismo nodo, o uno tiene la app antigua abierta: fusión sin conflicto, nodo completado, la app antigua pasa a solo lectura → Task A1, A5.
5. **Menos países vistos de los que piden las opciones** (primera lección, usuario que salta, país no elegible para una habilidad): la plantilla nunca lanza una excepción; reduce opciones u omite el ejercicio → Task A4, B1.

---

## Mapa de archivos

| Archivo                                                     | Responsabilidad                                                                                               |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `src/core/learning/formats.ts` (nuevo)                      | `Format`, `Strength`, tabla `FORMATS`                                                                         |
| `src/core/learning/progress.ts`                             | Esquema 2: tipos, validación, lectura del esquema 1, serialización                                            |
| `src/core/learning/merge.ts`                                | `canonical` y fusión con sesiones de lección                                                                  |
| `src/core/learning/evidence.ts` (nuevo)                     | Sesión → evidencias por respuesta                                                                             |
| `src/core/learning/mastery.ts`                              | Política de conteo v2                                                                                         |
| `src/core/learning/practice.ts` (nuevo)                     | Selección de preguntas de una práctica                                                                        |
| `src/core/learning/today.ts`, `validation.ts`, `answers.ts` | Adaptación a sesiones de lección; retirada de `recommend` (C4)                                                |
| `src/core/lesson/exercise.ts` (nuevo)                       | Unión `Exercise`, respuestas planificadas                                                                     |
| `src/core/lesson/lesson.ts` (nuevo)                         | Estado de una lección: cola, reencolado, fin                                                                  |
| `src/core/lesson/options.ts` (nuevo)                        | Ejercicios de opción múltiple sobre los generadores existentes                                                |
| `src/core/lesson/path.ts` (nuevo)                           | Nodos de la ruta, `LESSON_RULES`, estado derivado                                                             |
| `src/core/lesson/templates.ts` (nuevo)                      | Nodo → lista de ejercicios                                                                                    |
| `src/data/paths.ts` (nuevo)                                 | Ruta de Europa (Sección 1)                                                                                    |
| `src/platform/progressStore.ts`                             | Copia de seguridad del esquema 1                                                                              |
| `src/platform/sound.ts` (nuevo)                             | Tonos con Web Audio y ajuste de silencio                                                                      |
| `src/features/choice/ChoiceQuestionView.tsx` (nuevo)        | Dibujo de una pregunta, extraído de `ChoiceGame.tsx`                                                          |
| `src/features/place/PlaceGame.tsx`                          | Propiedad `embedded`                                                                                          |
| `src/features/lesson/` (nuevo)                              | `lessonView.ts`, `LessonPlayer.tsx`, paneles, `matchState.ts`, `MatchBoard.tsx`, `recording.ts`, `Lesson.css` |
| `src/features/path/` (nuevo)                                | `PathScreen.tsx`, `SkillChips.tsx`, `LessonEnd.tsx`, `UnitEnd.tsx`, `pathView.ts`, `Path.css`                 |
| `src/features/practice/PracticeScreen.tsx` (nuevo)          | Página de una práctica                                                                                        |
| `src/features/shell/TabBar.tsx` (nuevo)                     | Pestañas                                                                                                      |
| `src/features/profile/Profile.tsx` (nuevo)                  | Sellos, mapa de dominio con lentes, acceso a Datos                                                            |
| `src/App.tsx`                                               | Enrutado de pantallas nuevas; retirada de Hoy                                                                 |
| `scripts/browser/path.mjs` (nuevo)                          | Recorrido de la ruta en Chromium headless                                                                     |

---

# Fase A — Motor de lecciones, progreso de nodos y migración

Sin cambios visibles en la app. Al terminar, todo lo existente funciona igual sobre el esquema 2.

### Task A0: Rama y huellas de referencia

**Files:**

- Create: `src/core/learning/compat.test.ts`

**Interfaces:**

- Produces: tres huellas fijadas con el código **actual**, que las tareas A1 y A2 no pueden alterar.

- [ ] **Step 1:** `git switch -c feat/s6-rutas feat/s6-atlas`.
- [ ] **Step 2: Escribir `compat.test.ts`** con un generador determinista (LCG local, semilla fija) de 200 documentos del esquema 1: 1–30 sesiones, los cuatro modos, contextos `review` y `free`, 1–10 respuestas, días repartidos en 40 días, resultados 0/1/2. Un segundo conjunto de 200 añade sesiones `locate` + `guided`.

```ts
it('classic documents: canonical merge output is unchanged', () => {
  // fnv1a32(JSON.stringify(docs.map((d) => mergeProgress(d, d).doc.sessions))) === '<huella>'
});
it('conflict copy ids of classic sessions are unchanged', () => {
  // fnv1a32 de conflictCopyId() sobre todas las sesiones === '<huella>'
});
it('documents without assisted answers: derived items are unchanged', () => {
  // fnv1a32(JSON.stringify(docs.map((d) => [...deriveItems(d)]))) === '<huella>'   (conjunto sin guided)
});
```

- [ ] **Step 3:** Ejecutar una vez imprimiendo las huellas, fijarlas en el test y volver a ejecutar: `npx vitest run src/core/learning/compat.test.ts` — Expected: PASS.
- [ ] **Step 4: Commit** — `test(learning): pin schema 1 fingerprints before schema 2`

### Task A1: Registro en esquema 2

**Files:**

- Create: `src/core/learning/formats.ts`, `src/core/learning/formats.test.ts`
- Modify: `src/core/learning/progress.ts`, `progress.test.ts`, `merge.ts`, `merge.test.ts`, `mastery.ts` (solo reexportar `Strength`), `src/platform/progressStore.ts`, `progressStore.test.ts`
- Modify (solo tipos, sin cambio de comportamiento): `today.ts`, `validation.ts`, `answers.ts`, `src/features/learning/recording.ts`, `useProgress.ts`, `src/App.tsx`

**Interfaces:**

- Produces (`formats.ts`):
  - `type Strength = 'weak' | 'medium' | 'strong'`
  - `type Format = 'th' | 'tf' | 'mn' | 'mn2' | 'fc' | 'fc2' | 'cf' | 'cf2' | 'kc' | 'kc2' | 'ck' | 'ck2' | 'mf' | 'mk' | 'pl'`
  - `interface FormatInfo { readonly skill: Skill; readonly direction?: 0 | 1; readonly assisted: boolean; readonly strength: Strength }`
  - `FORMATS: Readonly<Record<Format, FormatInfo>>` — valores de DT §4.3.
  - `isFormat(v: unknown): v is Format`
- Produces (`progress.ts`):
  - `type SessionMode = ModeId | 'mixed'`
  - `type SessionContext = 'guided' | 'review' | 'free' | 'daily' | 'daily-practice' | 'practice' | 'lesson' | 'challenge' | 'fix'`
  - `type SessionOrigin = 'welcome' | 'today' | 'play' | 'link' | 'skill' | 'path'`
  - `type LessonAnswer = readonly [entity: string, outcome: Outcome, wrong: readonly string[] | 0, format: Format, retry: 0 | 1]`
  - `interface ClassicMeta` (la `SessionMeta` actual con `m: ModeId`) e `interface LessonMeta` (igual con `m: 'mixed'`, `n: string`, `q: number`); `type SessionMeta = ClassicMeta | LessonMeta`
  - `type ClassicSession = ClassicMeta & { readonly a: readonly AnswerTuple[] }`, `type LessonSession = LessonMeta & { readonly a: readonly LessonAnswer[] }`, `type SessionRecord = ClassicSession | LessonSession`
  - `isLessonSession(s: SessionMeta): s is LessonMeta` (y su sobrecarga para `SessionRecord`)
  - `interface ProgressDoc { readonly schema: 2; readonly sessions: readonly SessionRecord[] }`, `CURRENT_SCHEMA = 2`
  - `ParseResult` de tipo `ok` añade `readonly from: 1 | 2`
- Produces (`progressStore.ts`): `V1_BACKUP_KEY = 'geo-app:progress:v1-backup'`

Notas que las firmas no fijan:

- Validez cruzada: `m === 'mixed'` ⇔ `x ∈ {lesson, challenge, fix}` ⇔ tiene `n` y `q` ⇔ respuestas de 5 elementos. `practice` y `skill` solo con modos clásicos; `path` solo con `mixed`. `q ≥ ` número de respuestas con `retry = 0`. En una respuesta de lección, `wrong ≠ 0` exige `outcome ≠ 0`, como hoy.
- `parseProgress` con `schema: 1` exige que **todas** las sesiones sean válidas según el esquema 1 (modos, contextos y orígenes antiguos, sin `n`/`q`); devuelve `from: 1`. Con `schema: 2`, `from: 2`. Superior → `newer`.
- `normalizeSession`: orden `i t z m g s v x o n q a`; las clásicas, sin `n` ni `q`.
- `canonical()` en `merge.ts`: mismo array que hoy para las clásicas; las de lección añaden `n` y `q` **al final**. `sameMeta` compara `n` y `q`.
- `progressStore.save`: si el texto almacenado se lee como `from: 1` y `V1_BACKUP_KEY` no existe, `setItem(V1_BACKUP_KEY, raw)` **antes** de escribir; si lanza, no se escribe y devuelve `failed/write`.
- Los consumidores que hacen `skillOfMode(session.m)` se limitan en esta tarea a ignorar las sesiones `mixed` (`isLessonSession`); A2 los completa.

- [ ] **Step 1: Write the failing tests**

```ts
// progress.test.ts
it('a schema 1 document parses as schema 2 with the same sessions (from: 1)', () => { … });
it('schema 1 → serialize → parse gives from: 2 and identical sessions', () => { … });
it('a schema 1 document containing a mixed session is invalid', () => { … });
it('a schema 1 document with context "practice" or origin "path" is invalid', () => { … });
it('accepts a lesson session: m mixed, x lesson, n "eu.anchors.1", q 9, 5-tuples', () => { … });
it.each([
  ['unknown format', …], ['retry 2', …], ['n on a classic session', …], ['mixed without q', …],
  ['q = 0', …], ['q below the number of first-pass answers', …], ['x lesson with m locate', …],
  ['x practice with m mixed', …], ['4-tuple in a mixed session', …], ['node id with spaces', …],
])('rejects %s', …);
it('schema 3 is "newer"', () => { … });
it('normalizeSession orders keys i t z m g s v x o n q a', () => { … });
// merge.test.ts
it('two lesson sessions of the same node with different ids both survive', () => { … });
it('same id, different n → conflict copy', () => { … });
it('merge of lesson sessions is idempotent, commutative and associative', () => { … });
// progressStore.test.ts
it('first save over a schema 1 text copies it to geo-app:progress:v1-backup, once', () => { … });
it('if the backup cannot be written, nothing is overwritten', () => { … });
it('no backup is written when the stored text is already schema 2', () => { … });
```

- [ ] **Step 2: Run** `npx vitest run src/core/learning src/platform` — Expected: FAIL (tests nuevos).
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run check` — Expected: PASS, incluidas las tres huellas de A0 y `seedRegression.test.ts`.
- [ ] **Step 5: Commit** — `feat(learning): progress schema 2 with lesson sessions`

### Task A2: Evidencia por respuesta y política de dominio v2

**Files:**

- Create: `src/core/learning/evidence.ts`, `evidence.test.ts`
- Modify: `src/core/learning/mastery.ts`, `mastery.test.ts`, `today.ts`, `validation.ts`

**Interfaces:**

- Consumes: `FORMATS`, `Strength`, `SessionRecord`, `isLessonSession` (A1).
- Produces (`evidence.ts`):
  - `interface Evidence { readonly entity: string; readonly skill: Skill; readonly outcome: Outcome; readonly strength: Strength; readonly direction?: 0 | 1; readonly assisted: boolean }`
  - `sessionEvidence(session: SessionRecord): readonly Evidence[]` — clásica: `skillOfMode`, `strengthOf(m, x)`, `assisted = strength === 'weak'`; lección: `FORMATS[format]`, y con `retry = 1` → `assisted: true`, `strength: 'weak'`.
- Produces (`mastery.ts`): `MASTERY_RULES.version = 2`; `strengthOf(mode: ModeId, context: SessionContext)` trata `practice` como `free`; `deriveItems` con la misma firma.

Algoritmo de conteo (DT §4.2), por elemento y día local, con dos marcas `decided` y `tainted`:

```
crear (no existe el elemento): foldAnswer(undefined, respuesta, true); si no es asistida → decided
si existe:
  cuenta = !asistida && !decided && (fallo || !tainted)
  foldAnswer(item, respuesta, cuenta); si cuenta → decided
en todo caso: si fallo → tainted
```

- [ ] **Step 1: Write the failing tests** (un `it` por fila de DT §4.4, con los valores de la columna N1, más las propiedades)

```ts
it('E1 new: assisted right then independent right → box 1', () => { … });
it('E2 new: assisted wrong, retry right, independent right → box 1, recent error', () => { … });
it('E3 known and due: assisted wrong then independent right → no promotion, no toCheck', () => { … });
it('E4 known and due: independent right then wrong → promoted once, lapse ignored', () => { … });
it('E5 known: independent wrong, retry right, three more right → toCheck only', () => { … });
it('E6 first ever, strong and right → box 2', () => { … });
it('E7 first ever, medium and right → box 1', () => { … });
it('E8 toCheck: assisted right then independent right → mark cleared', () => { … });
it('E9 toCheck: assisted right only → mark and recent error kept', () => { … });
it('E10 retries alone never change the item', () => { … });
it('E11 known: assisted right then independent wrong → toCheck', () => { … });
it('E12 known, gap not met: five independent right answers → unchanged', () => { … });
it('E13/E14 a later attempt or a restart never erases the first failure', () => { … });
it('a lesson retry (retry = 1) is assisted whatever its format', () => { … });
it('"pl" inside a lesson is medium; place in a free game stays strong', () => { … });
it('I1 at most one promotion per item and day (2 000 random histories)', () => { … });
it('I2 no promotion on a day with an earlier failure of the item', () => { … });
it('I3 answers after the counted one never raise the box', () => { … });
it('the same lesson done twice on one day counts once', () => { … }); // Review Focus 1
it('a lesson that crosses midnight: answers fall on the day of the session start (t, z)', () => { … });
```

- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** `evidence.ts`; reescribir el bucle de `deriveItems` con `sessionEvidence` y el algoritmo anterior; en `today.ts` y `validation.ts` sustituir `skillOfMode(s.m)` por `sessionEvidence`.
- [ ] **Step 4: Run** `npm run check` — Expected: PASS. La huella «documents without assisted answers» de A0 **no cambia** (I4). Los tests existentes de `mastery.test.ts` que cambien de resultado deben corresponder a E8, E9 o E11; se actualizan uno a uno citando el caso.
- [ ] **Step 5: Commit** — `feat(learning): per-answer evidence and first-independent counting`

### Task A3: Estado de una lección

**Files:**

- Create: `src/core/lesson/exercise.ts`, `src/core/lesson/lesson.ts`, `src/core/lesson/lesson.test.ts`

**Interfaces:**

- Consumes: `Format`, `LessonAnswer`, `Outcome`.
- Produces (`exercise.ts`):
  - `type ChoiceFormat = 'mn' | 'mn2' | 'fc' | 'fc2' | 'cf' | 'cf2' | 'kc' | 'kc2' | 'ck' | 'ck2'`
  - `type Exercise =`
    - `{ readonly kind: 'present'; readonly entities: readonly string[]; readonly show: 'location' | 'flag' | 'capital' }`
    - `{ readonly kind: 'tap'; readonly entity: string; readonly candidates: readonly string[] | null; readonly format: 'th' | 'tf' }`
    - `{ readonly kind: 'choice'; readonly entity: string; readonly format: ChoiceFormat; readonly options: readonly string[]; readonly correctId: string }`
    - `{ readonly kind: 'match'; readonly entities: readonly string[]; readonly format: 'mf' | 'mk' }`
    - `{ readonly kind: 'place'; readonly entities: readonly string[] }`
  - `plannedAnswers(exercises: readonly Exercise[]): number` — present 0; tap y choice 1; match y place, uno por país.
- Produces (`lesson.ts`):
  - `interface Reply { readonly entity: string; readonly outcome: Outcome; readonly wrong: readonly string[] }`
  - `interface Queued { readonly exercise: Exercise; readonly retry: boolean }`
  - `interface LessonState { readonly queue: readonly Queued[]; readonly requeue: boolean; readonly planned: number; readonly step: number; readonly answers: readonly LessonAnswer[]; readonly phase: 'active' | 'feedback' | 'finished'; readonly lastCorrect: boolean | null }`
  - `createLesson(exercises: readonly Exercise[], requeue: boolean): LessonState` — lanza si no hay ninguna respuesta planificada.
  - `currentExercise(s: LessonState): Queued | null`
  - `replyTo(s: LessonState, step: number, replies: readonly Reply[]): LessonState` — solo actúa en `active` y con `step === s.step`; añade las respuestas con el formato del ejercicio y `retry`; pasa a `feedback`.
  - `advance(s: LessonState, step: number): LessonState` — solo en `feedback` (o `active` sobre un `present`) y con `step === s.step`; retira el ejercicio, incrementa `step`; si era `tap`/`choice` fallado y `requeue`, lo añade al final con `retry: true`; cola vacía → `finished`.
  - `lessonProgress(s: LessonState): { readonly closed: number; readonly planned: number }`

- [ ] **Step 1: Write the failing tests**

```ts
it('a right answer closes the exercise; the lesson finishes when the queue is empty', () => { … });
it('a wrong tap is recorded with outcome 2 and comes back last, flagged as retry', () => { … });
it('a retry answered wrong is requeued again; answered right, it closes', () => { … });
it('with requeue = false (challenge) nothing comes back', () => { … });
it('match records one answer per entity (0 or 2) and is never requeued', () => { … });
it('place records one answer per entity with outcome 0, 1 or 2 and format "pl"', () => { … });
it('present is skipped with advance and records nothing', () => { … });
it('replyTo and advance with a stale step change nothing (double tap, late timer)', () => { … }); // Review Focus 2
it('replyTo during feedback changes nothing', () => { … });
it('closed answers reach planned exactly when the lesson finishes', () => { … });
```

- [ ] **Step 2–4:** Run (FAIL) → implement → `npm run check` (PASS).
- [ ] **Step 5: Commit** — `feat(lesson): lesson state with single attempt and requeue`

### Task A4: Ejercicios de opción múltiple sobre los generadores existentes

**Files:**

- Create: `src/core/lesson/options.ts`, `src/core/lesson/options.test.ts`

**Interfaces:**

- Consumes: `createFlagsGameFor`, `createCapitalsGameFor`, `createChoiceGameFor`, `FLAGS_RULES`, `CAPITALS_RULES`, `flagsEligible`, `capitalsEligible`, `nearestIds`, `GameSet`.
- Produces:
  - `interface OptionData { readonly dataset: Pick<MapDataset, 'countries'>; readonly flags: FlagsData; readonly capitals: CapitalsData }`
  - `choiceExercise(entity: string, format: ChoiceFormat, seen: readonly string[], base: GameSet, data: OptionData, seed: number): (Exercise & { kind: 'choice' }) | null`

Notas:

- Conjunto de opciones = `{ ...base, id: 'lesson', countryIds: seen }` (el país preguntado debe estar en `seen`).
- Número de opciones: 2 en los formatos `*2`; en el resto, `min(4, elegibles)`. Con menos de 2 elegibles o si el país no es elegible para esa habilidad → `null`.
- `fc*`/`cf*` y `kc*`/`ck*`: llamar al generador `…GameFor([entity], set, dataset, data, seed, direction, { ...RULES, optionsPerQuestion })` y tomar su única pregunta.
- `mn*`: `createChoiceGameFor([entity], ['flag-to-country'], () => source, seed, rules)` con una fuente propia: `optionId = id`, `similar = []`, `nearby = nearestIds(...)`, `pool = seen`, `sameLook = (a, b) => a === b`.

- [ ] **Step 1: Write the failing tests**

```ts
it('fc with 5 seen countries: 4 distinct options, one is the country', () => { … });
it('fc2: exactly 2 options', () => { … });
it('ck: options are capital ids ("cap:…") and correctId is the country’s capital', () => { … });
it('mn: options are country ids taken only from the seen countries', () => { … });
it('with 3 seen countries a 4-option format gives 3 options', () => { … });       // Review Focus 5
it('with 1 seen country, or a country not eligible for the skill, returns null', () => { … });
it('same arguments and seed → same exercise', () => { … });
```

- [ ] **Step 2–4:** Run (FAIL) → implement → `npm run check` (PASS; `seedRegression.test.ts` sin tocar).
- [ ] **Step 5: Commit** — `feat(lesson): choice exercises built on the existing generators`

### Task A5: Ruta y estado derivado de los nodos

**Files:**

- Create: `src/core/lesson/path.ts`, `src/core/lesson/path.test.ts`, `src/data/paths.ts`, `src/data/paths.test.ts`

**Interfaces:**

- Consumes: `GroupList`, `ProgressDoc`, `LessonSession`, `ItemState`, `levelOf`, `itemKey`, `Skill`, `SKILLS`.
- Produces (`path.ts`):
  - `LESSON_RULES = { version: 1, passRatio: 0.8, examSize: 24, earlierInChallenge: 3, reviewSize: 8, fixSize: 6 } as const`
  - `interface PathSection { readonly id: string; readonly unitIds: readonly string[] }` (id de unidad = id de grupo didáctico)
  - `interface ContinentPath { readonly id: string; readonly setId: string; readonly sections: readonly PathSection[] }`
  - `type NodeKind = 'location' | 'flags' | 'capitals' | 'mix' | 'review' | 'challenge' | 'exam'`
  - `interface PathNode { readonly id: string; readonly kind: NodeKind; readonly sectionId: string; readonly unitId: string | null }`
  - `pathNodes(path: ContinentPath): readonly PathNode[]` — por unidad: `<p>.<u>.1`, `.2`, `.3`, `.4`, `.r` (no en la primera unidad del continente), `.c`; al final de la sección `<p>.<s>.x`.
  - `closes(answer: LessonAnswer, context: SessionContext): boolean` — DT §5.4.
  - `nodeDone(doc: ProgressDoc, node: PathNode): boolean`
  - `type NodeState = 'done' | 'available' | 'locked'`, `type UnitState = 'locked' | 'open' | 'completed' | 'gold'`
  - `interface PathProgress { readonly nodes: ReadonlyMap<string, NodeState>; readonly units: ReadonlyMap<string, UnitState>; readonly next: PathNode | null }`
  - `pathProgress(path: ContinentPath, groups: GroupList, doc: ProgressDoc, items: ReadonlyMap<string, ItemState>, pools: Readonly<Record<Skill, readonly string[]>>): PathProgress` — `next` = primer nodo disponible y no hecho de la primera unidad no completada; `null` si la sección está completa.
- Produces (`paths.ts`): `EUROPE_PATH: ContinentPath = { id: 'eu', setId: 'europe-extended', sections: [{ id: 's1', unitIds: ['anchors', 'atlantic', 'central'] }] }`

- [ ] **Step 1: Write the failing tests**

```ts
it('node ids of section 1: eu.anchors.1…4,c · eu.atlantic.1…4,r,c · eu.central.1…4,r,c · eu.s1.x', () => { … });
it('empty progress: eu.anchors.1 available, .2 locked, .c available, eu.s1.x available, atlantic locked', () => { … });
it('a lesson session with fewer closing answers than q does not complete its node', () => { … }); // Review Focus 1
it('a failed first pass plus its right retry closes one answer, not two', () => { … });
it('a challenge with q answers and 12 of 15 right at first try passes; 11 does not', () => { … });
it('a challenge with fewer than q answers never passes', () => { … });
it('passing the challenge completes the unit even with no lesson done ("Ya me lo sé")', () => { … });
it('passing eu.s1.x completes the three units', () => { … });
it('two sessions of the same node from two devices: done once, no conflict', () => { … });     // Review Focus 4
it('gold: completed and every eligible (entity, skill) mastered; a non-placeable country does not block it', () => { … });
it('fix sessions never complete a node', () => { … });
// paths.test.ts
it('every unit of EUROPE_PATH is a group of EUROPE_GROUPS and its set is europe-extended', () => { … });
```

- [ ] **Step 2–4:** Run (FAIL) → implement → `npm run check` (PASS).
- [ ] **Step 5: Commit** — `feat(lesson): path nodes and progress derived from the log`

### Task A6: Revisión independiente de la fase A

- [ ] **Step 1:** Un revisor nuevo, sin el contexto de la implementación, contrasta A1–A5 con DT §4, §5 y §6:
  - recalcula a mano E1–E14 y comprueba que los tests afirman lo que dice DT §4.4;
  - intenta construir un documento que suba dos cajas en un día o que suba tras un fallo;
  - revisa la validación cruzada de A1 buscando una combinación aceptada que DT §5.1 no permita;
  - comprueba con `git diff feat/s6-atlas --stat` que ningún archivo de la lista «No modificar» ha cambiado;
  - señala cualquier abstracción de `core/lesson` sin un uso real.
- [ ] **Step 2:** `npm run check`, `npm run build` y, con `npm run preview`, `browser:check`, `browser:locate`, `browser:place`, `browser:choice`, `browser:atlas` — Expected: mismos totales que en el estado de partida.
- [ ] **Step 3:** Defectos confirmados → test de regresión + `fix(...)`. Anotar el resultado en «Estado».

**Criterio de salida de la fase A:** la app se comporta igual que antes; un progreso del esquema 1 se carga, se guarda como esquema 2 y deja copia; las tres huellas de A0 intactas.

---

# Fase B — Primera unidad completa: «Anclas»

### Task B1: Plantillas de unidad

**Files:**

- Create: `src/core/lesson/templates.ts`, `src/core/lesson/templates.test.ts`

**Interfaces:**

- Consumes: `Exercise`, `choiceExercise`, `OptionData`, `PathNode`, `ContinentPath`, `LESSON_RULES`, `GroupList`, `GameSet`, `ItemState`, `levelOf`, `itemKey`, `Skill`, `createRng`.
- Produces:
  - `interface BuildContext { readonly path: ContinentPath; readonly groups: GroupList; readonly base: GameSet; readonly data: OptionData; readonly pools: Readonly<Record<Skill, readonly string[]>>; readonly items: ReadonlyMap<string, ItemState>; readonly day: number; readonly seed: number }`
  - `buildNode(node: PathNode, ctx: BuildContext): readonly Exercise[]` — en esta tarea: `location`, `flags`, `capitals`, `mix`, `challenge` de una unidad **sin unidades anteriores**. `review` y `exam` devuelven `[]` hasta C1/C2.
  - `buildFix(failed: readonly { readonly entity: string; readonly skill: Skill }[], ctx: BuildContext): readonly Exercise[]` — hasta `fixSize` ejercicios: para cada fallo, uno asistido y uno independiente de esa habilidad.

Contenido por nodo (DT §6.4), para una unidad de N países nuevos:

- `location`: `present` de los 2 primeros → `th` entre esos 2 → `present` del resto → `th` entre el resto → `th` entre los N → `mn2` de uno → `tf` de cada uno, en orden sorteado.
- `flags`: `tf` de calentamiento (país de la unidad) → `present` (flag) en tandas de 2 → `fc2` o `cf2` tras cada tanda → `fc` y `cf` alternados hasta cubrir los N → `mf` con los N (máximo 5).
- `capitals`: `fc` de calentamiento → `present` (capital) en tandas → `kc2` → `ck` y `kc` alternados → `mk`.
- `mix`: `place` con los países colocables de la unidad → por cada país, dos ejercicios independientes de habilidades distintas entre `tf`, `mn`, `fc`, `cf`, `kc`, `ck`, barajados sin repetir país consecutivo.
- `challenge`: por cada país, `tf`, uno de bandera y uno de capital (dirección sorteada), barajados.
- Lo que `ctx.items` da por «Sabido» o «Dominado» para una habilidad no se presenta ni recibe formato asistido.
- `seen` para las opciones = países de las unidades hasta la actual, en orden de ruta.

- [ ] **Step 1: Write the failing tests** (sobre `EUROPE_PATH`, `EUROPE_GROUPS` y los datos reales)

```ts
it('eu.anchors.1 for a new user: 2 presents, 3 th, 1 mn2, 5 tf; 9 planned answers', () => { … });
it('eu.anchors.2: every country appears in a present(flag) before its first flag question', () => { … });
it('eu.anchors.2 ends with a match of the 5 flags', () => { … });
it('eu.anchors.4 starts with place of ESP FRA ITA DEU GBR and asks every country twice more', () => { … });
it('eu.anchors.c: 15 independent exercises, 5 tf, 5 flag, 5 capital, no present', () => { … });
it('assisted formats are used only for entities not yet known for that skill', () => { … });
it('a user who already knows the 5 flags gets no present(flag) and no fc2/cf2', () => { … });
it('a non-placeable country is left out of place; a unit without placeable countries has no place', () => { … }); // Review Focus 5
it('no exercise is null and no node throws for any unit of the path', () => { … });
it('same context and seed → same exercises; another seed → another order', () => { … });
it('buildFix: at most 6 exercises, an assisted and an independent one per failed item', () => { … });
```

- [ ] **Step 2–4:** Run (FAIL) → implement → `npm run check` (PASS).
- [ ] **Step 5: Commit** — `feat(lesson): unit templates`

### Task B2: Vista de pregunta extraída y Place incrustable

**Files:**

- Create: `src/features/choice/ChoiceQuestionView.tsx`
- Modify: `src/features/choice/ChoiceGame.tsx`, `src/features/place/PlaceGame.tsx`

**Interfaces:**

- Produces:
  - `ChoiceQuestionView({ question, stateOf, disabled, onChoose, note })` con `question: ChoiceQuestion`, `stateOf: (optionId: string) => OptionState`, `disabled: boolean`, `onChoose: (optionId: string) => void`, `note?: string` — el contenido actual de `<main className="choice__body">` salvo el texto de ayuda de teclas, que se queda en `ChoiceGame`.
  - `PlaceGameProps.embedded?: boolean` — con `true`: sin botones de reiniciar y abandonar, sin puntuación, y la cabecera muestra solo el nombre de la pieza y «n de N».

- [ ] **Step 1:** Extraer `ChoiceQuestionView` y usarlo desde `ChoiceGame` sin cambiar marcado, clases ni comportamiento.
- [ ] **Step 2:** Añadir `embedded` a `PlaceGame`.
- [ ] **Step 3: Run** `npm run check`, `npm run build`, `browser:choice`, `browser:place` — Expected: mismos totales que antes (99/99 y 31/31).
- [ ] **Step 4: Commit** — `refactor(choice,place): reusable question view and embedded place`

### Task B3: Reproductor de lección (presentar, tocar, elegir)

**Files:**

- Create: `src/features/lesson/lessonView.ts`, `lessonView.test.ts`, `recording.ts`, `recording.test.ts`, `LessonPlayer.tsx`, `PresentPanel.tsx`, `TapPanel.tsx`, `ChoicePanel.tsx`, `Lesson.css`
- Modify: `src/features/learning/useProgress.ts` (`record` acepta `LessonMeta` y `LessonAnswer[]`), `src/i18n/messages.es.ts`, `messages.en.ts`

**Interfaces:**

- Consumes: `LessonState`, `createLesson`, `currentExercise`, `replyTo`, `advance`, `lessonProgress` (A3); `ChoiceQuestionView` (B2); `MapView`, `GameFeedback`.
- Produces (`lessonView.ts`, puro):
  - `interface MapFrame { readonly activeIds: ReadonlySet<string>; readonly highlights: ReadonlyMap<string, HighlightKind>; readonly focusIds: readonly string[]; readonly selectable: boolean; readonly showLabel: boolean }`
  - `mapFrame(exercise: Exercise, answered: Reply | null, presentIndex: number): MapFrame | null` — `null` en ejercicios sin mapa (`fc`, `cf`, `kc`, `ck`, `match`); `tap` con candidatos: `activeIds` = candidatos, resaltados `selected`; `tf`: todos los países del conjunto activos y sin resaltar; tras responder: `correct` o `wrong` + `revealed`.
  - `tapReply(exercise: Exercise & { kind: 'tap' }, tappedId: string): Reply | null` — `null` si el toque no es un candidato (aviso, no intento).
  - `feedbackDelay(correct: boolean): number | null` — 900 si acierta, `null` si falla (espera a «Continuar»).
- Produces (`recording.ts`): `lessonMeta(input: Omit<LessonMeta, 'i' | 'm' | 'v'>, randomUint32: () => number): LessonMeta`
- Produces (`LessonPlayer.tsx`): `LessonPlayer({ dataset, base, exercises, requeue, onAnswer, onFinish, onExit })` con `onAnswer: (answers: readonly LessonAnswer[]) => void` (tras cada respuesta, lista completa), `onFinish: (answers: readonly LessonAnswer[]) => void`, `onExit: () => void`.

Notas:

- Un único `MapView` montado durante toda la lección; en ejercicios sin mapa se oculta con CSS, no se desmonta. El encuadre usa `focusRequest` con la caja que une las de `focusIds`.
- El temporizador de avance y la tecla Enter llevan el `step`, como hoy llevan el índice.
- Salir con respuestas dadas pide confirmación; sin ellas, no.
- La barra de progreso usa `lessonProgress`.

- [ ] **Step 1: Write the failing tests** (`lessonView.test.ts`, `recording.test.ts`)

```ts
it('th: only the candidates are active and highlighted as selected', () => { … });
it('tf: every country of the set is active, none highlighted', () => { … });
it('after a wrong tap: the tapped country is wrong and the answer is revealed', () => { … });
it('a tap outside the candidates is not a reply', () => { … });
it('fc, cf, kc, ck and match have no map frame; mn has the country selected and is not selectable', () => { … });
it('present frames the entity at presentIndex with its label', () => { … });
it('lessonMeta sets m mixed, v LESSON_RULES.version and a fresh id', () => { … });
it('recording the same answer list twice leaves the document unchanged', () => { … }); // Review Focus 2
```

- [ ] **Step 2–3:** Run (FAIL) → implement lógica pura y componentes.
- [ ] **Step 4: Run** `npm run check`, `npm run build`.
- [ ] **Step 5: Commit** — `feat(lesson): lesson player with present, tap and choice`

### Task B4: Emparejar

**Files:**

- Create: `src/features/lesson/matchState.ts`, `matchState.test.ts`, `MatchBoard.tsx`

**Interfaces:**

- Produces (`matchState.ts`, puro):
  - `interface MatchState { readonly left: readonly string[]; readonly right: readonly string[]; readonly picked: string | null; readonly matched: readonly string[]; readonly missed: ReadonlyMap<string, readonly string[]>; readonly lastWrong: readonly [string, string] | null }`
  - `createMatch(entities: readonly string[], seed: number): MatchState` — `left` en el orden dado, `right` barajado.
  - `pickLeft(s: MatchState, entity: string): MatchState`, `pickRight(s: MatchState, entity: string): MatchState` — un par distinto añade el país de la derecha a `missed` del de la izquierda y no empareja.
  - `matchDone(s: MatchState): boolean`
  - `matchReplies(s: MatchState): readonly Reply[]` — por país: `outcome` 0 sin fallos, 2 con alguno; `wrong` = países con los que se confundió.
- Produces: `MatchBoard({ exercise, seed, onDone })` con `onDone: (replies: readonly Reply[]) => void`. Columna izquierda: nombres de país; derecha: banderas (`mf`) o capitales (`mk`). Elementos ≥ 44 px; utilizable con teclado.

- [ ] **Step 1: Write the failing tests**

```ts
it('picking a country and its own flag matches the pair', () => { … });
it('a wrong pair is recorded on the left entity and nothing is matched', () => { … });
it('matched items cannot be picked again', () => { … });
it('replies: 0 for pairs matched at once, 2 with the confused entities otherwise', () => { … });
it('done only when every entity is matched', () => { … });
```

- [ ] **Step 2–4:** Run (FAIL) → implement → `npm run check`, `npm run build`.
- [ ] **Step 5: Commit** — `feat(lesson): simple matching exercise`

### Task B5: Colocar dentro de la lección

**Files:**

- Create: `src/features/lesson/PlaceBlock.tsx`, `src/features/lesson/placeReplies.ts`, `placeReplies.test.ts`
- Modify: `src/features/lesson/LessonPlayer.tsx`

**Interfaces:**

- Consumes: `PlaceGame` con `embedded` (B2), `PlaceResult`.
- Produces: `placeReplies(result: PlaceResult): readonly Reply[]` — por pieza: 0 a la primera, 1 en intento posterior, 2 revelada; `wrong` vacío. `PlaceBlock({ dataset, base, exercise, seed, onDone })`.

Si incrustar `PlaceGame` exige algo más que la propiedad `embedded`, **parar y consultar**: la alternativa aprobada es dejar «Colocar» fuera de las lecciones de este corte.

- [ ] **Step 1: Write the failing test** — `placeReplies` con una pieza de cada resultado.
- [ ] **Step 2–3:** Implementar y conectar en `LessonPlayer` (el bloque sustituye al mapa de la lección mientras dura).
- [ ] **Step 4: Run** `npm run check`, `npm run build`, `browser:place` (31/31).
- [ ] **Step 5: Commit** — `feat(lesson): place block inside lessons`

### Task B6: Pestañas, ruta, cierres y sonido

**Files:**

- Create: `src/features/shell/TabBar.tsx`, `src/features/path/PathScreen.tsx`, `pathView.ts`, `pathView.test.ts`, `LessonEnd.tsx`, `UnitEnd.tsx`, `Path.css`, `src/platform/sound.ts`, `sound.test.ts`, `scripts/browser/path.mjs`
- Modify: `src/App.tsx`, `src/features/learning/Welcome.tsx`, `copy.ts`, `copy.test.ts`, `src/i18n/messages.*.ts`, `package.json` (script `browser:path`), `scripts/browser/README.md`, `scripts/browser/cdp.mjs` (`openPlay` entra por la pestaña Arcade)

**Interfaces:**

- Consumes: `pathNodes`, `pathProgress`, `buildNode`, `buildFix`, `LessonPlayer`, `lessonMeta`, `levelChanges`, `confusions`.
- Produces (`pathView.ts`, puro):
  - `interface NodeView { readonly node: PathNode; readonly state: NodeState; readonly current: boolean }`
  - `interface UnitView { readonly unitId: string; readonly state: UnitState; readonly nodes: readonly NodeView[] }`
  - `pathView(path: ContinentPath, progress: PathProgress): readonly UnitView[]`
  - `challengeResult(answers: readonly LessonAnswer[], planned: number): { readonly passed: boolean; readonly firstTry: number; readonly failed: readonly { readonly entity: string; readonly skill: Skill }[] }`
- Produces (`sound.ts`): `createSound(storage: KeyValueStorage | null): { play(kind: 'right' | 'wrong' | 'done' | 'stamp'): void; muted(): boolean; setMuted(m: boolean): void }` — clave `geo-app:settings`; el `AudioContext` se crea en el primer `play` (que siempre ocurre tras un gesto); sin Web Audio, `play` no hace nada.
- Produces (`Screen` en `App.tsx`): `{ name: 'learn' }`, `{ name: 'lesson'; node: PathNode; exercises: readonly Exercise[]; meta: LessonMeta }`, `{ name: 'lesson-end'; … }`, `{ name: 'unit-end'; unitId: string }`, `{ name: 'arcade' }` (la `home` actual), `{ name: 'profile' }`.

Comportamiento:

- Pestañas Aprender / Arcade / Perfil; ocultas durante una lección o una partida.
- Aprender: cabecera «Europa» y la ruta. En esta fase solo «Anclas» tiene contenido; el resto de la Sección 1 aparece bloqueado y un rótulo «Próximamente» cierra la ruta. Botón principal «Continuar» → `progress.next`.
- Cada unidad muestra «Ya me lo sé», que lanza su desafío.
- Fin de lección → `LessonEnd` (países de la lección iluminados sobre Europa, cambios de nivel). Desafío superado → `UnitEnd` (sello, confusión más repetida). No superado → fallos + «Practicar estos» (`buildFix`, contexto `fix`) + «Reintentar».
- Bienvenida: «Empezar» → `eu.anchors.1`. «Ya sé algo» → desafío de «Anclas» (el examen llega en C2).
- Inicio: enlace de partida → su configuración (sin cambios); sin progreso → bienvenida; con progreso → Aprender. Hoy deja de ser la pantalla inicial (se elimina en C4).
- Sonido en acierto, fallo, fin de lección y sello; botón de silencio en Perfil.

- [ ] **Step 1: Write the failing tests** (`pathView.test.ts`, `sound.test.ts`, `copy.test.ts`)

```ts
it('the current node is progress.next and only one node is current', () => { … });
it('challengeResult: 12 of 15 passes, 11 does not; failed lists entity and skill once each', () => { … });
it('sound: muted is stored and read back; play never throws without AudioContext or storage', () => { … });
it('initial screen: link → setup; no sessions → welcome; sessions → learn', () => { … });
```

- [ ] **Step 2–3:** Run (FAIL) → implementar.
- [ ] **Step 4: Escribir `scripts/browser/path.mjs`:** perfil limpio → bienvenida → «Empezar» → lección 1 completa (fallando un `tf` a propósito: vuelve al final y la barra no termina hasta acertarlo) → cierre → recarga → Aprender con la lección 1 hecha → lecciones 2–4 → desafío superado → sello; registro con 5 sesiones `mixed` del nodo correcto; abandonar a mitad no completa el nodo; «Ya me lo sé» con desafío fallado ofrece «Practicar estos»; móvil 390×844 sin desbordamiento y objetivos ≥ 44 px; sin errores de consola.
- [ ] **Step 5: Run** `npm run check`, `npm run build`, y todas las comprobaciones de navegador más `browser:path`.
- [ ] **Step 6: Commit** — `feat(path): tabs, Europe path and the Anclas unit`

### Task B7: Revisión independiente de la fase B

- [ ] **Step 1:** Un revisor nuevo recorre «Anclas» en escritorio y en móvil emulado y contrasta con DT §6, §8 y los criterios C1, C2 y C4:
  - cada lección frente a la plantilla de DT §6.4;
  - tras la unidad, el registro: 15 elementos en «Aprendiendo», ninguno «Sabido» (C2);
  - doble toque, Enter repetido y salir a mitad (Review Focus 1 y 2);
  - accesibilidad: foco visible, nombres accesibles, `prefers-reduced-motion`;
  - que `LessonPlayer` no haya adquirido lógica de negocio que deba vivir en `core`.
- [ ] **Step 2:** Batería completa de comprobaciones; defectos → regresión + `fix(...)`; anotar en «Estado».

**Criterio de salida de la fase B:** C1, C2 y C4 del DT se cumplen para «Anclas»; Arcade intacto.

---

# Fase C — Sección 1 completa y prácticas

### Task C1: Unidades con historia: calentamientos, intercalado, repaso y contrastes

**Files:**

- Modify: `src/core/lesson/templates.ts`, `templates.test.ts`

**Interfaces:**

- Produces: `buildNode` completo para `review` y para unidades con unidades anteriores. Función interna exportada para test: `earlierPicks(node: PathNode, ctx: BuildContext, skill: Skill, count: number): readonly string[]` — países de unidades anteriores ya vistos para esa habilidad, por orden: `isRecentError` → `isDue` → caja más baja → id.

Cambios de contenido:

- Calentamiento de `location`, `flags` y `capitals`: un ejercicio independiente de una unidad anterior (`earlierPicks`); si no hay nada visto, de la propia unidad.
- `mix`: 2–3 ejercicios independientes de unidades anteriores intercalados.
- `challenge`: `earlierInChallenge` (3) de unidades anteriores, uno por habilidad.
- `review`: `reviewSize` (8) ejercicios independientes de unidades anteriores, repartidos entre habilidades; si hay menos de 4 vistos, los que haya.
- Contrastes: en `flags`, si un país de la unidad tiene en `flags.similarOf` un país ya visto, la pregunta `fc`/`cf` de ese país usa como `seen` un conjunto que lo incluye (ya ocurre al ser `seen` acumulativo; el test lo fija para Irlanda–Italia y Países Bajos–Luxemburgo).

- [ ] **Step 1: Write the failing tests**

```ts
it('eu.atlantic.1 starts with an independent exercise about an Anclas country', () => { … });
it('warm-ups prefer a recent error, then a due item, then the weakest', () => { … });
it('eu.atlantic.c has 15 + 3 exercises, the 3 from Anclas, one per skill', () => { … });
it('eu.central.c has 18 + 3 exercises', () => { … });
it('eu.atlantic.r: 8 independent exercises, none about Atlántico', () => { … });
it('review for a user who skipped Anclas and has seen nothing: falls back without throwing', () => { … }); // Review Focus 5
it('earlier-unit exercises are never assisted', () => { … });
it('the Ireland flag question offers Italy; the Netherlands one offers Luxembourg', () => { … });
```

- [ ] **Step 2–4:** Run (FAIL) → implement → `npm run check`.
- [ ] **Step 5: Commit** — `feat(lesson): warm-ups, interleaving and review nodes`

### Task C2: Examen de sección y saltos

**Files:**

- Modify: `src/core/lesson/templates.ts`, `templates.test.ts`, `src/features/path/PathScreen.tsx`, `src/features/learning/Welcome.tsx`, `src/App.tsx`, `scripts/browser/path.mjs`, `src/i18n/messages.*.ts`

**Interfaces:**

- Produces: `buildNode` para `exam`: `examSize` (24) ejercicios independientes, 8 por habilidad (`tf`; `fc`/`cf`; `kc`/`ck`), cubriendo los 16 países al menos una vez, barajados.

Comportamiento: el nodo de examen cierra la sección en la ruta y está siempre disponible con el rótulo «Ya me lo sé». Superarlo completa las tres unidades. «Ya sé algo» de la bienvenida lanza el examen. No superarlo muestra los fallos agrupados por unidad y devuelve a la ruta, sin «Practicar estos».

- [ ] **Step 1: Write the failing tests**

```ts
it('eu.s1.x: 24 independent exercises, 8 per skill, every one of the 16 countries at least once', () => { … });
it('the exam never asks a skill a country is not eligible for', () => { … });
it('after a passed exam pathProgress marks the three units completed and next is null', () => { … });
```

- [ ] **Step 2–3:** Run (FAIL) → implementar; ampliar `path.mjs`: perfil limpio → «Ya sé algo» → examen superado → sección completa.
- [ ] **Step 4: Run** batería completa.
- [ ] **Step 5: Commit** — `feat(path): section exam and skipping by test`

### Task C3: Prácticas por habilidad

**Files:**

- Create: `src/core/learning/practice.ts`, `practice.test.ts`, `src/features/path/SkillChips.tsx`, `src/features/practice/PracticeScreen.tsx`
- Modify: `src/core/learning/today.ts` (exportar la selección de candidatos), `src/features/path/PathScreen.tsx`, `src/App.tsx`, `scripts/browser/path.mjs`, `src/i18n/messages.*.ts`

**Interfaces:**

- Consumes: `LearningContext`, `GroupList`, `atlasSummary`, `fillsOf`, `modeOfSkill`.
- Produces (`today.ts`): `reviewCandidates(ctx: LearningContext, skill: Skill): { readonly list: readonly { readonly entity: string }[]; readonly dueCount: number }` (el `candidatesOf` actual, exportado).
- Produces (`practice.ts`):
  - `PRACTICE_RULES = { version: 1, size: 10, newMax: 3 } as const`
  - `practiceQuestions(ctx: LearningContext, skill: Skill, seed: number): readonly string[]` — hasta `size` países distintos de `ctx.pools[skill]`: candidatos de repaso en su orden → resto de elementos existentes por caja ascendente → nuevos en el orden de `ctx.groups`, como máximo `newMax`, salvo que falten para llegar a `size`, en cuyo caso se rellena con nuevos. El primero y el último no son errores recientes si hay alternativa (como en `buildReview`).
- Produces: `SkillChips({ summaries, onOpen })` — una fila de cuatro; cada ficha: icono, nombre corto y «n/N»; `PracticeScreen({ skill, summary, fills, onPractice, onArcade, onBack })`.

Comportamiento: «Practicar» → `startGame(modeOfSkill(skill), EUROPE_PATH.setId, seed, 'mix', { origin: 'skill', context: 'practice', questions })`. La partida corre sin puntuación y termina en el resumen de aprendizaje existente. «Jugar por puntos» abre la configuración de ese modo en Arcade. Las fichas están activas con progreso vacío.

- [ ] **Step 1: Write the failing tests**

```ts
it('empty progress: 10 new countries in didactic-group order, starting with Anclas', () => { … });
it('recent errors come first, then due items, then the weakest', () => { … });
it('at most 3 new countries when at least 7 known ones are available', () => { … });
it('never asks a country outside the skill pool (shape: no RUS, VAT, MCO, SMR)', () => { … });
it('no duplicates; same context and seed → same list', () => { … });
it('a practice session is recorded with x practice, o skill and a classic mode', () => { … });
```

- [ ] **Step 2–3:** Run (FAIL) → implementar; ampliar `path.mjs`: perfil limpio → ficha Banderas → Practicar → 10 preguntas sin puntuación → resumen → la ficha sube; en móvil la fila de fichas cabe en 390 px sin desplazamiento horizontal.
- [ ] **Step 4: Run** batería completa.
- [ ] **Step 5: Commit** — `feat(practice): skill practices driven by the mastery log`

### Task C4: Perfil, unidades doradas, «Próximamente» y retirada de Hoy

**Files:**

- Create: `src/features/profile/Profile.tsx`, `src/features/profile/stamps.ts`, `stamps.test.ts`
- Modify: `src/features/path/PathScreen.tsx`, `src/App.tsx`, `src/core/learning/today.ts`, `today.test.ts`, `src/features/learning/copy.ts`, `copy.test.ts`, `src/i18n/messages.*.ts`, `scripts/browser/atlas.mjs`
- Delete: `src/features/learning/Today.tsx`

**Interfaces:**

- Produces (`stamps.ts`, puro): `stamps(path: ContinentPath, progress: PathProgress): readonly { readonly id: string; readonly kind: 'unit' | 'section'; readonly earned: boolean; readonly gold: boolean }[]`
- Se elimina: `recommend`, `Recommendation`, `nextGroup`, `groupQuestions`, `groupsStartedToday`, `recommendationCopy` y las reglas de `TODAY_RULES` que solo ellos usan. Se conservan `buildReview`, `reviewCandidates`, `LearningContext` y lo que use `practice.ts`.

Comportamiento:

- Perfil: pasaporte (sellos de las tres unidades y de la sección; dorados cuando corresponda), mapa de Europa teñido por nivel con selector de las cuatro habilidades (reutiliza `atlasSummary` y `fillsOf`), botón de silencio y acceso a Datos (`DataScreen`).
- Ruta: unidad dorada con estilo propio y texto accesible; selector de continente con Europa activa y «Asia», «África», «América», «Oceanía» como **«Próximamente»**, sin candado y no pulsables; tras la Sección 1, un bloque «Más secciones: próximamente».
- `browser:atlas` se adapta: lo que comprobaba sobre Hoy pasa a comprobarse sobre Aprender; las comprobaciones de guardado, importación y avisos se mantienen.

- [ ] **Step 1: Write the failing tests** — `stamps`: unidad completada → sello; dorada → `gold`; sección superada por examen → cuatro sellos.
- [ ] **Step 2–3:** Run (FAIL) → implementar; eliminar el código muerto y sus tests.
- [ ] **Step 4: Run** batería completa (incluido `browser:atlas` adaptado).
- [ ] **Step 5: Commit** — `feat(profile): stamps, mastery lenses and coming-soon continents`

### Task C5: Revisión independiente de la fase C

- [ ] **Step 1:** Un revisor nuevo contrasta con DT §7, §8 y los criterios C3, C5, C6, C7 y C12:
  - simula tres días con el reloj del registro (documentos construidos): día 1 «Anclas», día 2 «Atlántico», día 4 repaso → niveles esperados y unidad dorada cuando corresponde (C3);
  - práctica antes que ruta y ruta antes que práctica: el progreso se refleja en ambos sentidos (C6);
  - Arcade: una partida por modo con la semilla `1x9k2q` da las mismas preguntas que en `feat/s6-atlas` (C7);
  - busca restos de Hoy y código sin uso.
- [ ] **Step 2:** Batería completa; defectos → regresión + `fix(...)`; anotar en «Estado».

**Criterio de salida de la fase C:** criterios C1–C10 y C12 del DT.

---

# Fase D — Validación técnica y de experiencia

### Task D1: Validación técnica

**Files:**

- Modify: `scripts/browser/perf.mjs` (modo `lesson`), `src/core/learning/validation.ts`, `validation.test.ts`, `scripts/validation/` (resumen con sesiones de lección)
- Create: `docs/perf/2026-11-xx-s6-lecciones.md`

- [ ] **Step 1: Ensayo de migración.** Con cada archivo exportado de la versión de prueba del corte 1 que haya disponible (y, si no hay, con tres documentos generados por `compat.test.ts`): importar en la app nueva, comprobar número de sesiones y respuestas idéntico, niveles coherentes con DT §4.5, copia `v1-backup` presente y exportación reimportable.
- [ ] **Step 2: Rendimiento.** `browser:perf` en modo `lesson`: fotogramas perdidos durante el cambio de ejercicio con CPU ×4 en móvil emulado. Umbral: el mismo que el corte 1 (≤ 0,2 % en pan/zoom; transición entre ejercicios sin bloqueos > 100 ms). Documentar en `docs/perf/`.
- [ ] **Step 3: Tamaño.** `npm run build`: anotar el tamaño del chunk principal antes y después; investigar si crece más de 60 KB gzip.
- [ ] **Step 4: Resumen de validación.** `validationSummary` cuenta sesiones de lección: nodos completados por día, lecciones abandonadas, aciertos independientes en días posteriores (aprendizaje) y uso de Aprender / Prácticas / Arcade por origen.
- [ ] **Step 5: Safari en iPhone (manual, lo hace el usuario con esta lista):** «Anclas» completa; sonido tras el primer toque y silencio; arrastre de Place dentro de la lección; emparejar con el dedo; rotación del dispositivo a mitad de lección; salir y volver; exportar en Safari e importar en la web instalada; fichas de habilidad en una fila.
- [ ] **Step 6: Commit** — `chore(validation): lesson metrics, performance and migration rehearsal`

### Task D2: Validación de experiencia

**Files:**

- Create: `docs/superpowers/specs/2026-11-xx-s6-rutas-validacion.md`

- [ ] **Step 1: Protocolo** (lo redacta el agente, lo ejecuta el usuario) con 5–6 personas, al menos 2 principiantes y 2 que ya sepan geografía, tres días de uso:
  - Día 1, observado: primera apertura hasta terminar «Anclas». Anotar dónde dudan, si entienden «completada», si encuentran las fichas sin ayuda.
  - Días 2 y 3, por su cuenta. Al final exportan su progreso.
  - Preguntas: ¿qué harías ahora?, ¿qué diferencia hay entre Prácticas y Arcade?, ¿qué significa una unidad dorada?, ¿qué echaste en falta al acertar?, ¿volverías mañana, y a qué?
- [ ] **Step 2: Análisis** de los archivos exportados con `scripts/validation`.
- [ ] **Step 3: Informe** con respuesta a las cinco preguntas de la propuesta §12.1 y recomendación sobre: XP, tope de repasos y marca «para repasar», tamaño de las lecciones, umbral del desafío, y si seguir con las secciones 2–4.

### Task D3: Revisión final de la rama

- [ ] **Step 1:** Un revisor nuevo, con el modelo más capaz, revisa `git diff feat/s6-atlas...feat/s6-rutas` completo contra el DT y los criterios C1–C12, con foco en: archivos intocables, conservación de datos, restos de código sin uso, y cualquier generalización del motor de lecciones que no tenga dos usos reales.
- [ ] **Step 2:** `npm run check`, `npm run build`, todas las comprobaciones de navegador.
- [ ] **Step 3:** Actualizar «Estado» con totales de tests, resultados de navegador, desviaciones y pendientes. **No integrar ni publicar: la decisión es del usuario.**

---

## Fuera de este plan

Secciones 2–4 y resto de continentes; nodos transversales de sección; XP y niveles de usuario; Social y backend; récords con tiempo, desafío diario, contrarreloj; coordenadas de capitales; «bandera → mapa» y «capital → mapa»; emparejamiento triple; escritura de nombres; selector de ámbito en las prácticas; nombre y avatar en el perfil; unificación de modos y ejercicios.

## Verificación final

`npm run check` · `npm run build` · `browser:check` · `browser:locate` · `browser:place` · `browser:choice` · `browser:seams` · `browser:atlas` · `browser:path` · `browser:perf` · lista manual de Safari en iPhone (D1, paso 5) · criterios C1–C12 del DT.
