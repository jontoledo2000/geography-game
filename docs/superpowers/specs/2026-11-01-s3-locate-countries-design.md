# S3 — Locate Countries: diseño

- **Estado:** revisión 2 (2026-11-01), con los ajustes de la primera revisión incorporados. Nada implementado.
- **Base:** `main` @ `0619eef` (S1 + S2 + despliegue manual). Rama de trabajo: `feat/locate-countries`.

## 1. Intención

Primer modo jugable: se muestra el nombre de un país y el jugador lo localiza en el mapa. Partidas de 10 preguntas, sin límite de tiempo, con feedback inmediato y un resumen final que permite revisar los fallos sobre el mapa. El motor de partidas debe servir después para Place Countries, Flags y Capitals sin reescribir la gestión de partidas, pero **sin** abstracciones para modos que aún no existen.

**Objetivos:** jugar una partida completa en escritorio y en Safari de iPhone sin que la interfaz estorbe al mapa; reglas justas (nunca se pierde un intento por un toque ambiguo, repetido o fuera de la partida); motor puro y testeado; interfaz y nombres geográficos coherentes en español, con estructura preparada para inglés.

**No objetivos (S3):** cuentas, backend, rankings, estadísticas persistentes, temporizador, otros modos, sonido, compras, selector de idioma en la interfaz, nuevas dependencias.

**Anti-objetivos:** marcadores que delaten las respuestas; zonas táctiles ambiguas creadas por elementos invisibles; feedback que tape el mapa en móvil; transiciones duplicadas por temporizadores; mezclar textos españoles con nombres ingleses.

## 2. Arquitectura

```
src/core/random.ts             RNG con semilla (mulberry32) + muestreo sin reemplazo
src/core/seed.ts               Parseo y formato de semillas (URL)
src/core/game/session.ts       Máquina de estados genérica de partida
src/core/game/locate.ts        Reglas de Locate + clasificación de respuestas
src/core/geo/hitTest.ts        + opción genérica `showMarkers` (sin reglas de juego)
src/i18n/                      Mensajes de interfaz (es, en) + nombres geográficos por id
data-pipeline/names.ts         Genera src/data/names.{es,en}.json desde CLDR (Intl de Node)
src/map/MapView.tsx            + props genéricas: highlights, showLabel, markers, focusRequest, nameOf
src/features/home/             Inicio (elegir modo)
src/features/map-explorer/     Explorador de S2 (pasa a nombres en español)
src/features/locate/           Configuración, partida, resultados
src/App.tsx                    Navegación entre pantallas (estado en memoria + parámetros de URL)
```

- **Selección sin duplicar:** el juego recibe respuestas por el `onSelect` de `MapView`. Ambigüedad, zoom contextual y selector de candidatos siguen dentro de `MapView`/`hitTest`. `MapView` no conoce Locate: recibe resaltados, política de marcadores y peticiones de encuadre.
- **`src/core`** sigue sin React ni DOM. La semilla aleatoria por defecto se genera fuera (`crypto.getRandomValues`) y se pasa al motor.
- **Sin librería de estado ni de i18n:** el estado de la partida es un valor inmutable en un `useReducer`; las transiciones son funciones puras de `core`. Los mensajes son objetos TypeScript tipados.

## 3. Modelo de datos del motor

### 3.1 RNG (`src/core/random.ts`)

```ts
export interface Rng {
  next(): number;
} // [0, 1)
export function createRng(seed: number): Rng; // mulberry32 (uint32)
export function sampleWithoutReplacement<T>(items: readonly T[], count: number, rng: Rng): T[];
//   Fisher–Yates parcial sobre una copia; error si count > items.length o count < 0.
```

### 3.2 Semillas (`src/core/seed.ts`)

```ts
export function parseSeed(raw: string | null): number | null; // válida → uint32; si no, null
export function formatSeed(seed: number): string; // base 36, minúsculas (p. ej. "1x9k2q")
```

