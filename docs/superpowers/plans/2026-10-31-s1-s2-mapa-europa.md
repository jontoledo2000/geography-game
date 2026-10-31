# S1 + S2 — Pipeline geográfico y mapa interactivo de Europa — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Generar desde Natural Earth un dataset de Europa pre-proyectado y validado (S1) y construir sobre él un mapa SVG con pan, zoom y selección precisa de países en ratón y táctil (S2).

**Architecture:** Un pipeline Node (TypeScript ejecutado con el type-stripping nativo de Node 24) descarga Natural Earth v5.1.2, proyecta (LAEA Europa), simplifica preservando topología, calcula metadatos y escribe `src/data/europe.json`. `src/core` contiene tipos, geometría plana, cámara y hit testing en TS puro, usados tanto por el pipeline (validación) como por la app. `src/map` solo dibuja y traduce pointer events a operaciones de cámara.

**Tech Stack:** React 19, Vite 8, TypeScript 6.0, Vitest 5, Node 24. Pipeline (solo devDependencies, aprobadas; licencia y compatibilidad se verifican antes de instalar): `d3-geo`, `topojson-server`, `topojson-simplify`, `topojson-client`, `polylabel`, `@types/node` y tipos correspondientes.

**Spec:** prompt de inicialización de la Fase 0 (secciones 2, 6, 7, 8) + `docs/decisions/0001-stack-inicial.md` + `CLAUDE.md`.

## Estado

**S1 (Tasks 1–4): completada** en `feat/s1-geo-pipeline` (2026-10-31). Cambios respecto al plan original, decididos durante la ejecución:

- Coordenadas con **3 decimales** (no 2): con 1 unidad ≈ 6,85 km, 2 decimales (≈ 69 m) deformaban Mónaco y el Vaticano.
- `MapDataset` separa **cobertura** (`width × height`, derivada de anclajes geográficos) de **`initialView`**; Canarias, Madeira y Azores están en los datos.
- `CountryShape` sin `playable`; añade `sourceIds` (procedencia) y `sovereignId` (territorios). Lo jugable lo deciden los **GameSets** (`src/core/game/gameSet.ts`, `src/data/gameSets.ts`).
- Ids: `idOverrides[ADM0_A3] ?? ISO_A3_EH`; el build falla ante fusiones o estados no decididos explícitamente.
- Simplificación: protección de anillos pequeños además de países pequeños; métrica de **desviación posicional** (Hausdorff dirigida) además del área. `minWeight = 0.02` (489 KB gzip; el objetivo de 400 KB es orientativo).
- Resultados y limitaciones: `data-pipeline/README.md`.

Algoritmo de selección de microestados **revisado** (Task 6) y aprobado el 2026-10-31.

**S2 (Tasks 5–8): implementada** en la misma rama (2026-10-31), pendiente de verificación manual en iPhone. Cambios respecto al plan:

- **`focus` local** en `ambiguous`: caja alrededor del puntero y de los marcadores en competencia (ampliada por el radio táctil), no la unión de los `bbox` completos (que junto al Vaticano sería toda Italia). `zoomToFocus` (core) calcula el zoom contextual (≥ 2×); devuelve `null` en el zoom máximo y la UI ofrece entonces un **selector de candidatos**. `maxK = 32 · minK` depende del viewport: el Vaticano (0,019 unidades) necesita marcador incluso con zoom máximo en cualquier pantalla, y en móvil también Mónaco y Gibraltar (en vertical); en el zoom máximo, tocar junto a ellos abre el selector de candidatos; los marcadores solapados (Jersey/Guernsey en móvil) se resuelven con 1–2 zooms contextuales (test).
- Cámara: además `resizeCamera` (mantiene el centro al rotar/redimensionar) e `interpolateCamera` (animaciones con zoom geométrico).
- Gestos: máquina de estados pura en `src/map/gestures.ts` con tests (tap/arrastre, pinch, levantar un dedo, cancelación de un puntero, re-anclaje cuando la cámara cambia fuera del gesto: rueda, botones, animación, rotación).
- `hitTest` recibe la cobertura: fuera de ella no se selecciona nada (la geometría está recortada en su borde).
- Revisión independiente: sin defectos graves; 12 hallazgos menores, corregidos salvo la selección de países con teclado (pendiente, ver resumen de S2).
- Bordes de la cobertura difuminados hacia el mar (`CoverageFade`): en móvil vertical se ve más allá de la cobertura.
- El dataset se carga como chunk aparte (`import()`): shell 75 KB gzip.
- Comprobaciones añadidas: `src/data/anomalies.test.ts` (ids esperados, picos, anillos degenerados, paths válidos) y vista previa visual versionada `data-pipeline/reports/europe.preview.svg` (`npm run data:preview`, test de frescura); `scripts/browser/` (34 comprobaciones de interacción y medición de fps en Chromium headless).
- Rendimiento medido: `docs/perf/2026-10-31-s2-mapa-europa.md` (~60 fps en escritorio y móvil emulado, CPU ×1 y ×4). iPhone real: pendiente.

