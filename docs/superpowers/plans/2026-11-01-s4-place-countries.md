# S4 — Place Countries — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Segundo modo jugable, «Colocar países»: arrastrar la silueta de un país sobre un mapa solo con costas hasta su posición, con «Comprobar», 10 preguntas, 3 intentos y 100/60/30, sin alterar Explorar ni Locate.

**Architecture:** En `core`, tres módulos puros nuevos: pieza (`geo/piece.ts`), tolerancia (`game/placement.ts`, separada del motor) y reglas (`game/place.ts`) sobre la sesión genérica de S3, que no se modifica. En `map`, dos máquinas puras (`grab.ts`, `edgePan.ts`) y extensiones opcionales de `MapView`. Las piezas de interfaz idénticas en ambos modos se extraen a `src/features/game/`. Place tiene su propio reductor puro y sus pantallas.

**Tech Stack:** React 19, Vite 8, TypeScript 6.0, Vitest 5, Node 24. Sin dependencias nuevas.

**Spec:** `docs/superpowers/specs/2026-11-01-s4-place-countries-design.md` (leer entero antes de empezar; las secciones citadas como §N son de ese documento).

## Estado

**Implementado** (2026-11-01/02) en `feat/place-countries`: 11 tareas (un commit por tarea, más un arreglo de test en la Task 8) y un commit de correcciones de la revisión independiente. `npm run check` (525 tests), `npm run build`, `browser:check` 36/36, `browser:locate` 23/23, `browser:place` 26/26 y `browser:seams` 9/9 en verde. Rendimiento en `docs/perf/2026-11-01-s4-place.md`. Pendiente: verificación manual en iPhone (lista más abajo).

Decisiones tomadas durante la ejecución (detalle en el resumen de cierre):

- La prueba de costuras solo cuenta puntos de frontera rodeados de tierra en 8 direcciones (los cruces frontera-costa son mar real).
- `focusRequest.bounds` encuadra por tamaño, sin política de marcadores; `onDragEnd` solo para arrastres reales.
- `MapView` gana además `onCameraChange` (halo y sombra dependen de la escala); el halo es un círculo con radio por zoom.
- `GameFeedback` también se comparte; las clases `locate__*` pasan a `game__*`.
- El escenario `place` de rendimiento genera la entrada dentro de la página (un evento por frame).
- Correcciones de la revisión: fin de arrastre antes del primer frame, bucle de auto-pan al desmontar, halo solo en piezas pequeñas, encuadre al 60 % aunque la pieza quepa.

## Global Constraints