- Formato en URL: `?mode=locate&set=europe-extended&seed=1x9k2q`. Solo identificadores opacos: la URL no contiene países ni respuestas.
- Válida: 1–7 caracteres `[0-9a-z]` (sin distinguir mayúsculas) cuyo valor cabe en uint32.
- **Inválida** (vacía, otros caracteres, demasiado larga, fuera de rango): se ignora, se genera una semilla aleatoria y se muestra un aviso discreto ("Semilla no válida: partida aleatoria"). Un `set` desconocido se trata igual (se usa el conjunto por defecto, con aviso).
- La misma semilla reproduce la misma partida **mientras no cambien** el GameSet, las reglas ni el algoritmo. `LOCATE_RULES` lleva un campo `version`; la pantalla de resultados muestra la semilla y genera el enlace.

### 3.3 Sesión genérica (`src/core/game/session.ts`)

Gestiona preguntas, intentos, puntuación, transiciones y resumen. **No sabe** qué es una respuesta correcta: el modo evalúa y le pasa el resultado. Las preguntas son ids de país.

```ts
export interface SessionRules {
  readonly maxAttempts: number; // 3
  readonly pointsByAttempt: readonly number[]; // [100, 60, 30]
}

export interface QuestionResult {
  readonly questionId: string;
  readonly wrongAnswers: readonly string[]; // ids incorrectos, en orden, sin repetidos
  readonly outcome: 'correct' | 'revealed';
  readonly points: number;
}

export type SessionPhase =
  | { readonly kind: 'asking' }
  | { readonly kind: 'answered'; readonly result: QuestionResult }
  | { readonly kind: 'finished' };

export interface SessionState {
  readonly seed: number;
  readonly questions: readonly string[];
  readonly index: number;
  readonly wrongAnswers: readonly string[]; // de la pregunta actual (descartados)
  readonly results: readonly QuestionResult[];
  readonly score: number;
  readonly phase: SessionPhase;
}

export type AnswerOutcome = 'correct' | 'wrong' | 'revealed' | 'repeated' | 'ignored';

export function createSession(questions: readonly string[], seed: number): SessionState;
export function submitAnswer(
  s,
  answerId,
  correct,
  rules,
): { state: SessionState; outcome: AnswerOutcome };
//   'ignored' fuera de 'asking'; 'repeated' si answerId ya está en wrongAnswers (sin coste, mismo estado).
export function nextQuestion(s: SessionState, expectedIndex: number): SessionState;
//   Solo en 'answered' y si index === expectedIndex; si no, devuelve el mismo estado (idempotente).
export function summarize(s: SessionState): SessionSummary;
//   { score, maxScore, total, correct, firstTry, revealed, accuracy, mistakes: QuestionResult[] }
```

- **Precisión** = preguntas acertadas (en cualquier intento) / preguntas. **A la primera** = aciertos con 0 errores. **Fallados** = preguntas con al menos un error (incluye las reveladas), con lo que se tocó.
- Abandonar y reiniciar no son estados del motor: abandonar descarta el estado; reiniciar crea una sesión nueva (misma semilla = "repetir", nueva = "otra partida").

### 3.4 Reglas de Locate (`src/core/game/locate.ts`)

```ts
export interface LocateRules extends SessionRules {
  readonly version: 1;
  readonly questionsPerGame: number; // 10
  readonly autoAdvanceMs: number; // 1200, tras un acierto
}
export const LOCATE_RULES: LocateRules;

export function createLocateGame(
  set: GameSet,
  dataset,
  seed: number,
  rules = LOCATE_RULES,
): SessionState;

export type LocateAnswer =
  | { kind: 'evaluate'; correct: boolean } // país del GameSet
  | { kind: 'not-in-game'; id: string; reason: 'territory' | 'outside-set' }
  | { kind: 'ignore' }; // mar / null / fase distinta de 'asking'

export function classifyLocateAnswer(state, set, dataset, selectedId: string | null): LocateAnswer;
```

Las reglas son datos (`LOCATE_RULES`) separados del motor.

## 4. Máquina de estados