## Global Constraints

- `src/core` sin React, sin DOM, sin dependencias externas en tiempo de ejecución.
- La app no proyecta: consume coordenadas planas ya proyectadas.
- Fuente: Natural Earth **v5.1.2**, `geojson/ne_10m_admin_0_countries.geojson`, URL fijada al tag, verificada con SHA-256.
- Proyección: `d3.geoAzimuthalEqualArea` **esférica** centrada en 10°E 52°N (mismo centro que ETRS89-LAEA / EPSG:3035, pero **no** idéntica: EPSG:3035 es elipsoidal; ver `docs/geo/europa-territorios.md`).
- Sistema de coordenadas del dataset: ancho 1000 unidades, origen arriba-izquierda, y hacia abajo; coordenadas redondeadas a 3 decimales.
- Presupuesto: `europe.json` ≤ 400 KB gzip.
- Objetivo táctil mínimo: 44 px (radio 22 px).
- Identificadores ISO 3166-1 alpha-3; excepción Kosovo `XKX`.
- **El dataset geométrico no decide qué es jugable.** Contiene todas las formas dentro de la extensión; qué países entran en una partida lo deciden los **GameSets** configurables. Ningún conjunto es definitivo en S1.
- Ninguna dependencia nueva sin aprobación; ninguna dependencia del pipeline importada desde `src/`.

## Review Focus

1. **Cambio de tamaño u orientación** (rotar el móvil, redimensionar ventana): la cámara se re-limita sin saltos y el país seleccionado sigue resaltado → test `clampCamera` tras cambio de viewport (Task 5).
2. **Pinch en el que se levanta un dedo**: el gesto continúa como pan sin salto → test de `pinch` + paso manual (Task 7).
3. **Trackpad de escritorio** (wheel con `ctrlKey` = pinch, deltas pequeños y continuos): zoom suave anclado al cursor → test `zoomAt` con factores cercanos a 1 (Task 5).
4. **Clic en el mar lejos de cualquier país**: `hitTest` devuelve `null`, la selección se limpia, no hay excepción → test (Task 6).
5. **`pointercancel`** (gesto del sistema en iOS, alerta, cambio de pestaña): el estado del gesto se resetea y no queda un pan "pegado" → paso manual (Task 7).

## Criterios geográficos y geopolíticos (se documentan en la Task 2, antes de cerrar ninguna lista)

Se documentarán en `docs/geo/europa-territorios.md`. **Recuento revisado:** la región Europa de la ONU (M49) tiene **43 Estados miembros + Santa Sede = 44**. La cifra "46" de la propuesta anterior salía de sumar Chipre (M49 lo clasifica en Asia Occidental) y Kosovo (fuera de M49): era un conjunto ampliado, no "los 44 de la ONU".

GameSets candidatos (ninguno es el definitivo; la elección del conjunto por defecto queda abierta):

| GameSet                        | Criterio                                                                        | Nº  |
| ------------------------------ | ------------------------------------------------------------------------------- | --- |
| `europe-m49`                   | Región Europa de UN M49 (43 miembros ONU + Santa Sede)                          | 44  |
| `europe-extended`              | `europe-m49` + Chipre (UE, Consejo de Europa) + Kosovo (reconocimiento parcial) | 46  |
| `europe-with-transcontinental` | `europe-extended` + Turquía, Georgia, Armenia, Azerbaiyán, Kazajistán           | 51  |

Reglas de representación (independientes de los GameSets):

