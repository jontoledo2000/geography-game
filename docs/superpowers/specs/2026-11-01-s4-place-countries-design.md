# S4 — Place Countries: diseño

> Estado: **aprobado con ajustes** (2026-11-01). Rama: `feat/place-countries` (desde `main` = `a8b2c63`).
> D1–D11 aprobadas por el usuario (redacción de la §14). Las cuestiones **[P#]** de la §15 son interpretaciones o consecuencias de esas decisiones que conviene confirmar antes de programar.

## 1. Intención

Se muestra el nombre de un país y su **silueta**; el jugador la **arrastra** sobre el mapa de Europa hasta su posición real. Es el complemento de Locate: allí se reconoce un territorio ya dibujado; aquí se recuerda **dónde va una forma** y cómo encaja con sus vecinos.

Debe sentirse como un puzle casual: partidas cortas (10 países), gesto directo, acierto inmediato y visible, sin penalizar la torpeza del dedo pero sin regalar la respuesta.

**Objetivos**

- Reutilizar el motor de S3: sesión genérica, semillas, GameSets, geometría, cámara y gestos.
- Misma fluidez que S2/S3 (≈ 60 fps) en iPhone y escritorio, también durante el arrastre.
- Validación determinista y justa, independiente del zoom y del dispositivo.
- Explorar y Locate se comportan exactamente igual que hoy.

**No objetivos (S4)**

- Rotar o escalar la pieza, varias piezas a la vez, modo "rompecabezas completo".
- Bonus por precisión, cronómetro, rachas, estadísticas persistentes.
- Selector de idioma, sonido, hápticos.
- Corregir los problemas menores aplazados de S3 (salvo los que Place herede y haya que resolver en el código compartido; ver §10.3).

**Anti-objetivos** (fracaso aunque "funcione")

- Que el mapa, la pieza o el feedback indiquen dónde va el país antes de acertar o agotar intentos.
- Que el arrastre dé tirones en iPhone o que pan/zoom y arrastre se confundan.
- Que acertar dependa de alejar el zoom (trampa) o de la precisión de un píxel con el dedo en la vista general.
- Que la posición validada sea distinta de la que el jugador ve.

## 2. Alternativas de interacción

|                                         | **A. Bandeja → soltar = responder**                                         | **B. Pieza sobre el mapa + «Comprobar»** (aprobada, D1)                                                                          | **C. Mira fija: mover el mapa bajo la pieza**                                        |
| --------------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Cómo                                    | La silueta está en una tarjeta inferior; se arrastra y al soltar se evalúa. | La pieza aparece sobre el mapa, a escala del mapa, en el centro de la vista; se arrastra; permanece hasta ajustarla o comprobar. | La pieza queda fija en el centro de la pantalla; el jugador mueve el mapa bajo ella. |
| Sensación de arrastrar                  | Máxima                                                                      | Alta                                                                                                                             | Baja                                                                                 |
| Afinar en dos pasos (acercar → ajustar) | No: cada soltar gasta un intento                                            | Sí                                                                                                                               | Sí                                                                                   |
| Dedo tapando piezas pequeñas            | Problema serio                                                              | Mitigable (halo + elevación, §5.4)                                                                                               | No existe                                                                            |
| Conflicto arrastre / pan / pinch        | Medio                                                                       | Medio (reparto de punteros, §5.2)                                                                                                | Ninguno                                                                              |
| Escritorio con ratón                    | Muy natural                                                                 | Muy natural                                                                                                                      | Contraintuitivo                                                                      |
| Coste técnico                           | Arrastre HTML→SVG y cambio de escala                                        | Delegar un puntero de `MapView` a la pieza                                                                                       | Casi nulo                                                                            |
| Soltados accidentales                   | Cuestan intentos                                                            | No cuestan                                                                                                                       | No cuestan                                                                           |

B es la aprobada. C queda como respaldo documentado si el arrastre de piezas pequeñas resulta incómodo en iPhone.

## 3. Arquitectura

```
src/core/geo/piece.ts            NUEVO  Pieza de un país: política de componentes, polígonos incluidos y omitidos.
src/core/game/placement.ts       NUEVO  Tolerancia configurable y evaluación de una colocación. Sin sesión ni reglas de partida.
src/core/game/place.ts           NUEVO  PLACE_RULES, lista de elegibilidad, createPlaceGame.
src/map/grab.ts                  NUEVO  Máquina de estados pura del arrastre de un objeto (umbral, elevación, cesión a pinch).
src/map/edgePan.ts               NUEVO  Velocidad de auto-pan cerca de los bordes (pura).
src/map/MapView.tsx              CAMBIO genérico y opcional (§10.4). Sin las props nuevas, comportamiento idéntico.
src/features/game/               NUEVO  Piezas compartidas por Locate y Place (§10.3).
src/features/place/              NUEVO  placeGame.ts (reductor puro), PlaceGame/PlaceResults.tsx, Place.css.
src/features/locate/             CAMBIO usa lo compartido; mismo comportamiento.
src/App.tsx, features/home       CAMBIO pantallas por modo, `?mode=place`, botón en inicio.
src/i18n/messages.*.ts           CAMBIO textos de Place y claves compartidas `game.*` (mismos textos en español).
docs/geo/place-countries.md      NUEVO  Lista de elegibilidad y geometrías omitidas, con motivos.
```

`src/core` sigue siendo TS puro. `MapView` no conoce reglas de Place.

### 3.1 Reutilización sin modificar

| Módulo                                     | Uso en Place                                                                                 |
| ------------------------------------------ | -------------------------------------------------------------------------------------------- |
| `core/random.ts`, `core/seed.ts`           | Selección reproducible y semillas en URL.                                                    |
| `core/game/session.ts`                     | Intentos, puntos, fases, `nextQuestion(expectedIndex)`, `summarize` (§6.3).                  |
| `core/game/gameSet.ts`, `data/gameSets.ts` | Mismos conjuntos; Place aplica su lista de elegibilidad encima (§7).                         |
| `core/geo/geometry.ts`                     | `polygonArea`, `pointInPolygon`, `bboxOf`.                                                   |
| `core/geo/svgPath.ts`                      | Trazado de la pieza (`fill-rule: evenodd`, así los huecos de Italia siguen huecos).          |
| `core/camera/camera.ts`                    | `screenToMap`, `mapToScreen`, `panBy`, `zoomAt`, `fitBounds`, `frameBounds`, `clampCamera`.  |
| `core/geo/hitTest.ts`                      | `markersVisible` con `{ maxVisibleSpan: 0 }` = nunca marcadores.                             |
| `map/gestures.ts`                          | Pan/pinch sin cambios. El arrastre de la pieza es un camino aparte que cede punteros a este. |

`locate.ts`, `LOCATE_RULES` y `classifyLocateAnswer` no se tocan.

## 4. La pieza

### 4.1 Misma proyección, misma escala, solo traslación

La geometría llega pre-proyectada (azimutal equivalente de Lambert). La pieza es la geometría del país desplazada por un vector `offset` **en unidades de mapa**: posición correcta ⇔ `offset = (0, 0)`. Nunca se reproyecta, rota ni escala.

La pieza se dibuja dentro del grupo transformado del mapa: se amplía y desplaza con la cámara sin coste adicional y siempre tiene el tamaño real relativo al mapa.

### 4.2 Modelo: política de componentes

```ts
type PiecePolicy = { kind: 'full' } | { kind: 'main-cluster'; maxGapKm: number };

interface Piece {
  countryId: string;
  policy: PiecePolicy;
  includedPolygons: readonly number[]; // índices en CountryShape.polygons
  omittedPolygons: readonly number[];
  bbox: BBox; // de los polígonos incluidos
  areaKm2: number; // área proyectada de los incluidos (equivalente: exacta)
}
```

- `full`: todos los polígonos. Preparado para el futuro (D6), sin uso en el MVP.
- `main-cluster` (MVP, `maxGapKm = 400`): el polígono de mayor área y los polígonos cuya caja dista ≤ 400 km de la caja de ese polígono principal (sin encadenar).
- La política forma parte de `PLACE_RULES`; cambiarla sube `version`.
- Como la validación es una traslación, la política no afecta a cómo se valida, solo a qué se arrastra.

**Geometrías omitidas con los datos actuales** (documentadas en `docs/geo/place-countries.md` y fijadas por un test que falla si cambian):

| País | Omitido             | Polígonos | Área       | Se conserva                         |
| ---- | ------------------- | --------- | ---------- | ----------------------------------- |
| ESP  | Canarias            | 8         | 7 441 km²  | Península, Baleares, Ceuta, Melilla |
| PRT  | Azores, Madeira     | 14        | 3 402 km²  | Continente                          |
| NOR  | Svalbard, Jan Mayen | 21        | 61 352 km² | Continente, Lofoten, costa          |

Ningún otro país elegible omite geometría (Sicilia, Cerdeña, Córcega, Creta, Shetland y Bornholm se conservan). Las partes omitidas se resaltan junto al país al acertar o revelar, porque el resaltado usa el país completo.

### 4.3 Representación

- Relleno opaco con un token propio de pieza, contorno `vector-effect: non-scaling-stroke` y sombra **falsa** (copia del trazado desplazada y translúcida). Sin filtros SVG.
- Si la pieza mide < 44 px en pantalla, además un **halo** circular de 44 px alrededor del centro de su caja: se ve y se agarra.
- En la barra superior: nombre + **miniatura** normalizada de la silueta. Tocarla **trae la pieza** al centro de la vista (sin mover la cámara).

## 5. Interacción

### 5.1 Inicio de cada pregunta

El centro de la caja de la pieza se coloca en el centro de la vista actual (no aporta información: depende solo de la cámara del jugador). Si la pieza ocupa más del 60 % del lado corto de la vista, la cámara se aleja con animación hasta que quepa. La cámara no vuelve a la vista general entre preguntas.

### 5.2 Reparto de punteros (riesgos 1 y 2)

`MapView` consulta `onGrab(mapPoint) → boolean` en cada `pointerdown` **cuando no hay otro puntero activo**. La máquina de estados pura `map/grab.ts` decide:

| Situación                                                                        | Resultado                                                                                                                                                  |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 puntero sobre la pieza (geometría, o dentro del halo de 22 px de radio)        | Arrastre **pendiente**. Solo se mueve la pieza al superar 6 px (`TAP_SLOP_PX`, el mismo umbral del mapa).                                                  |
| 1 puntero fuera de la pieza, o sobre un país ya colocado                         | Pan del mapa (sin cambios).                                                                                                                                |
| 2 punteros desde el inicio                                                       | Pinch del mapa (sin cambios). La pieza, en coordenadas de mapa, se mueve y escala con él.                                                                  |
| **Segundo puntero durante un arrastre** (pendiente o en curso)                   | El arrastre **termina** con la pieza donde está y **ambos** punteros pasan a ser un pinch del mapa, anclado en sus posiciones actuales. No hay salto. [P2] |
| Se levanta un dedo de ese pinch                                                  | El dedo restante hace pan del mapa, como hoy; no recupera la pieza.                                                                                        |
| Rueda (escritorio) durante un arrastre                                           | Zoom alrededor del cursor; la pieza sigue bajo el cursor (§5.3).                                                                                           |
| `pointercancel`, pérdida de captura, redimensionado/rotación durante un arrastre | Fin del arrastre; la pieza queda en su última posición. Nunca valida.                                                                                      |
| Toque sin arrastre, en cualquier sitio                                           | Nada. En Place el mapa **no selecciona países** (sin selector de candidatos ni zoom contextual, que delatarían microestados).                              |

La cesión a pinch construye el estado de `gestures.ts` con sus funciones actuales (`pointerDown` para cada puntero, con la cámara actual), sin modificarlas.

### 5.3 Estabilidad de la posición (riesgos 4 y 6)

- El arrastre guarda, al empezar, `startOffset` y `grabMap` (punto de mapa bajo el puntero). En cada fotograma: `offset = startOffset + (screenToMap(cámara, puntero) − grabMap) + lift`. Se calcula siempre **desde el inicio** (sin acumular incrementos, sin deriva).
- `lift` (§5.4) está en píxeles de pantalla y se convierte a unidades de mapa con la `k` actual en cada fotograma, de modo que lo que se ve es exactamente lo que se valida.
- Cualquier cambio de cámara durante un arrastre (rueda, auto-pan, animación) recalcula `offset` con el último punto del puntero en ese mismo fotograma: la pieza no salta en el siguiente movimiento.
- Pan, zoom, pinch y rotación sin arrastre no tocan `offset`: la pieza vive en coordenadas de mapa y `resizeCamera` conserva el centro. Si tras rotar queda fuera de la vista, la miniatura la trae de vuelta.
- `offset` se limita para que el centro de la caja de la pieza quede dentro de la cobertura del mapa: nunca se pierde donde la cámara no puede llegar.
- El reductor guarda el `offset` confirmado al soltar; «Comprobar» usa ese valor (deshabilitado durante el arrastre). Nunca se lee la posición del DOM.

### 5.4 Piezas pequeñas en iPhone (riesgo 5)

- Halo de agarre de 44 px (radio 22 px) aunque la pieza mida 1 px.
- En táctil, si la pieza mide < 44 px, al superar el umbral se **eleva** 48 px sobre el dedo (transición de 120 ms) y se mantiene elevada al soltar (lo que se ve es lo que se valida). Con ratón no hay elevación.
- Tolerancia mínima de 25 km (§6.1).
- Teclado: la miniatura de la barra superior es el control de teclado de la pieza (el SVG del mapa es `aria-hidden`); con el foco en ella, flechas = 8 px, Mayús+flechas = 1 px (convertidos con la `k` actual), Enter = comprobar, y pulsarla trae la pieza. Con el foco en el mapa, las flechas siguen moviendo el mapa.

### 5.5 Auto-pan en los bordes (riesgo 3)

- Solo durante un arrastre en curso. Zona: 40 px desde el borde del **área útil** del mapa (descontando la barra superior y la franja inferior, que se pasan como márgenes).
- Velocidad proporcional a la profundidad en la zona, máx. 600 px/s, con `dt` real del fotograma (limitado a 50 ms para no saltar tras un fotograma lento).
- **Armado:** no se activa hasta que el puntero ha estado fuera de la zona al menos una vez durante ese arrastre (agarrar una pieza junto al borde no desplaza el mapa).
- Se detiene al soltar, cancelar, ceder a pinch o cuando `clampCamera` ya no permite avanzar.

### 5.6 Comprobar (D2)

- Botón «Comprobar» fijo en la franja inferior (≥ 44 px) y tecla Enter (si el foco no está en otro botón).
- Deshabilitado mientras no se haya movido la pieza desde la última comprobación fallida, y durante un arrastre.
- Tras acertar o revelar, desaparece («Continuar» en la revelación).

## 6. Validación

### 6.1 Tolerancia (D7): `core/game/placement.ts`, separada del motor de partidas

```ts
interface PlacementTolerance {
  factor: number;
  minKm: number;
  maxKm: number;
}
const DEFAULT_PLACEMENT_TOLERANCE = { factor: 0.3, minKm: 25, maxKm: 120 };

toleranceKm(piece.areaKm2, tol) = clamp(factor · √areaKm2, minKm, maxKm);
placementErrorKm(offset, kmPerUnit) = |offset| · kmPerUnit;
evaluatePlacement(offset, kmPerUnit, toleranceKm) → { correct: errorKm ≤ toleranceKm, errorKm }
```

- `placement.ts` no conoce sesiones, intentos ni GameSets; `PLACE_RULES` solo referencia un `PlacementTolerance`.
- Independiente del zoom y del dispositivo. Rechazada la alternativa con un mínimo en píxeles: premiaría jugar con el zoom alejado.
- Con traslación pura todos los puntos de la pieza tienen el mismo error: no hace falta calcular solapes ni librerías de clipping. Multipolígonos y huecos no afectan.
- **Unidades:** `kmPerUnit` es exacto para áreas (proyección equivalente) pero nominal para distancias, que varían unos pocos % lejos del centro de la proyección. Tolerancia y error usan la misma escala nominal, así que la comparación es coherente; los "km" mostrados en resultados son aproximados (se redondean a 10 km).
- El área de la tolerancia es la de los polígonos **incluidos** en la pieza (calculada de la geometría proyectada), no `CountryShape.areaKm2` (fuente sin recortar y con partes omitidas).
- Al acertar, `offset` se fija a exactamente `(0, 0)` (encaje).

Valores provisionales con los datos actuales:

| Tolerancia | Países                                                                                          |
| ---------- | ----------------------------------------------------------------------------------------------- |
| 25 km      | LIE, AND, MLT, LUX (suelo)                                                                      |
| 29–60 km   | CYP 29 · XKX 31 · MNE 35 · SVN 43 · MKD 48 · ALB 50 · ARM 52 · BEL 52 · MDA 55 · NLD 58         |
| 60–100 km  | CHE 61 · DNK 62 · EST 64 · SVK 66 · BIH 68 · HRV 70 · … · PRT 89 · HUN 91 · ISL 96              |
| 101–120 km | BGR 101 · GRC 109 · DEU, FRA, ESP, ITA, POL, GBR, NOR, SWE, FIN, UKR, ROU, BLR, TUR 120 (techo) |

Referencia: vista general en iPhone vertical ≈ 10 km/px.

### 6.2 Casos límite cubiertos por tests

`offset = 0`; error exactamente igual a la tolerancia (correcto); `tolerancia × (1 + 1e-6)` (incorrecto); `tolerancia × (1 − 1e-9)` (correcto); países en el suelo y en el techo, y justo a los lados de cada uno (`factor·√A` = 25 y = 120); la misma distancia en 8 direcciones da el mismo resultado; configuración inválida (`minKm > maxKm`, valores ≤ 0) lanza error.

### 6.3 Integración con la sesión (D8, sin modificarla)

`submitAnswer(state, "drop-<n>", correct, PLACE_RULES)`, con `n` único por intento: la sesión nunca devuelve `repeated`. La protección equivalente es «Comprobar» deshabilitado sin movimiento.

Usar como identificador el país sobre el que cae la pieza se descartó: convertiría ese país en zona de reintentos gratuitos (barrer Bélgica sin coste hasta acertar Luxemburgo).

El reductor de Place guarda por pregunta `{ offset, errorKm, landedOn }`, donde `landedOn` es el país (o `null` = mar) que contiene el centro de la caja de la pieza desplazada (`pointInPolygon`, respetando enclaves). Solo se muestra en resultados. `summarize` se usa para puntuación y precisión; la lista de errores de Place sale de su propio registro, nunca de `wrongAnswers` (que contiene `drop-<n>`).

## 7. Elegibilidad (D5)

Lista explícita y documentada `PLACE_EXCLUSIONS: Record<id, motivo>` en `core/game/place.ts`, sin umbral de área universal. Elegibles = países del GameSet que no están en la lista. Cada exclusión se puede retirar en el futuro cambiando la lista (y `version`).

| País     | Motivo                                                                                                       |
| -------- | ------------------------------------------------------------------------------------------------------------ |
| RUS, KAZ | `clipped`: recortados por la cobertura; la silueta tiene bordes rectos artificiales que delatan su posición. |
| VAT      | `impractical`: < 1 px incluso con el zoom máximo en iPhone.                                                  |
| MCO      | `impractical`: ≈ 11 px con el zoom máximo en iPhone (6 km).                                                  |
| SMR      | `impractical`: ≈ 19 px con el zoom máximo en iPhone (10 km).                                                 |

Se incluyen LIE (≈ 43 px con zoom máximo), AND (55 px), MLT (66 px) y LUX (148 px): pequeños pero practicables con el halo. [P1]

Recuentos: `europe-m49` 40 elegibles, `europe-extended` 42, `europe-with-transcontinental` 46. Los excluidos se siguen dibujando en el mapa.

## 8. Evitar pistas

| Fuente de pista                                                | Medida                                                                                                                                                              |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fronteras interiores (D3)                                      | Modo de tierra `coastline`: toda la tierra con el mismo relleno y sin trazo de fronteras; se conservan las costas.                                                  |
| Costuras de antialiasing entre vecinos                         | Trazo del mismo color que el relleno. Verificación automática por píxeles (§12) y manual en Safari. Respaldo: §13 R1.                                               |
| Estilos distintos para países fuera del conjunto o territorios | En `coastline`, todos iguales.                                                                                                                                      |
| Marcadores de microestados                                     | Política `{ maxVisibleSpan: 0 }`: nunca.                                                                                                                            |
| Toques en el mapa (selector de candidatos, zoom contextual)    | Desactivados en Place (`selectable={false}`).                                                                                                                       |
| Feedback de error (D9)                                         | Neutral: «No es ahí» + intentos restantes. Sin país, dirección ni distancia.                                                                                        |
| Posición inicial                                               | Centro de la vista del jugador.                                                                                                                                     |
| Miniatura                                                      | Normalizada, sin escala ni posición.                                                                                                                                |
| Bordes rectos de recorte y archipiélagos lejanos               | Excluidos (§7, §4.2).                                                                                                                                               |
| Países ya colocados (D4)                                       | Relleno discreto (`placed`, tono apagado, sin borde marcado), sin interacción. La nueva pieza puede pasar y soltarse encima (bloquearlo delataría posiciones). [P3] |
| Encuadre al revelar                                            | Solo tras agotar intentos.                                                                                                                                          |

## 9. Feedback visual

| Momento                      | Pieza                                                       | Mapa                                                                         | Texto (franja inferior)                    |
| ---------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------ |
| Arrastrando                  | Opacidad 0,85, sombra falsa más marcada, halo si es pequeña | —                                                                            | —                                          |
| Soltada, sin comprobar       | Opacidad completa                                           | —                                                                            | «Comprobar» activo                         |
| Acierto                      | Encaje animado (200 ms) a `offset = 0`, verde               | País en `correct`; después de avanzar, `placed`                              | «¡Correcto! +100», avance automático 1,2 s |
| Fallo con intentos restantes | Sacudida (≈ 250 ms) y destello rojo; se queda donde está    | Huella: contorno discontinuo tenue de cada posición fallida de esta pregunta | «No es ahí. Te quedan 2 intentos.»         |
| Tercer fallo                 | Vuela a su sitio (320 ms), color `revealed`                 | La cámara encuadra la pieza (caja de la pieza, no del país con sus islas)    | «Era aquí: Polonia.» + «Continuar»         |

Animaciones con `transform` y opacidad, respetando `prefers-reduced-motion` (sin animación: estado final directo).

**Resultados:** como Locate (puntuación sobre 1000, precisión, aciertos al primer intento) y lista de errores con distancias redondeadas: «Polonia: a 340 km (sobre Alemania), a 80 km (en el mar)». Al tocar un error, el mapa muestra el país y las huellas de esos intentos.

## 10. Reglas, pantallas y código compartido

### 10.1 Reglas (D8)

```ts
PLACE_RULES = {
  version: 1,
  questionsPerGame: 10,
  maxAttempts: 3,
  pointsByAttempt: [100, 60, 30],
  autoAdvanceMs: 1200,
  tolerance: DEFAULT_PLACEMENT_TOLERANCE,
  piecePolicy: { kind: 'main-cluster', maxGapKm: 400 },
};
```

Cambiar exclusiones, política o tolerancia cambia lo que produce una semilla: se sube `version` (un test fija las preguntas de una semilla de referencia).

### 10.2 Flujo y URL

Inicio → «Colocar países» (D10) → configuración → partida → resultados. URL `?mode=place&set=…&seed=…`, con los mismos avisos que Locate para semillas o conjuntos inválidos.

### 10.3 Compartido con Locate (D11), en `src/features/game/`

Solo lo que es idéntico hoy y Place necesita tal cual:

- `launch.ts`: `readLaunchParams` con `mode: 'locate' | 'place' | null` (se mueve desde `features/locate`).
- `shareUrl(origin, mode, setId, seed)` y `hasProgress(session)`.
- `GameHud`: pregunta, progreso, puntos de intento, puntuación, menú y confirmación de reiniciar/abandonar. Recibe el contenido de la pregunta como `children` (Locate: nombre; Place: nombre + miniatura).
- `GameSetup`: selector de conjunto, aviso de semilla/conjunto y botones; recibe los textos de reglas del modo.
- `ResultsSummary` y `ResultsActions`: puntuación, estadísticas y acciones. La lista de errores y el mapa de revisión son de cada modo.
- Textos compartidos pasan a `t.game.*` con **el mismo texto en español** (los scripts de navegador de Locate localizan botones por texto).

Nada de componentes "modo de juego genérico" ni configuración por objetos: cada pantalla de partida sigue siendo de su modo.

### 10.4 Cambios genéricos en `MapView` (todas opcionales; sin ellas, comportamiento actual)

1. `layer?: ReactNode`: contenido dentro del grupo transformado (coordenadas de mapa), sobre los resaltados.
2. `land?: 'countries' | 'coastline'` (por defecto `'countries'`).
3. `selectable?: boolean` (por defecto `true`): con `false`, los toques no hacen hit testing.
4. `grab?: { hits(mapPoint): boolean; onMove(offsetDelta…); onEnd(); edgeInsets }`: delegación de un puntero según §5.2, con auto-pan §5.5 (forma exacta en el plan).
5. `HighlightKind` gana `'placed'`.
6. `focusRequest` acepta `bounds?` para encuadrar una caja (la de la pieza) en lugar de la del país.
7. Un `ref` con `getView(): { camera, viewport } | null` para colocar la pieza en el centro de la vista y convertir píxeles de teclado.

## 11. Rendimiento

- Mover la pieza = cambiar un `transform` en un `requestAnimationFrame`, sin re-render de React por movimiento (como la cámara).
- Auto-pan = el mismo coste que un pan, ya medido a 60 fps.
- Piezas más complejas: NOR ≈ 8 k puntos, GBR 3,6 k, GRC 3,2 k; el mapa completo ya se mueve a 60 fps. Sin filtros SVG.
- `browser:perf` gana el escenario `place` (arrastre continuo y auto-pan, CPU ×1 y ×4). Objetivo: < 1 % de fotogramas perdidos y p95 del hilo principal ≤ 16 ms.

## 12. Testing

- **core (TDD):** `pieceOf` (tabla §4.2 con datos reales, `full` vs `main-cluster`), `placement` (§6.2), `place` (exclusiones, recuentos, reproducibilidad, nunca pregunta excluidos, semilla de referencia).
- **map (TDD, puros):** `grab.ts` (umbral, sin deriva, zoom durante arrastre, `lift` dependiente de `k`, cesión a pinch, cancelación), `edgePan.ts` (zona, proporcionalidad, techo, márgenes, armado).
- **Reductor de Place:** colocación, comprobación, botón deshabilitado, encaje a `(0,0)`, revelación, `landedOn`, avance único, reinicio y abandono.
- **Integración con datos reales:** 3 conjuntos × 20 semillas, colocando con error = 0,9 × tolerancia en dirección aleatoria (acierta) y 1,1 × (falla).
- **Navegador:** `browser:place` (escritorio y móvil emulado) y comprobación de costuras por píxeles; **regresión** `browser:check` (36) y `browser:locate` (23) sin cambios en sus resultados.
- **Manual en iPhone:** lista en el plan.

## 13. Riesgos técnicos

| #   | Riesgo                                                             | Prueba específica / mitigación                                                                                                                                                         |
| --- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | Costuras visibles con fronteras ocultas (Safari, retina).          | Prueba técnica temprana: muestreo de píxeles sobre fronteras compartidas a varios zooms y DPR 1/2/3. Si falla: capa de tierra fusionada generada en el pipeline (requiere aprobación). |
| R2  | El reparto de punteros rompe pan/pinch de Explorar o Locate.       | Todo detrás de props opcionales; tests de `gestures.ts` intactos; regresión de navegador.                                                                                              |
| R3  | Cesión a pinch con un dedo sobre la pieza: saltos o pieza movida.  | Tests de `grab.ts`; escenario de navegador con dos punteros táctiles; prueba en iPhone.                                                                                                |
| R4  | Rendimiento del arrastre de piezas complejas en iPhone.            | Escenario `place` de `browser:perf`; prueba en iPhone.                                                                                                                                 |
| R5  | El dedo tapa piezas pequeñas; la elevación resulta extraña.        | Prueba en iPhone; respaldo: alternativa C.                                                                                                                                             |
| R6  | Tolerancias mal calibradas.                                        | Configurables; ajuste tras jugar en iPhone (sube `version`).                                                                                                                           |
| R7  | Auto-pan involuntario o que pelea con la barra y la franja.        | Armado + márgenes; tests de `edgePan`; prueba en iPhone.                                                                                                                               |
| R8  | Gesto de "atrás" de Safari al arrastrar cerca del borde izquierdo. | El arrastre empieza sobre la pieza; prueba en iPhone.                                                                                                                                  |
| R9  | Rotación durante un arrastre o una animación de encaje.            | Cancelar arrastre en el redimensionado; las animaciones terminan en su estado final.                                                                                                   |

## 14. Decisiones aprobadas (2026-11-01)

| #   | Decisión         | Aprobado                                                                                                                        |
| --- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Interacción      | B: la pieza aparece sobre el mapa, se arrastra y permanece hasta ajustarla o comprobar.                                         |
| D2  | Validación       | «Comprobar» o Enter; soltar no consume intentos.                                                                                |
| D3  | Fronteras        | Ocultar las interiores, mantener costas; verificar que no hay costuras.                                                         |
| D4  | Países colocados | Coloreados discretamente y bloqueados contra nuevas interacciones; sin resaltados excesivos.                                    |
| D5  | Elegibilidad     | Excluir RUS, KAZ y países de representación impracticable con una lista específica y documentada; sin umbral universal de área. |
| D6  | Islas lejanas    | Solo componentes principales cuando haga falta, documentando lo omitido; modelo preparado para piezas completas.                |
| D7  | Tolerancia       | Fórmula 25–120 km provisional, configurable y separada del motor; tests de límites y cercanos al umbral.                        |
| D8  | Puntuación       | Sesión de S3: 10 preguntas, 3 intentos, 100/60/30.                                                                              |
| D9  | Feedback         | Aviso neutral sin dirección ni distancia; los resultados pueden mostrar km.                                                     |
| D10 | Nombre           | «Colocar países».                                                                                                               |
| D11 | Compartido       | Compartir con Locate cuando la reutilización sea clara, sin abstracciones genéricas complejas.                                  |

## 15. Cuestiones pendientes de confirmar

| #   | Cuestión                                   | Propuesta                                                                                    |
| --- | ------------------------------------------ | -------------------------------------------------------------------------------------------- |
| P1  | Lista de exclusiones por "impracticable"   | VAT, MCO, SMR (< 44 px con zoom máximo en iPhone). Incluir LIE, AND, MLT y LUX.              |
| P2  | Segundo dedo durante un arrastre           | Cede a pinch del mapa, la pieza queda donde está (cambia la propuesta inicial de ignorarlo). |
| P3  | Alcance de "bloqueados" (D4)               | Sin interacción sobre los colocados; la nueva pieza puede soltarse encima.                   |
| P4  | Pieza limitada a la cobertura del mapa     | Sí (su centro no sale de la cobertura).                                                      |
| P5  | Si el muestreo de costuras falla en Safari | Parar y pedir aprobación para la capa de tierra del pipeline.                                |

## 16. Lo que queda al implementador

Colores exactos (tokens claro y oscuro en `global.css`), duraciones finas, textos secundarios y estructura interna de reductores y componentes, siempre dentro de lo descrito.