```
                createLocateGame(set, seed)
                          │
                          ▼
     ┌───────────────► asking ── mar / ambiguo* / no jugable / descartado → asking (sin coste; aviso salvo mar)
     │                    │
     │                    ├── incorrecto, quedan intentos → asking (descartado: +1 en wrongAnswers)
     │                    ├── correcto → answered(correct, 100/60/30) ──(autoAdvanceMs)──┐
     │                    └── 3.er incorrecto → answered(revealed, 0) ──(Continuar)───────┤
     │                                                                                    │
     └──────────── nextQuestion(expectedIndex) si no es la última ◄────────────────────────┤
                                                                                          └─► finished → resultados
   * los ambiguos no salen de MapView: se resuelven con zoom contextual o con el selector.
   Abandonar / reiniciar: desde cualquier fase; la pantalla descarta o recrea la sesión.
```

**Temporizador del avance automático (sin transiciones duplicadas):** un único `useEffect` en la pantalla de partida, dependiente de `(gameKey, index, phase.kind)`, programa `setTimeout(autoAdvanceMs)` solo cuando la fase es `answered` con `outcome: 'correct'`, y lo cancela en su limpieza. Al disparar despacha `next(expectedIndex)`; el motor ignora un `next` cuyo índice no coincide. `gameKey` cambia al reiniciar, así que un temporizador de la partida anterior nunca actúa sobre la nueva; al abandonar, el desmontaje lo cancela. El botón "Continuar" (y Enter) despacha la misma acción, por lo que pulsarlo durante la espera no provoca un doble avance.

## 5. Reglas de Locate Countries (aprobadas)

| Regla                                  | Comportamiento                                                                                             |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Preguntas                              | 10 por partida, sin repetir, del GameSet elegido (por defecto `europe-extended`)                           |
| Intentos                               | 3 por pregunta                                                                                             |
| Puntos                                 | 100 / 60 / 30 según el intento; 0 si se revela. Máximo 1000                                                |
| Tras 3 fallos                          | Se revela el país (resaltado + encuadre) y se exige "Continuar"                                            |
| Tras un acierto                        | Avance automático tras `autoAdvanceMs` (1200 ms), configurable                                             |
| Tiempo, zoom, desplazamiento           | Sin límite ni penalización                                                                                 |
| País incorrecto ya elegido             | Queda descartado visualmente; tocarlo de nuevo no consume intento (aviso "Ya descartado")                  |
| Territorios y países fuera del GameSet | No consumen intento; aviso claro ("Åland no forma parte de esta partida")                                  |
| Toque en el mar                        | Se ignora, sin aviso                                                                                       |
| Toque ambiguo                          | Zoom contextual o selector de candidatos; una elección inequívoca en el selector **cuenta** como respuesta |

## 6. Microestados sin pistas

**Problema.** En el explorador, los países pequeños se muestran siempre con un marcador. En una partida, ver un punto sobre Roma o la Costa Azul delata dónde están el Vaticano o Mónaco.

**Estrategia: marcadores solo a escala regional.**

1. `MapView` recibe una política genérica `markers: 'always' | { maxVisibleSpan: number }` (en unidades de mapa). Con la segunda, los marcadores solo existen cuando el lado corto del viewport muestra como mucho `maxVisibleSpan` unidades. Locate usa un valor equivalente a ~1500 km (`LOCATE_MARKER_SPAN_KM`, constante ajustable en pruebas manuales). El explorador sigue con `'always'`.
2. `hitTest` recibe la opción genérica `showMarkers`. Si es `false`, los países pequeños no generan marcador ni radio táctil: **no hay zonas ambiguas invisibles**. Un toque se resuelve por geometría exacta o por tolerancia de costa, como cualquier otro país.
3. A escala de vista general (Europa entera) no se ve ningún marcador. Para elegir un microestado, el jugador amplía la región (pinch, rueda, botones); al llegar a escala regional aparecen **todos** los países pequeños de esa zona, sean o no la respuesta y estén o no en el GameSet (Vaticano y San Marino juntos; Guernsey, Jersey; Andorra; Gibraltar, que no es jugable). Ningún marcador depende de la pregunta.
4. Zoom contextual y selector de candidatos siguen funcionando con los marcadores visibles, como mecanismos de accesibilidad.
5. Un texto fijo e igual para todas las preguntas, en la pantalla de configuración y en la ayuda de la partida, explica que "los países muy pequeños aparecen como puntos al ampliar el mapa".
6. **Revelar** un país pequeño encuadra la cámara a escala regional, de modo que su marcador aparece y se resalta.

**Compromisos (documentados):**