| Caso                                                         | Propuesta                                                                                                   |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| Chipre                                                       | N. Chipre (`CYN`), zona de amortiguación ONU (`CNM`) y bases británicas (`ESB`, `WSB`) se fusionan en `CYP` |
| Kosovo                                                       | Forma propia, id `XKX`, `status: 'partially_recognized'`                                                    |
| Islas Feroe, Gibraltar, Åland, Isla de Man, Jersey, Guernsey | Formas propias, `status: 'territory'` (seleccionables; ningún GameSet candidato las incluye)                |
| Rusia y transcontinentales                                   | Recortados por la extensión del mapa                                                                        |
| Canarias, Madeira, Azores                                    | **Dentro de la cobertura** (en los datos), fuera de la vista inicial. Insets: decisión futura               |
| Cobertura / vista inicial                                    | Separadas: cobertura por anclajes geográficos; `initialView` Islandia–Volga, Chipre–Cabo Norte              |

Campo de Natural Earth para ids: `ADM0_A3` con tabla de excepciones (p. ej. `KOS` → `XKX`), porque `ISO_A3` vale `-99` en algunos países. Verificar en la Task 2.

---

## S1 — Pipeline geográfico

### Task 1: Modelo geográfico y geometría plana en `core`

**Files:**

- Create: `src/core/geo/types.ts`, `src/core/geo/geometry.ts`, `src/core/geo/svgPath.ts`
- Test: `src/core/geo/geometry.test.ts`, `src/core/geo/svgPath.test.ts`
- Modify: `vite.config.ts` (eliminar `passWithNoTests`)

**Interfaces:**

- Produces:
  - `type Point = readonly [x: number, y: number]`
  - `type Ring = readonly Point[]` (sin repetir el primer punto al final)
  - `type Polygon = readonly Ring[]` (`[exterior, ...huecos]`)
  - `type BBox = readonly [minX: number, minY: number, maxX: number, maxY: number]`
  - `type CountryStatus = 'sovereign' | 'partially_recognized' | 'territory'`
  - `interface CountryShape { id: string; name: string; status: CountryStatus; polygons: readonly Polygon[]; bbox: BBox; labelPoint: Point; areaKm2: number }`
  - `interface MapDataset { schemaVersion: 1; region: 'europe'; source: { name: string; version: string; url: string; sha256: string }; projection: { name: 'azimuthalEqualArea'; rotate: [number, number] }; width: number; height: number; countries: readonly CountryShape[] }`
  - `ringArea(ring: Ring): number` (con signo, fórmula del lazo)
  - `pointInPolygon(p: Point, polygon: Polygon): boolean` (regla par-impar sobre todos los anillos → los huecos funcionan)
  - `pointToSegmentDistance(p: Point, a: Point, b: Point): number`
  - `distanceToPolygon(p: Point, polygon: Polygon): number` (0 si está dentro)
  - `bboxOf(polygons: readonly Polygon[]): BBox`
  - `polygonsToSvgPath(polygons: readonly Polygon[]): string` (`M x,y L … Z` por anillo; un único `d` con `fill-rule="evenodd"`)

- [ ] **Step 1: Tests que fallan** — fixtures sintéticas: cuadrado 0..10; cuadrado con hueco 4..6 (enclave); multipolígono de dos islas.
  - `pointInPolygon([5,5], squareWithHole) === false`; `([2,2]) === true`; `([11,5]) === false`.
  - punto exactamente en el vértice o borde: no lanza excepción (resultado estable, cualquiera de los dos).
  - `distanceToPolygon([12,5], square) === 2`; `([5,5], square) === 0`.
  - `ringArea` de un cuadrado CCW 10×10 = `100`, el mismo CW = `-100`.
  - `polygonsToSvgPath([square]) === 'M0,0L10,0L10,10L0,10Z'`.
- [ ] **Step 2:** `npm test` → FALLA (módulos inexistentes).
- [ ] **Step 3:** Implementar. Eliminar `passWithNoTests` de `vite.config.ts`.
- [ ] **Step 4:** `npm run check` → PASA.
- [ ] **Step 5:** Commit (con autorización): `feat(core): add planar geometry model and primitives`

### Task 2: Descarga fijada y extracción de Europa

**Files:**