- `src/core` sin React, DOM ni dependencias externas. Funciones puras, tipos explícitos, sin `any`, sin enums, imports relativos con `.ts`/`.tsx`.
- **No modificar** `src/core/game/session.ts`, `locate.ts`, `gameSet.ts`, `src/core/geo/hitTest.ts`, `geometry.ts`, `src/core/camera/camera.ts` ni `src/map/gestures.ts`. Si una tarea parece necesitarlo, parar y registrar una decisión.
- `MapView`: toda capacidad nueva va detrás de una prop opcional; sin ella, comportamiento idéntico al de `main` (`a8b2c63`).
- Reglas: `version: 1`, `questionsPerGame: 10`, `maxAttempts: 3`, `pointsByAttempt: [100, 60, 30]`, `autoAdvanceMs: 1200`, tolerancia `{ factor: 0.3, minKm: 25, maxKm: 120 }`, pieza `{ kind: 'main-cluster', maxGapKm: 400 }`.
- Exclusiones de Place: `RUS`, `KAZ` (`clipped`), `VAT`, `MCO`, `SMR` (`impractical`), salvo que P1 diga otra cosa.
- Validación en unidades de mapa; la posición validada es la mostrada (incluida la elevación). Nunca se lee posición del DOM.
- Constantes de interacción: umbral de arrastre = `TAP_SLOP_PX` (6 px); halo 44 px (radio 22); elevación 48 px en táctil si la pieza mide < 44 px; auto-pan: zona 40 px, máx. 600 px/s, `dt` ≤ 50 ms, con armado.
- En Place: `land="coastline"`, `selectable={false}`, marcadores `{ maxVisibleSpan: 0 }`. Feedback de error sin país, distancia ni dirección.
- URL: `?mode=place&set=<id>&seed=<seed>`; formato de semilla de S3.
- Interfaz en español, textos sin concordancia con el nombre del país; estructura en inglés completa. Nombre del modo: «Colocar países».
- Objetivos táctiles ≥ 44 px; `safe-area-inset-*`; `prefers-reduced-motion` (sin animaciones: estado final directo).
- Al final de **cada** tarea: `npm run check`. En tareas que tocan `src/map`, `src/features` o `App`: además `npm run build`, `npm run browser:check` (36/36) y `npm run browser:locate` (23/23) con `npm run preview` sirviendo el build nuevo.
- Commit local por tarea (Conventional Commits, trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`). Sin push ni despliegue.

## Review Focus

1. **Segundo dedo con una pieza agarrada** (antes o después del umbral de 6 px): la pieza queda exactamente donde estaba (sin desplazarse ni un píxel extra) y el mapa hace pinch sin salto → tests de cesión en Task 5 + escenario táctil de dos punteros en Task 11.
2. **Elevación y posición validada**: con una pieza pequeña elevada en táctil, `Comprobar` evalúa la posición dibujada, también tras hacer zoom con la pieza soltada → tests de `grabOffset` con `k` distintas (Task 5) y del reductor (Task 8).
3. **Cambio de cámara durante un arrastre** (rueda, auto-pan, animación de encaje de la cámara): la pieza sigue bajo el puntero y no salta en el siguiente movimiento → tests de `grabOffset` recalculado con cámara nueva (Task 5), auto-pan en navegador (Task 11).
4. **Toques en el mapa en Place**: nunca abren el selector de candidatos ni hacen zoom contextual cerca de microestados (sería una pista) → `selectable={false}` comprobado en navegador (Task 11: toque junto a San Marino no cambia la cámara).
5. **Rotación/redimensionado durante arrastre, encaje o revelación**: la pieza conserva su `offset`, el arrastre se cancela sin validar y nada queda fuera de la cobertura → `clampPieceOffset` (Task 1), cancelación en Task 6 + paso manual en iPhone.

---

### Task 1: Pieza de un país

**Files:**

- Create: `src/core/geo/piece.ts`, `src/core/geo/piece.test.ts`

**Interfaces:**

- Consumes: `CountryShape`, `BBox`, `Point` (`geo/types.ts`); `polygonArea`, `bboxOf` (`geo/geometry.ts`).
- Produces:
  - `type PiecePolicy = { readonly kind: 'full' } | { readonly kind: 'main-cluster'; readonly maxGapKm: number }`
  - `interface Piece { countryId: string; policy: PiecePolicy; includedPolygons: readonly number[]; omittedPolygons: readonly number[]; bbox: BBox; areaKm2: number }`
  - `pieceOf(country: CountryShape, policy: PiecePolicy, kmPerUnit: number): Piece`
  - `piecePolygons(country: CountryShape, piece: Piece): readonly Polygon[]`
  - `bboxCentre(b: BBox): Point`
  - `clampPieceOffset(offset: Point, piece: Piece, coverage: BBox): Point`: limita para que `bboxCentre(piece.bbox) + offset` quede dentro de `coverage`.

- [ ] **Step 1: Tests que fallan.**
  - Sintéticos: con dos cuadrados separados 300 km y 500 km del principal y `maxGapKm 400`, se incluye el de 300 y se omite el de 500 (distancia caja-caja, **sin encadenar**: un tercer cuadrado a 300 km del de 300 pero a 600 del principal se omite); `full` incluye todo y `omittedPolygons` queda vacío; `areaKm2` = suma de `polygonArea` de los incluidos × `kmPerUnit²`; `bbox` solo de los incluidos.
  - Datos reales (`src/data/europe.ts`, `main-cluster 400`), tabla exacta: `ESP` omite 8 polígonos (≈ 7 441 km² ± 1 %), `PRT` 14 (≈ 3 402), `NOR` 21 (≈ 61 352), `CAN` 5; **ningún** otro país del dataset omite polígonos; `ITA` conserva sus 29.
  - `clampPieceOffset`: offset que saca el centro fuera por la izquierda → x ajustada al borde; offset interior → sin cambios.
- [ ] **Step 2:** `npx vitest run src/core/geo/piece.test.ts` → FALLA (módulo inexistente).
- [ ] **Step 3:** Implementar. El polígono principal es el de mayor `polygonArea`; distancia entre cajas = distancia euclídea entre rectángulos (0 si se solapan), convertida a km con `kmPerUnit`.
- [ ] **Step 4:** PASA + `npm run check`.
- [ ] **Step 5:** Commit `feat(core): add country pieces with component policy`.

**Aceptación:** la tabla de omisiones de la §4.2 está fijada por tests; `full` está implementada y probada aunque el MVP no la use.

### Task 2: Tolerancia y evaluación de una colocación

**Files:**

- Create: `src/core/game/placement.ts`, `src/core/game/placement.test.ts`

**Interfaces:**

- Consumes: `Point`.
- Produces:
  - `interface PlacementTolerance { readonly factor: number; readonly minKm: number; readonly maxKm: number }`
  - `DEFAULT_PLACEMENT_TOLERANCE: PlacementTolerance = { factor: 0.3, minKm: 25, maxKm: 120 }`
  - `toleranceKm(areaKm2: number, tol: PlacementTolerance): number` (lanza si `minKm <= 0`, `maxKm < minKm`, `factor <= 0` o `areaKm2 < 0`)
  - `placementErrorKm(offset: Point, kmPerUnit: number): number`
  - `evaluatePlacement(offset: Point, kmPerUnit: number, toleranceKm: number): { readonly correct: boolean; readonly errorKm: number }`

- [ ] **Step 1: Tests que fallan.**
  - `toleranceKm`: `area 0` → 25; `area = (25/0.3)²` → 25 exacto; `(25/0.3)² × 1.01` → > 25; `area = 400²` → 120 exacto; `400² × 0.99` → < 120; área enorme → 120; configuraciones inválidas lanzan.
  - `evaluatePlacement` con `kmPerUnit = 6.853264` y tolerancia 50: `offset (0,0)` → correcto, error 0; error exactamente 50 → correcto; `50 × (1 − 1e-9)` → correcto; `50 × (1 + 1e-6)` → incorrecto; mismo módulo en 8 direcciones (0°, 45°, …) → mismo resultado y mismo `errorKm` (±1e-9).
  - El módulo no importa nada de `session.ts`, `place.ts` ni `gameSet.ts` (test que lee el fuente y comprueba los imports).
- [ ] **Step 2–4:** FALLA → implementar → PASA + `npm run check`.
- [ ] **Step 5:** Commit `feat(core): add configurable placement tolerance`.

**Aceptación:** límites y casos cercanos al umbral cubiertos (D7); tolerancia sin dependencias del motor de partidas.

### Task 3: Reglas de Place y elegibilidad documentada

**Files:**

- Create: `src/core/game/place.ts`, `src/core/game/place.test.ts`, `docs/geo/place-countries.md`
- Modify: `docs/geo/europa-territorios.md` (enlace a la nueva página)

**Interfaces:**

- Consumes: Tasks 1–2; `createRng`, `sampleWithoutReplacement`; `createSession`; `resolveGameSet`.
- Produces:
  - `interface PlaceRules extends SessionRules { version: 1; questionsPerGame: number; autoAdvanceMs: number; tolerance: PlacementTolerance; piecePolicy: PiecePolicy }` y `PLACE_RULES` (valores de Global Constraints).
  - `type PlaceExclusionReason = 'clipped' | 'impractical'`; `PLACE_EXCLUSIONS: Readonly<Record<string, PlaceExclusionReason>>`.
  - `placeableIds(set: GameSet, dataset: Pick<MapDataset, 'countries'>): readonly string[]` (orden del GameSet).
  - `createPlaceGame(set, dataset, seed, rules = PLACE_RULES): SessionState`.
  - `placeAnswerId(attempt: number): string` → `` `drop-${attempt}` ``.

- [ ] **Step 1: Tests que fallan.**
  - `PLACE_EXCLUSIONS` = exactamente `{ RUS: 'clipped', KAZ: 'clipped', VAT: 'impractical', MCO: 'impractical', SMR: 'impractical' }`.
  - Recuentos: `europe-m49` 40, `europe-extended` 42, `europe-with-transcontinental` 46; `LIE`, `AND`, `MLT`, `LUX` son elegibles.
  - Toda exclusión `clipped` corresponde a un país cuya `bbox` toca la cobertura (`0` o `width/height`), y ningún país elegible la toca (detecta futuros recortes).
  - `createPlaceGame` para los 3 GameSets y semillas `1, 2, 999`: 10 preguntas, sin repetidos, ninguna excluida; reproducible; semilla de referencia `1x9k2q` en `europe-extended` → lista exacta de 10 ids (fijada al implementar: el test protege la reproducibilidad, `version` sube si cambia).
  - `docs/geo/place-countries.md` contiene cada id de `PLACE_EXCLUSIONS` y cada país con `omittedPolygons` (test que lee el archivo).
- [ ] **Step 2–4:** FALLA → implementar (y escribir el documento: motivo de cada exclusión con sus medidas de la §7, tabla de geometrías omitidas de la §4.2 y cómo retirar una exclusión) → PASA + `npm run check`.
- [ ] **Step 5:** Commit `feat(core): add Place Countries rules and eligibility list`.

**Aceptación:** elegibilidad por lista explícita sin umbral de área (D5); documento y código no pueden divergir sin que falle un test.

### Task 4: Mapa solo con costas y prueba técnica de costuras (R1)

**Files:**

- Modify: `src/map/MapView.tsx`, `src/map/map.css`, `src/ui/global.css`
- Create: `scripts/browser/seams.mjs`; Modify: `scripts/browser/README.md`, `package.json` (`browser:seams`)

**Interfaces:**

- Produces: prop `land?: 'countries' | 'coastline'` (por defecto `'countries'`; añade la clase `map--coastline`); `HighlightKind` gana `'placed'` (relleno apagado `--map-placed`, sin trazo marcado).
- La prueba no añade código de depuración a la app: usa el explorador y añade la clase `map--coastline` por CDP (`document.querySelector('.map').classList.add('map--coastline')`). La pantalla de Place aún no existe en esta tarea.

- [ ] **Step 1:** `npm run build && npm run preview`; ejecutar `browser:check` y `browser:locate` → 36/36 y 23/23 (línea base).
- [ ] **Step 2:** Escribir `seams.mjs`: calcula en Node, con `europe.json`, ≥ 200 puntos de fronteras terrestres compartidas (vértices de un país a < 0,01 unidades de un segmento de otro, p. ej. FRA–DEU, POL–DEU, ESP–PRT, AUT–CHE, BEL–NLD), y para DPR 1, 2 y 3 y tres zooms (vista inicial, ×4, ×16 centrado en cada muestra): captura y compara el píxel de cada punto (y ±1 px perpendicular) con el color de tierra; tolerancia ΔE (o diferencia por canal) ≤ 6. Se ejecuta en modo claro y oscuro. Antes de implementar el CSS → **FALLA** (las fronteras se ven).
- [ ] **Step 3:** Implementar `land="coastline"` en CSS: `.map--coastline .map__country` y variantes `--context`/`--territory` con `fill: var(--map-land); stroke: var(--map-land); stroke-width: 1px; vector-effect: non-scaling-stroke`.
- [ ] **Step 4:** `browser:seams` PASA en Chromium; `browser:check` 36/36 y `browser:locate` 23/23 sin tocar sus scripts; `npm run check`.
- [ ] **Step 5:** Si **no** pasa con el trazo del mismo color: parar, documentar la evidencia (capturas fuera del repo) y pedir aprobación para la capa de tierra fusionada (P5). No continuar con la Task 9.
- [ ] **Step 6:** Commit `feat(map): add coastline-only land style`.

**Aceptación:** prueba automática de costuras en verde; Explorar y Locate sin cambios. Queda pendiente la verificación en Safari iPhone (lista manual).

### Task 5: Máquinas puras de arrastre y auto-pan

**Files:**

- Create: `src/map/grab.ts`, `src/map/grab.test.ts`, `src/map/edgePan.ts`, `src/map/edgePan.test.ts`

**Interfaces:**

- Consumes: `Camera`, `screenToMap` (`core/camera/camera.ts`); `TAP_SLOP_PX` (`map/gestures.ts`).
- Produces (`grab.ts`):
  - `type GrabState = { kind: 'idle' } | { kind: 'pending' | 'dragging'; pointerId: number; startScreen: Point; lastScreen: Point; grabMap: Point; startOffset: Point }`
  - `grabDown(pointerId, screen: Point, camera: Camera, startOffset: Point): GrabState` (→ `pending`)
  - `grabMove(s: GrabState, pointerId, screen: Point): GrabState` (`pending` → `dragging` al superar `TAP_SLOP_PX`; otros punteros: sin cambios)
  - `grabOffset(s: GrabState, camera: Camera, liftPx: number): Point | null` = `startOffset + (screenToMap(camera, lastScreen) − grabMap) + [0, −liftPx / camera.k]` si `dragging`; `startOffset` si `pending`; `null` si `idle`.
  - `grabRelease(s, pointerId): { state: GrabState; moved: boolean }` (`moved` = estaba en `dragging`)
  - `grabHandoff(s): { state: { kind: 'idle' }; pointer: { id: number; screen: Point } | null }` (para construir el pinch)
- Produces (`edgePan.ts`):
  - `interface Area { x0: number; y0: number; x1: number; y1: number }`
  - `edgePanVelocity(p: Point, area: Area, marginPx: number, maxSpeed: number): Point`: velocidad de la **cámara** en px/s (cerca del borde izquierdo → `vx > 0`, el contenido se desplaza a la derecha y se ve más a la izquierda); `(0,0)` fuera de la zona; lineal con la profundidad; techo `maxSpeed` por eje.
  - `edgePanArmed(armed: boolean, p: Point, area: Area, marginPx: number): boolean` (se arma al estar fuera de la zona; una vez armado sigue armado).
  - `edgePanStep(v: Point, dtMs: number): Point` (desplazamiento con `dt` limitado a 50 ms).

- [ ] **Step 1: Tests que fallan.**
  - `grab`: moverse 5 px → sigue `pending` y `grabOffset` = `startOffset`; 7 px → `dragging`; offset tras 100 px a `k = 2` = `startOffset + 50` unidades; 50 movimientos pequeños que vuelven al origen → offset exacto al inicial (sin deriva); **zoom durante arrastre:** `zoomAt` con el puntero quieto como foco → `grabOffset` idéntico antes y después (±1e-9); **pan durante arrastre:** cámara desplazada 30 px con el puntero quieto → la pieza se mueve 30 px en pantalla con el puntero (`mapToScreen` del punto agarrado = puntero); `liftPx 48` → desplazamiento de `48 / k` unidades hacia arriba, distinto con `k = 1` y `k = 4`, y en pantalla siempre 48 px; `grabHandoff` desde `pending` y desde `dragging` devuelve el puntero con su `lastScreen` y estado `idle`; `grabRelease` de otro `pointerId` no cambia nada.
  - `edgePan`: centro → `(0,0)`; a 0 px del borde izquierdo → `(maxSpeed, 0)`; a 20 px de 40 → mitad; esquina → ambos ejes; área con márgenes (`y0 = 80`, `y1 = h − 72`): un punto en `y = 90` está en la zona superior; `edgePanArmed(false, punto en zona)` → `false`; tras pasar por fuera → `true`; `edgePanStep(v, 200)` usa 50 ms.
- [ ] **Step 2–4:** FALLA → implementar → PASA + `npm run check` (los tests de `gestures.ts` siguen intactos).
- [ ] **Step 5:** Commit `feat(map): add pure drag and edge auto-pan state machines`.

**Aceptación:** las reglas de la §5.2, §5.3 y §5.5 están en funciones puras con tests; ningún archivo existente cambia.

### Task 6: Extensiones genéricas de `MapView`

**Files:**

- Modify: `src/map/MapView.tsx`, `src/map/map.css`

**Interfaces:**

- Consumes: Task 5; `pointerDown` de `gestures.ts` (para la cesión a pinch).
- Produces (todas opcionales):
  - `layer?: ReactNode` (dentro de `<g ref={sceneRef}>`, tras los resaltados y antes de `CoverageFade`).
  - `selectable?: boolean` (por defecto `true`; `false` → `pointerUp` con toque no llama a `hitTest`, ni `onSelect`, ni candidatos).
  - `grab?: MapGrab` con
    ```ts
    interface MapGrab {
      hits(mapPoint: Point, camera: Camera): boolean;
      offset(): Point; // offset confirmado al empezar
      liftPx(pointerType: string, camera: Camera): number; // 0 = sin elevación
      clamp(offset: Point): Point;
      onDrag(offset: Point | null): void; // cada fotograma; null = fin
      onDragEnd(offset: Point): void; // soltar, cancelar o ceder: la pieza queda ahí
      insets: { top: number; right: number; bottom: number; left: number };
    }
    ```
  - `focusRequest` acepta `bounds?: BBox` (si está, se encuadra esa caja en lugar de la del país).
  - `ref?: Ref<MapHandle>` con `MapHandle { getView(): { camera: Camera; viewport: Viewport } | null; screenToMapDelta(dx: number, dy: number): Point }`.
- Comportamiento: `pointerdown` sin otros punteros y `grab?.hits(...)` → `grabDown`; los movimientos de ese puntero no llegan a `gestures`; un segundo `pointerdown` → `grabHandoff` + `onDragEnd(último offset)` + gesto de pinch construido con `pointerDown` para ambos punteros y la cámara actual; mientras `dragging`, un bucle `requestAnimationFrame` aplica auto-pan (`edgePanArmed`/`edgePanVelocity`/`edgePanStep` + `panBy`) y en **cada** `draw()` con arrastre activo se llama `onDrag(clamp(grabOffset(...)))`; `ResizeObserver` y `pointercancel`/`lostpointercapture` del puntero agarrado → `onDragEnd` sin validar; elevación animada 0→48 px en 120 ms (0 con `prefers-reduced-motion`: directo a 48).

- [ ] **Step 1:** Línea base: `browser:check` 36/36, `browser:locate` 23/23.
- [ ] **Step 2:** Implementar. Sin props nuevas, el camino de código debe ser el actual (el grab solo se evalúa si `grab` existe; `selectable` por defecto `true`).
- [ ] **Step 3:** `npm run check`, `npm run build`, `browser:check` 36/36, `browser:locate` 23/23, `browser:perf explorer` y `browser:perf locate` sin regresión (≥ 59 fps, p95 ≤ 10 ms con CPU ×4).
- [ ] **Step 4:** Commit `feat(map): add optional drag layer, grab delegation and coastline focus to MapView`.

**Aceptación:** Explorar y Locate idénticos (regresión en verde y sin cambios en sus scripts). El arrastre real se verifica en la Task 11.

### Task 7: Interfaz compartida entre Locate y Place (D11)

**Files:**

- Create: `src/features/game/launch.ts` (+ test, movido desde `features/locate/launch.ts`), `src/features/game/share.ts` (+ test), `src/features/game/progress.ts` (+ test), `src/features/game/GameHud.tsx`, `src/features/game/GameSetup.tsx`, `src/features/game/ResultsSummary.tsx`, `src/features/game/Game.css`
- Modify: `src/features/locate/*`, `src/App.tsx`, `src/i18n/messages.{es,en}.ts`, `scripts/browser/locate.mjs` (solo selectores CSS si cambian nombres de clase)
- Delete: `src/features/locate/launch.ts`, `launch.test.ts` (movidos)

**Interfaces:**

- Produces:
  - `type GameMode = 'locate' | 'place'`; `readLaunchParams(search): LaunchParams` con `mode: GameMode | null` (`mode=place` reconocido).
  - `shareUrl(origin: string, mode: GameMode, setId: string, seed: number): string`.
  - `hasProgress(session: SessionState): boolean` (movida desde `locateGame.ts`, misma semántica).
  - `GameHud` (props: `progress`, `total`, `attemptsLeft`, `maxAttempts`, `score`, `progressMade`, `onRestart`, `onAbandon`, `children` = contenido de la pregunta).
  - `GameSetup` (props: `title`, `ruleTexts: readonly string[]`, `setId`, `seed`, `notices`, `onStart`, `onBack`).
  - `ResultsSummary` (props: `summary`, `link`, `onPlayAgain`, `onReplay`, `onHome`, `children` = lista de errores del modo).
  - `t.game.*` con los textos compartidos (menú, reiniciar, abandonar, confirmaciones, sí/no, continuar, empezar, conjunto, avisos de semilla y conjunto, «Partida X», progreso, intentos, puntos) con **el mismo texto en español** que hoy; `t.locate.*` conserva solo lo propio.
- [ ] **Step 1:** Tests que fallan: `readLaunchParams('?mode=place&set=europe-m49&seed=1x9k2q')` → `mode 'place'`; `?mode=otro` → `null`; los casos de S3 se conservan; `shareUrl(..., 'place', ...)` → `?mode=place&set=…&seed=…`; `hasProgress` (casos movidos).
- [ ] **Step 2–3:** FALLA → implementar y mover; Locate usa los componentes compartidos.
- [ ] **Step 4:** `npm run check`, build, `browser:check` 36/36, `browser:locate` 23/23. Si cambian clases CSS, el diff de `locate.mjs` solo puede tocar selectores (ninguna aserción, texto ni espera).
- [ ] **Step 5:** Commit `refactor(game): share setup, HUD and results between game modes`.

**Aceptación:** comportamiento de Locate idéntico; sin "modo de juego genérico": cada pantalla de partida sigue siendo propia.

### Task 8: Reductor de Place e integración con datos reales

**Files:**

- Create: `src/features/place/placeGame.ts`, `src/features/place/placeGame.test.ts`, `src/core/game/place.integration.test.ts`

**Interfaces:**

- Consumes: Tasks 1–3; `submitAnswer`, `nextQuestion`; `pointInPolygon`.
- Produces:
  - `interface PlaceAttempt { offset: Point; errorKm: number; landedOn: string | null }`
  - `interface PlaceQuestionLog { questionId: string; attempts: readonly PlaceAttempt[]; outcome: 'correct' | 'revealed' }`
  - `type PlaceFeedback = { kind: 'correct'; points: number } | { kind: 'wrong'; attemptsLeft: number } | { kind: 'revealed'; id: string }`
  - `interface PlaceGameState { gameKey; session; piece: Piece; offset: Point | null; dragging: boolean; movedSinceCheck: boolean; attempts: readonly PlaceAttempt[]; log: readonly PlaceQuestionLog[]; placed: readonly string[]; feedback: PlaceFeedback | null; focus: { id: string; nonce: number; bounds: BBox } | null }`
  - `type PlaceAction = { type: 'spawn'; viewCentre: Point } | { type: 'drag-start' } | { type: 'drag-end'; offset: Point } | { type: 'nudge'; offset: Point } | { type: 'check' } | { type: 'next'; expectedIndex: number }`
  - `initPlaceGame(set, dataset, seed, gameKey, rules = PLACE_RULES): PlaceGameState`; `placeGameReducer(dataset, rules)`; `canCheck(state): boolean`; `placeHighlights(state): ReadonlyMap<string, HighlightKind>`; `placeAutoAdvanceDelay(state, rules): number | null`; `landedOn(piece, offset, dataset): string | null`.
- Reglas del reductor: `spawn` → `offset = clampPieceOffset(viewCentre − bboxCentre(piece.bbox))`, `movedSinceCheck = true`; acciones de movimiento ignoradas fuera de `asking`; `check` solo si `canCheck` (`asking`, `offset ≠ null`, `!dragging`, `movedSinceCheck`); acierto → `offset = [0,0]` exacto; fallo → intento registrado, `movedSinceCheck = false`, feedback sin país ni distancia; tercer fallo → `offset = [0,0]`, `focus` con `bounds = piece.bbox`; `next` → `placed` incluye la pregunta cerrada, pieza nueva, `offset = null`.
- [ ] **Step 1: Tests que fallan** (dataset real):
  - `check` sin `spawn` o sin mover tras un fallo → estado idéntico (sin coste); durante `dragging` → ignorado.
  - Offset a 0,9 × tolerancia → `correct`, 100 puntos, `offset` exactamente `[0,0]`; a 1,1 × → `wrong`, `attemptsLeft 2`, el feedback **no** tiene campos de país ni distancia (comprobación de claves).
  - Tres fallos → `revealed`, `focus.bounds` = `piece.bbox` (para ESP no incluye Canarias).
  - `landedOn`: pieza de BEL desplazada al centro de Alemania → `DEU`; al mar → `null`; centro sobre San Marino con la pieza de otro país → `SMR` (respeta el hueco de Italia).
  - `next` duplicado con el mismo índice → avanza una vez; `placed` crece y sus países salen en `placeHighlights` como `'placed'`.
  - Elevación: un `drag-end` con el offset que incluye la elevación es el que se evalúa (no se resta nada).
  - Integración (`place.integration.test.ts`): 3 conjuntos × 20 semillas: 10 preguntas colocadas a 0,9 × tolerancia en dirección aleatoria (RNG con semilla) → 1000 puntos; a 1,1 × en las tres → 0 puntos y 10 reveladas; tabla de tolerancias por país = la de §6.1 (±0,5 km).
- [ ] **Step 2–4:** FALLA → implementar → PASA + `npm run check`.
- [ ] **Step 5:** Commit `feat(place): add Place game reducer`.

**Aceptación:** toda la lógica de la partida es pura y probada; la sesión de S3 no cambia.

### Task 9: Pantalla de partida de Place

**Files:**

- Create: `src/features/place/PlaceGame.tsx`, `src/features/place/PieceLayer.tsx`, `src/features/place/PieceThumbnail.tsx`, `src/features/place/Place.css`
- Modify: `src/App.tsx`, `src/features/home/Home.tsx`, `src/i18n/messages.{es,en}.ts`, `src/ui/global.css` (tokens de pieza, huella y `placed`, claro y oscuro)

**Interfaces:**

- Consumes: Tasks 6–8.
- Produces: pantallas `place-setup`, `place-game` (`key={gameKey}`) y entrada desde `?mode=place`; botón «Colocar países» en inicio; `t.place.*`.
- Comportamiento (spec §5, §8, §9): `MapView` con `land="coastline"`, `selectable={false}`, `markers={{ maxVisibleSpan: 0 }}`, `layer={<PieceLayer …/>}`, `grab`, `focusRequest` con `bounds`; al empezar cada pregunta, `spawn` con el centro de la vista (`ref.getView()`) y, si la pieza supera el 60 % del lado corto, encuadre que la haga caber; `PieceLayer` escribe su `transform` por ref en `onDrag` (sin `setState` por movimiento), dibuja sombra falsa, halo < 44 px y huellas de los intentos fallidos; `PieceThumbnail` en el `GameHud`: botón «Traer pieza» con control de teclado (flechas 8 px / Mayús 1 px vía `screenToMapDelta`, Enter = comprobar); franja inferior con «Comprobar» (deshabilitado según `canCheck`) y feedback; sacudida, encaje y vuelo con `transform`/opacidad, respetando `prefers-reduced-motion`; avance automático con temporizador por `useEffect` y `next(expectedIndex)`; Enter global solo si el foco no está en un botón.
- Textos (es): «Colocar países», «Coloca», «Comprobar», «Traer pieza», «No es ahí. Te queda 1 intento.» / «No es ahí. Te quedan N intentos.», «¡Correcto! +N», «Era aquí: X.», reglas «10 países · 3 intentos cada uno · 100, 60 o 30 puntos según el intento.», nota «Arrastra la silueta hasta su sitio y pulsa Comprobar.».
- [ ] **Step 1:** Implementar (la lógica ya está probada en la Task 8; aquí solo se conecta).
- [ ] **Step 2:** `npm run check`, build, `browser:check` 36/36, `browser:locate` 23/23; prueba manual rápida en navegador de escritorio y en móvil emulado (arrastrar, comprobar, revelar), con capturas fuera del repo.
- [ ] **Step 3:** Commit `feat(place): add Place Countries game screen`.

**Aceptación:** partida completa jugable con ratón y con táctil emulado; ningún texto revela posición.

### Task 10: Resultados de Place

**Files:**

- Create: `src/features/place/PlaceResults.tsx`, `src/features/place/results.ts`, `src/features/place/results.test.ts`
- Modify: `src/App.tsx`, `src/i18n/messages.{es,en}.ts`

**Interfaces:**

- Produces: `placeMistakes(log): readonly PlaceQuestionLog[]` (preguntas con algún intento fallido); `formatErrorKm(km: number): number` (redondeo a 10 km); `placeReview(log: PlaceQuestionLog, dataset)` → resaltado del país (`revealed`) y huellas de los intentos.
- [ ] **Step 1:** Tests que fallan: `formatErrorKm(334)` → 330, `(335)` → 340; `placeMistakes` excluye aciertos al primer intento; texto «Polonia: a 340 km (sobre Alemania), a 80 km (en el mar)» a partir de un registro fijo.
- [ ] **Step 2–4:** FALLA → implementar con `ResultsSummary` → PASA + `npm run check`, build, regresión.
- [ ] **Step 5:** Commit `feat(place): add Place results with distance review`.

**Aceptación:** los km solo aparecen en resultados (D9); el enlace reproduce la partida.

### Task 11: Comprobaciones en navegador, rendimiento, documentación y revisión

**Files:**

- Create: `scripts/browser/place.mjs`
- Modify: `scripts/browser/perf.mjs` (escenario `place`), `scripts/browser/README.md`, `package.json` (`browser:place`), `CLAUDE.md` (comandos), `docs/superpowers/plans/2026-11-01-s4-place-countries.md` (sección «Estado»)

- [ ] **Step 1:** `place.mjs` (escritorio 1280×800 y móvil 390×844 con táctil), semilla fija; comprobaciones:
  1. Mapa sin fronteras (clase `map--coastline`) y sin marcadores.
  2. Toque junto a San Marino a escala regional → la cámara no cambia y no aparece `.map__candidates`.
  3. Arrastrar la pieza con ratón a 0,9 × tolerancia y comprobar → +100, avance único.
  4. Soltar sin comprobar → intentos intactos; «Comprobar» deshabilitado tras un fallo hasta mover.
  5. Fallo → texto sin nombres de país ni «km».
  6. Táctil: un dedo sobre la pieza + segundo dedo → la pieza conserva su posición (±0,5 px en pantalla) y la cámara cambia de escala.
  7. Rueda durante un arrastre → la pieza sigue bajo el cursor (±1 px).
  8. Auto-pan: mantener el puntero a 10 px del borde derecho 1 s → la cámara se desplaza y la pieza sigue bajo el puntero; agarrar una pieza junto al borde sin moverla → la cámara no se desplaza (armado).
  9. Pieza pequeña (LUX) en táctil: el centro dibujado queda 48 px por encima del dedo y `Comprobar` acierta con esa posición.
  10. Tres fallos → revelación con «Continuar»; partida completa → resultados con km; «Traer pieza» devuelve la pieza a la vista tras un pan lejano.
  11. Redimensionar la ventana en mitad de un arrastre → arrastre cancelado sin validar, sin errores.
  12. Sin errores de ejecución.
- [ ] **Step 2:** `perf.mjs place`: arrastre continuo 5 s y auto-pan 3 s, CPU ×1 y ×4, escritorio y móvil → < 1 % de fotogramas perdidos, p95 ≤ 16 ms.
- [ ] **Step 3:** Regresión completa: `npm run check`, build, `browser:check` 36/36, `browser:locate` 23/23, `browser:seams`, `browser:place`, perf de explorer y locate sin regresión.
- [ ] **Step 4:** Revisión independiente de toda la rama (superpowers:requesting-code-review, modelo más capaz) con esta sección «Review Focus»; correcciones importantes con TDD.
- [ ] **Step 5:** Actualizar «Estado» del plan y documentación; commit `test(place): add browser checks and performance scenario for Place`.

**Aceptación:** todo en verde y medido; lista manual de iPhone entregada al usuario.

## Pruebas manuales en iPhone real

1. Arrastrar piezas grandes (Francia, Noruega) y pequeñas (Luxemburgo, Liechtenstein, Malta) en la vista general y con zoom: halo visible, elevación natural, sin tirones.
2. Con un dedo sobre la pieza, poner un segundo dedo y hacer pinch: la pieza no salta; después, un dedo mueve el mapa.
3. Auto-pan hacia los cuatro bordes, junto a la barra superior y la franja inferior; el gesto de "atrás" de Safari no se dispara desde el borde izquierdo.
4. Rotar durante un arrastre, durante el encaje y durante la revelación: la pieza no se pierde; «Traer pieza» funciona.
5. Mapa sin costuras visibles a ningún zoom (pantalla retina), en modo claro y oscuro.
6. Soltar por accidente no cuesta intentos; «Comprobar» se habilita solo tras mover.
7. Los países colocados se ven discretos y no interfieren al arrastrar ni al hacer pan.
8. Fluidez con Noruega, Reino Unido y Grecia en arrastre y auto-pan.
9. Sensación de las tolerancias: Luxemburgo (25 km), Bélgica (52), Eslovenia (43), Alemania (120). Anotar las que parezcan injustas.
10. Explorar y Locate: repaso rápido sin cambios.
11. Resultados con km; el enlace copiado reproduce la partida en Safari.

## Revisión crítica del plan

Errores geométricos y de interacción encontrados al revisar el diseño, y dónde quedan resueltos:

| #   | Problema                                                                                                          | Resolución                                                                                 |
| --- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| 1   | La elevación era solo visual: se validaría una posición 48 px distinta de la dibujada.                            | La elevación forma parte de `offset`, convertida con la `k` de cada fotograma (Task 5).    |
| 2   | Calcular el arrastre sumando incrementos acumula deriva y se desincroniza si la cámara cambia.                    | `offset` siempre desde el inicio del arrastre; recalculado en cada `draw()` (Tasks 5–6).   |
| 3   | Tolerancia basada en `CountryShape.areaKm2` (fuente sin recortar, con islas omitidas).                            | Área proyectada de los polígonos incluidos (Task 1).                                       |
| 4   | `kmPerUnit` es exacto para áreas pero no para distancias.                                                         | Comparación coherente en km nominales; km de resultados redondeados (spec §6.1).           |
| 5   | El encuadre al revelar usaba la caja del país: España con Canarias encuadraría medio Atlántico.                   | `focusRequest.bounds` = caja de la pieza (Tasks 6 y 8).                                    |
| 6   | La pieza aparecía centrada por su `labelPoint` (polo de inaccesibilidad), descentrado en Noruega o Croacia.       | Se centra por la caja de la pieza (Task 8).                                                |
| 7   | Toques en el mapa en Place abrirían el selector de candidatos o el zoom contextual cerca de microestados: pista.  | `selectable={false}` (Tasks 6 y 11).                                                       |
| 8   | La pieza podía arrastrarse fuera de la cobertura, donde la cámara no llega.                                       | `clampPieceOffset` (Task 1).                                                               |
| 9   | `wrongAnswers` de la sesión contiene `drop-n`: reutilizar `reviewHighlights` de Locate pintaría ids inexistentes. | Place usa su propio registro de intentos (Tasks 8 y 10).                                   |
| 10  | `landedOn` en un enclave (San Marino dentro de Italia).                                                           | `pointInPolygon` con regla par-impar, test específico (Task 8).                            |
| 11  | Agarrar una pieza junto al borde activaría el auto-pan sin querer.                                                | Armado (Task 5).                                                                           |
| 12  | El auto-pan midiendo el borde del SVG ignoraría la barra y la franja que lo tapan.                                | `insets` en `MapGrab` (Task 6).                                                            |
| 13  | Un pinch iniciado con un dedo sobre la pieza la movería unos píxeles.                                             | La pieza no se mueve hasta superar 6 px; cesión desde `pending` (Task 5).                  |
| 14  | Teclado: el SVG es `aria-hidden`, una pieza enfocable dentro sería inaccesible.                                   | La miniatura del HUD es el control de teclado (spec §5.4, Task 9).                         |
| 15  | Enter global que también actúa con un botón enfocado (menor de S3) provocaría dobles comprobaciones.              | Enter solo si el foco no está en un botón; `check` idempotente vía `canCheck` (Tasks 8–9). |
| 16  | El trazo del mismo color engorda ligeramente las costas e islas diminutas.                                        | 1 px que no escala: imperceptible; se revisa en las capturas de `browser:seams`.           |
| 17  | Cambiar exclusiones o política cambia las partidas de una semilla.                                                | Semilla de referencia fijada en tests y `version` (Task 3).                                |

Riesgos que requieren prueba técnica específica: costuras (Task 4, antes de construir la pantalla), cesión a pinch y estabilidad bajo cambios de cámara (Tasks 5 y 11), auto-pan (Tasks 5 y 11), rendimiento del arrastre (Task 11) y, solo en iPhone, elevación, gesto de "atrás" de Safari y costuras en Safari.

## Criterios de cierre de S4

- Tareas 1–11 completadas con sus commits locales; `npm run check`, build y todos los scripts de navegador en verde; rendimiento sin regresión.
- Revisión independiente sin hallazgos críticos o importantes pendientes.
- Explorar y Locate sin cambios de comportamiento (mismos 36 y 23 resultados).
- Sin push, merge ni despliegue sin autorización.