- **Pista residual:** a escala regional, un punto indica "aquí hay un país pequeño", no cuál. Se acepta. Además, la zona muestra a la vez otros países pequeños, incluidos territorios no jugables.
- **Dificultad:** en la vista general, un toque sobre Roma cuando la pregunta es el Vaticano selecciona Italia y cuesta un intento. Es geometría exacta, no un error del sistema. El texto fijo del punto 5 lo explica.
- **Accesibilidad:** elegir un microestado exige ampliar. Los botones +/−, el teclado, el zoom contextual y el selector lo hacen posible sin gestos finos.
- **Tolerancia de costa:** un toque a ≤ 8 px de Malta sigue eligiendo Malta en la vista general, como cualquier costa. No es una pista: solo depende de dónde se toca.

## 7. Interacción y pantallas

### Flujo

```
Inicio ──► Explorar
   └────► Localizar países: configuración (GameSet) ──► Partida (10) ──► Resultados
                                                         │  ▲              ├─ Revisar un fallo en el mapa
                                         Abandonar ◄─────┘  └─ Reiniciar    ├─ Jugar otra vez (nueva semilla)
                                                                            ├─ Repetir (misma semilla) / copiar enlace
                                                                            └─ Inicio
```

- Navegación con estado en memoria en `App` (unión de literales), sin router. Al arrancar, si la URL trae `mode=locate`, se abre la configuración con `set` y `seed` precargados (con la validación de §3.2). Durante la partida, la URL no cambia.

### Partida

- **Móvil:** barra superior compacta (≈ 64 px + `safe-area-inset-top`) con el país en grande, `3/10`, los intentos como 3 puntos, la puntuación y un menú (⋯) con Reiniciar y Abandonar. El mapa ocupa el resto. El feedback es una franja inferior delgada que no captura toques salvo su botón.
- **Escritorio (≥ 900 px):** panel lateral, como en el explorador.
- **Estados visuales del mapa (vía `highlights`):** `wrong` (rojo, ~1 s, el último error) → `discarded` (gris tramado o atenuado, persistente durante la pregunta), `correct` (verde), `revealed` (verde con contorno marcado). Los marcadores de países pequeños usan los mismos estados.
- **Mensajes (`aria-live="polite"`):**
  - fallo: "Has tocado Austria. Quedan 2 intentos."
  - acierto: "¡Correcto! +100"
  - revelado: "La respuesta era Eslovenia." + botón Continuar
  - no jugable: "Fuera de esta partida: Islas Åland."
  - descartado: "Ya habías descartado Austria."
- Sin etiqueta de nombre al tocar. Animaciones limitadas al encuadre existente; con `prefers-reduced-motion`, sin animación.
- **Abandonar:** confirmación en línea ("¿Abandonar? Sí / No") solo si hay al menos una respuesta; sin `window.confirm`. **Reiniciar:** igual, y crea una partida nueva con otra semilla.

### Resultados

- Contenido: puntuación (x/1000), precisión, aciertos a la primera, semilla y enlace para repetir, y lista de fallados ("Eslovenia: tocaste Croacia y Austria").
- La pantalla incluye el mapa. Tocar un fallado lo resalta (`revealed`), resalta lo que se tocó (`discarded`) y lo encuadra.
- Acciones: Jugar otra vez, Repetir partida, Inicio.

### Cambios genéricos en `MapView` y `hitTest`

- `highlights: ReadonlyMap<string, 'selected' | 'correct' | 'wrong' | 'discarded' | 'revealed'>` sustituye a `selectedId`.
- `showLabel` controla la etiqueta del país seleccionado: el explorador la muestra y la partida no.
- `markers: 'always' | { maxVisibleSpan }` y la opción `showMarkers` de `hitTest`.
- `nameOf: (id: string) => string`: nombres para la etiqueta y el selector de candidatos (el mapa no usa `CountryShape.name`).
- `focusRequest?: { id: string; nonce: number }` encuadra un país con la cámara existente. Respeta un gesto en curso: re-ancla, como en S2.
- La regla de cobertura y el resto de los gestos no cambian.

## 8. Internacionalización