- Create: `data-pipeline/sources.ts` (URL, versión, SHA-256), `data-pipeline/fetch.ts`, `data-pipeline/europe.config.ts` (extensión, fusiones, overrides de ids y de estado), `src/core/game/gameSet.ts`, `src/data/gameSets.ts`, `docs/geo/europa-territorios.md`, `data-pipeline/README.md`
- Modify: `package.json` (devDependencies aprobadas + script `"data:fetch": "node data-pipeline/fetch.ts"`), `tsconfig.node.json` (incluir `data-pipeline`, `types: ["node"]`)
- Test: `src/core/game/gameSet.test.ts`

**Interfaces:**

- Produces: `fetchSource(): Promise<string>` → ruta local en `data-pipeline/.cache/`, verificando SHA-256 (falla si no coincide; primera ejecución imprime el hash para fijarlo).
- Produces: `europeConfig: { extent: { lon: [number, number]; lat: [number, number] }; merges: Readonly<Record<string, string>>; idOverrides: Readonly<Record<string, string>>; statusOverrides: Readonly<Record<string, CountryStatus>> }`
- Produces: `interface GameSet { readonly id: string; readonly name: string; readonly region: 'europe'; readonly criteria: string; readonly countryIds: readonly string[] }` y `resolveGameSet(set: GameSet, dataset: MapDataset): readonly CountryShape[]` (lanza si falta algún id o hay duplicados).
- Produces: `src/data/gameSets.ts` con los tres candidatos `europe-m49`, `europe-extended`, `europe-with-transcontinental`, cada uno con su `criteria` citando la fuente (M49, etc.).

- [ ] **Step 0: Verificar dependencias antes de instalar:** para cada paquete, `npm view <pkg> license version engines` y, si existe, el campo `types` o el paquete `@types/*`. Criterio: licencia permisiva (ISC/MIT/BSD), compatible con Node 24 y con ESM. Anotar el resultado en `data-pipeline/README.md`.
- [ ] **Step 1:** Instalar devDependencies aprobadas. Test de `resolveGameSet` con un dataset sintético: ids inexistentes y duplicados lanzan error; orden preservado.
- [ ] **Step 2:** `npm run data:fetch` → descarga en `.cache/`; segunda ejecución usa la caché.
- [ ] **Step 3:** Inspeccionar el GeoJSON: confirmar que existen VAT, MCO, SMR, LIE, AND, MLT; qué `ADM0_A3` tienen Francia, Noruega y Kosovo; si Italia tiene huecos para San Marino y el Vaticano. Anotar hallazgos en `docs/geo/europa-territorios.md`.
- [ ] **Step 4:** `npm run check` → PASA.
- [ ] **Step 5:** Commit: `feat(data): pin Natural Earth v5.1.2 source and Europe config`

### Task 3: Construcción del dataset

**Files:**

- Create: `data-pipeline/build.ts`, `src/data/europe.json` (generado, versionado)
- Modify: `package.json` (`"data:build": "node data-pipeline/build.ts"`)

**Interfaces:**

- Consumes: `fetchSource`, `europeConfig`, tipos de Task 1.
- Produces: `src/data/europe.json` que cumple `MapDataset`.

Orden de operaciones (decisión, no derivable de los tests):

1. Filtrar features dentro o cerca de la extensión; aplicar `idOverrides` y `merges` (unión de geometrías por id destino).
2. Proyectar con `geoAzimuthalEqualArea().rotate([-10, -52])`, `clipExtent` sobre la extensión proyectada y `fitWidth(1000, …)`.
3. Topología en coordenadas proyectadas (`topojson-server`), `presimplify` + `simplify` con peso mínimo planar (`topojson-simplify`). Las fronteras compartidas se simplifican una sola vez (sin huecos ni solapes entre vecinos). El peso se ajusta empíricamente: **el contrato es la validación de la Task 4**, no un número fijo.
4. Reconstruir features (`topojson-client`), normalizar orientación (exterior CCW, huecos CW) y redondear a 2 decimales.
5. `labelPoint = polylabel(polígono mayor)`; `areaKm2` con `geoArea` sobre la geometría original no simplificada × R².

- [ ] **Step 1:** `npm run data:build` → genera `src/data/europe.json`; imprime número de países, vértices totales y tamaño gzip.
- [ ] **Step 2:** Abrir una página de depuración temporal (o el test de la Task 4) para comprobar visualmente que no hay artefactos; ajustar el peso de simplificación.
- [ ] **Step 3:** Commit: `feat(data): build projected Europe dataset`

### Task 4: Validación automatizada del dataset

**Files:**

- Create: `data-pipeline/validate.test.ts`, `src/data/europe.test.ts`

**Interfaces:**

- Consumes: `src/data/europe.json`, funciones de Task 1, `europeConfig`, GeoJSON fuente en caché (los tests que lo necesitan se omiten con `it.skipIf` si falta la caché, avisando).

- [ ] **Step 1: Tests de integridad** (`src/data/europe.test.ts`, siempre se ejecutan):
  - ids únicos y `/^[A-Z]{3}$/`.
  - cada GameSet de `src/data/gameSets.ts` se resuelve contra el dataset sin error; los recuentos son 44 / 46 / 51.
  - todo anillo tiene ≥ 3 puntos, ninguna coordenada `NaN`, todas en `[0,width]×[0,height]`.
  - exteriores con `ringArea > 0`, huecos `< 0`.
  - `bbox` contiene todos los puntos; `pointInPolygon(labelPoint, …) === true` para algún polígono del país.
  - enclaves: `labelPoint` de SMR y VAT **no** está dentro de ITA; el de LSO no aplica (fuera de Europa); MCO no está dentro de FRA.
  - multipolígonos: GRC, HRV, NOR, DNK tienen > 1 polígono; MLT, ISL, IRL presentes.
  - tamaño: gzip de `europe.json` ≤ 400 KB.
- [ ] **Step 2: Tests de fidelidad** (`data-pipeline/validate.test.ts`, requieren caché): área proyectada simplificada vs. sin simplificar por país, desviación ≤ 2 % (≤ 5 % para países con `areaKm2 < 1000`); ningún país pierde todos sus polígonos.
- [ ] **Step 3:** `npm run check` → PASA. Si la fidelidad falla, ajustar la simplificación (Task 3), no los umbrales.
- [ ] **Step 4:** Evaluar si las convenciones del pipeline ya son estables para crear la skill `geo-data` con `skill-creator` (ver resumen de la Fase 0).
- [ ] **Step 5:** Commit: `test(data): validate Europe dataset integrity and fidelity`

---

## S2 — Mapa interactivo

### Task 5: Cámara en `core`

**Files:**

- Create: `src/core/camera/camera.ts`
- Test: `src/core/camera/camera.test.ts`

**Interfaces:**

- Produces:
  - `interface Camera { readonly x: number; readonly y: number; readonly k: number }` — `pantalla = mapa·k + (x, y)`
  - `interface Viewport { readonly width: number; readonly height: number }`
  - `interface CameraLimits { readonly bounds: BBox; readonly minK: number; readonly maxK: number }`
  - `screenToMap(c: Camera, p: Point): Point`, `mapToScreen(c: Camera, p: Point): Point`
  - `fitBounds(bounds: BBox, viewport: Viewport, paddingPx: number): Camera`
  - `limitsFor(bounds: BBox, viewport: Viewport, maxZoom: number): CameraLimits` — `minK` = k de `fitBounds(bounds, viewport, 0)`; `maxK = minK * maxZoom` (por defecto 32)
  - `clampCamera(c: Camera, limits: CameraLimits, viewport: Viewport): Camera` — k en `[minK, maxK]`; si el mapa es menor que el viewport en un eje, se centra; si es mayor, no deja ver más allá de `bounds`
  - `zoomAt(c: Camera, factor: number, screenPoint: Point, limits: CameraLimits, viewport: Viewport): Camera`
  - `panBy(c: Camera, dx: number, dy: number, limits: CameraLimits, viewport: Viewport): Camera`
  - `pinch(start: Camera, from: readonly [Point, Point], to: readonly [Point, Point], limits: CameraLimits, viewport: Viewport): Camera` — escala = razón de distancias; ancla = punto medio

- [ ] **Step 1: Tests que fallan:**
  - ida y vuelta: `screenToMap(c, mapToScreen(c, p)) ≈ p` para varias cámaras.
  - **invariante del ancla**: para `c2 = zoomAt(c, f, s, …)` sin recorte, `mapToScreen(c2, screenToMap(c, s)) ≈ s`; con `f ∈ {0.5, 0.98, 1.02, 2}` (trackpad incluido).
  - `zoomAt` nunca produce `k` fuera de `[minK, maxK]`.
  - `panBy` en el borde no deja ver fuera de `bounds`.
  - `clampCamera` tras pasar el viewport de 1200×800 a 390×844 devuelve una cámara válida (Review Focus 1).
  - `pinch` con `from === to` devuelve `start` (recortada); con distancia doble, `k` se duplica y el punto medio queda fijo.