- **Idioma inicial:** español. La estructura `src/i18n/` tiene `messages.es.ts` (fuente del tipo `Messages`) y `messages.en.ts`. El compilador obliga a que el inglés tenga todas las claves. Un `I18nProvider` mínimo, con contexto de React y `locale` fijo `'es'` en S3, entrega `t` y `countryName(id)`. No hay selector de idioma en la interfaz (fuera de alcance).
- **Nombres geográficos:** `src/data/names.es.json` y `names.en.json` (`id → nombre`) los genera `npm run data:names` (`data-pipeline/names.ts`):
  - Mapea cada id a ISO alpha-2 con `ISO_A2_EH` de la fuente Natural Earth: los 73 tienen código (comprobado). `XKX` → `XK`.
  - Obtiene el nombre con `Intl.DisplayNames`, que en Node 24 trae **CLDR 48** (Unicode, licencia permisiva Unicode-3.0). La versión de CLDR se guarda en el JSON.
  - Aplica **correcciones documentadas** con su fuente (`data-pipeline/names.overrides.ts`):
    - `PSE`: "Palestina" / "Palestine" (forma breve de la ONU, "Estado de Palestina"; CLDR da "Territorios Palestinos", que no encaja con el estado `partially_recognized`).
    - `ALA`: "Islas Åland" (CLDR escribe "Aland" sin Å; nombre oficial y recomendación de Fundéu).
    - `BIH` (en): "Bosnia and Herzegovina" (forma ONU/ISO 3166; CLDR usa "&").
- Los ids (`ISO alpha-3` y excepciones como `XKX`) siguen siendo independientes del idioma. `CountryShape.name` (inglés de Natural Earth) queda como dato de procedencia y no se muestra en la interfaz.
- **Coherencia:** el explorador también pasa a usar los nombres en español. Los textos se redactan sin artículos ni concordancias dependientes del país ("Has tocado Austria", "La respuesta era Eslovenia").
- **Tests:** cada id del dataset tiene nombre en `es` y `en`; `messages.en` cubre todas las claves (compilador); `MapView` recibe los nombres por `nameOf` y las pantallas usan `countryName`; los nombres de GameSet visibles salen de los mensajes (`gameSet.<id>`), no de `GameSet.name`.

## 9. Testing

- **Unitarios (`core`, TDD):**
  - `random`: reproducibilidad, sin repetidos y errores de rango.
  - `seed`: casos válidos e inválidos, ida y vuelta formato/parseo.
  - `session`: 100/60/30/0, revelado al tercer fallo, `repeated` sin coste, `ignored` fuera de fase, `nextQuestion` idempotente con índice esperado, `finished` y resumen.
  - `locate`: generación reproducible en los 3 GameSets y sin repetidos; clasificación (territorio, fuera del set, mar/null, fase distinta de `asking`).
  - `hitTest`: con `showMarkers: false` no hay candidatos de marcador ni zonas ambiguas (tocar Roma → Italia por geometría).
- **Integración (datos reales):**
  - Partida perfecta = 1000 tocando cada respuesta con `hitTest`; en los países pequeños, a escala regional.
  - Fallos hasta revelar = 0.
  - Åland cuando se pregunta Finlandia → sin coste.
  - Ningún marcador visible en la vista inicial con la política de Locate.
  - Todos los microestados son alcanzables ampliando.
- **Navegador (`scripts/browser/`):**
  - Flujo de Locate con `?seed=` fija: inicio → partida → aciertos y fallos → descartado → continuar → resultados → revisar un fallo → jugar otra vez / abandonar.
  - Sin marcadores en la vista general.
  - En móvil, toques sobre el mapa con la barra y la franja visibles.
  - Explorador sin regresiones.
- **Sin Testing Library ni jsdom** (decisión de revisión): si aparece una limitación real, se justificará antes.

## 10. Riesgos

- **Regresiones del explorador** por los cambios en `MapView` → `browser:check` como red de seguridad.
- **Microestados más difíciles** en partida (§6): el umbral de ~1500 km se ajusta en pruebas.
- **Recarga o gesto "atrás" de Safari:** pierde la partida (sin persistencia). El enlace con semilla permite repetirla.
- **Nombres CLDR** que cambian entre versiones de Node: los JSON se versionan y solo cambian al regenerarlos a propósito.