- [ ] **Step 2:** `npm test` → FALLA. **Step 3:** Implementar. **Step 4:** `npm run check` → PASA.
- [ ] **Step 5:** Commit: `feat(core): add camera transforms, zoom, pan and pinch`

### Task 6: Hit testing en `core`

**Files:**

- Create: `src/core/geo/hitTest.ts`
- Test: `src/core/geo/hitTest.test.ts`

**Interfaces:**

- Consumes: Task 1, Task 5.
- Produces:
  - `interface HitOptions { readonly markerVisibleRadiusPx: number; readonly markerTouchRadiusPx: number; readonly minScreenSizePx: number; readonly coastTolerancePx: number }` — `DEFAULT_HIT_OPTIONS = { markerVisibleRadiusPx: 8, markerTouchRadiusPx: 22, minScreenSizePx: 12, coastTolerancePx: 8 }`
  - `needsMarker(country: CountryShape, k: number, opts: HitOptions): boolean` — `max(ancho, alto del bbox)·k < minScreenSizePx`
  - `type HitResult = { kind: 'country'; id: string; via: 'geometry' | 'marker' | 'tolerance' } | { kind: 'ambiguous'; ids: readonly string[]; focus: BBox } | { kind: 'none' }`
  - `hitTest(countries: readonly CountryShape[], camera: Camera, screenPoint: Point, opts?: HitOptions): HitResult`

Algoritmo (revisado tras S1: **la geometría inequívoca manda**; marcadores, tolerancias y zoom contextual solo resuelven dificultades de interacción):

1. **Geometría exacta**: prefiltrar por `bbox` y `pointInPolygon`. Los enclaves son huecos del contenedor, así que un punto dentro del Vaticano solo está dentro del Vaticano. → candidato `G` (o ninguno).
2. **Marcadores cercanos**: países con `needsMarker` cuyo `labelPoint` esté a ≤ `markerTouchRadiusPx` en pantalla → conjunto `M`.
3. Decisión:
   - Puntero sobre el **disco visible** de un marcador (≤ `markerVisibleRadiusPx`) → ese país, `via: 'marker'`. Es lo que el jugador ve y toca.
   - `G` existe y `M` está vacío → `G`, `via: 'geometry'`. Caso habitual; es inequívoco.
   - `G` existe y `M` no está vacío (p. ej. tocar Roma junto al Vaticano, fuera de su disco) → `ambiguous` con `ids = [G, ...M]` y `focus` = unión de sus `bbox`. **No se adivina.**
   - Sin `G` (mar) y exactamente un candidato entre `M` ∪ {países a ≤ `coastTolerancePx`} → ese país (`marker` o `tolerance`); varios → `ambiguous`; ninguno → `none`.
4. **Zoom contextual** (responsabilidad de la UI, Task 7): ante `ambiguous`, la cámara se acerca a `focus` hasta que los candidatos superen `minScreenSizePx` y dejen de necesitar marcador; el siguiente toque ya es geométrico. En modos de juego, la UI puede optar por un selector de candidatos en vez de zoom.

- [ ] **Step 1: Tests que fallan** (fixtures sintéticas + `europe.json` real):
  - fixture con enclave: clic dentro del hueco → el enclave (`geometry`); en el exterior lejos del enclave → el contenedor (`geometry`).
  - el `labelPoint` de cada país de `europe-with-transcontinental` que no necesita marcador, a la cámara de `fitBounds(initialView)` en 1280×800, devuelve `{ kind: 'country', id, via: 'geometry' }`. Objetivo: 100 %.
  - los 6 microestados (VAT, MCO, SMR, LIE, AND, MLT) son seleccionables en 390×844 (móvil) tocando el centro de su marcador (`via: 'marker'`).
  - **Roma** (Italia, a pocos píxeles del Vaticano pero fuera de su disco visible) a la cámara inicial → `ambiguous` con `ITA` y `VAT`; con zoom suficiente → `ITA` por geometría.
  - con zoom suficiente, un punto dentro del polígono de VAT → `VAT` por `geometry` (sin marcador).
  - un punto en el Atlántico lejos de la costa → `none` (Review Focus 4).
  - a 1 px de la costa de Malta con zoom alto → `MLT` por `tolerance`; un punto en el mar equidistante de dos países a menos de la tolerancia → `ambiguous`.
- [ ] **Step 2:** FALLA. **Step 3:** Implementar. **Step 4:** `npm run check` → PASA.
- [ ] **Step 5:** Commit: `feat(core): add hit testing with markers for small countries`

### Task 7: Renderizador SVG y gestos

**Files:**

- Create: `src/map/MapView.tsx`, `src/map/useCameraGestures.ts`, `src/map/map.css`

**Interfaces:**

- Consumes: `MapDataset`, Task 1 (`polygonsToSvgPath`), Task 5, Task 6.
- Produces: `MapView(props: { dataset: MapDataset; selectedId: string | null; onSelect: (id: string | null) => void })`

Decisiones de implementación:

- Capas: `<g>` de países (un `<path>` por país, `fill-rule="evenodd"`, `vector-effect="non-scaling-stroke"`), `<g>` de resaltado (copia del path seleccionado encima), `<g>` de marcadores (círculos para `needsMarker`, radio constante en pantalla).
- Paths calculados una vez con `useMemo`.
- **La cámara vive en un `ref`**: durante el gesto se aplica `transform` al `<g>` directamente en `requestAnimationFrame`, sin re-renderizar React por frame. El estado de React solo cambia al terminar el gesto (para recalcular marcadores) y con la selección.
- Pointer events en el `<svg>` raíz (nunca en paths individuales): clic = `pointerup` con desplazamiento < 6 px → `hitTest`; > 6 px → pan. Dos punteros → `pinch`; si se levanta uno, re-anclar el pan al puntero restante (Review Focus 2). `wheel` con `{ passive: false }`: `factor = Math.exp(-deltaY * 0.002)` (`ctrlKey` incluido). `pointercancel` resetea el gesto (Review Focus 5). `touch-action: none`.
- `HitResult`: `country` → `onSelect(id)`; `none` → `onSelect(null)`; `ambiguous` → zoom contextual animado a `focus` (sin cambiar la selección).
- `ResizeObserver` → `clampCamera` con el nuevo viewport.
- Botones +/− y "encuadrar" (accesibilidad y escritorio sin rueda).

- [ ] **Step 1:** Implementar y montar en `App.tsx` con `europe.json`.
- [ ] **Step 2:** `npm run check` → PASA.
- [ ] **Step 3: Verificación manual** (`npm run dev -- --host`): escritorio Chrome/Firefox (rueda, trackpad, arrastre, clic), Safari iOS y Chrome Android en la red local (pinch, levantar un dedo, tap en microestados, rotar pantalla). Anotar resultados en el resumen de la tarea.
- [ ] **Step 4:** Commit: `feat(map): render Europe SVG map with camera gestures`

### Task 8: Pantalla del explorador y medición de rendimiento

**Files:**

- Create: `src/features/map-explorer/MapExplorer.tsx`, `src/features/map-explorer/MapExplorer.css`
- Modify: `src/App.tsx`

**Interfaces:**

- Consumes: `MapView`, `europe.json`.
- Produces: pantalla a pantalla completa, responsive, con el nombre del país seleccionado y su `status` (soberano, reconocimiento parcial, territorio).

- [ ] **Step 1:** Implementar; diseño responsive (panel inferior en móvil, lateral en escritorio ≥ 900 px).
- [ ] **Step 2: Medición** con Chrome DevTools Performance: pan/zoom continuo 5 s en escritorio y con CPU ×4 más lenta. Criterio: ≥ 55 fps de mediana en escritorio, ≥ 45 fps con ×4 y en iPhone real. Si no se alcanza: documentar y abrir la decisión de Canvas (ADR).
- [ ] **Step 3:** `npm run check` y `npm run build` → PASAN.
- [ ] **Step 4:** Commit: `feat(explorer): add Europe map explorer screen`

---

## Criterio de cierre de S1 + S2

- `npm run check` y `npm run build` en verde.
- Todos los países de los GameSets candidatos seleccionables en su `labelPoint` (test), 6/6 microestados seleccionables en móvil (test).
- Objetivos de fps de la Task 8 medidos y anotados.
- Verificación manual en Safari iOS y Chrome Android completada.
- `docs/geo/europa-territorios.md` aprobado.
