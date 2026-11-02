# S5 — Flags & Capitals: diseño

> Estado: **aprobado con ajustes** (2026-11-02). Rama: `feat/flags-capitals` (desde `main` = `bc648d5`).
> D1–D10 decididas por el usuario (§11). **Q1** (§12) requiere confirmación: cambio de la fuente de banderas para respetar las proporciones originales.

## 1. Intención

Dos categorías nuevas de ejercicios de **opción múltiple**, rápidas y sin mapa durante la pregunta:

- **Banderas:** «¿De qué país es esta bandera?» y «¿Cuál es la bandera de X?».
- **Capitales:** «¿Cuál es la capital de X?» y «¿De qué país es capital Y?».

Partidas de 10 preguntas, con semillas, GameSets y resultados como Locate y Place.

**Objetivos**

- Un generador común de preguntas de opción múltiple en TypeScript puro; cada categoría aporta su presentación y su estrategia de distractores.
- La sesión genérica de S3 (`session.ts`) se reutiliza **sin modificarla**.
- Datos de banderas y capitales generados, versionados y validados desde fuentes fijadas; disponibles sin conexión.
- Cada pregunta tiene **exactamente una respuesta correcta y defendible**; ningún dato inventado.

**No objetivos:** respuestas escritas, dificultades, mapa durante la pregunta, banderas de territorios, diseño visual/sonoro definitivo, mezclar Banderas y Capitales en una partida, backend, cuentas, progresión.

**Anti-objetivos:** dos respuestas defendibles; opciones que se vean iguales; textos accesibles o nombres de archivo que revelen la respuesta en la propia pregunta; banderas deformadas.

## 2. Banderas

### 2.1 Fuente **[Q1]**

`flag-icons` (aprobada en D7) **no** conserva las proporciones: solo publica versiones redibujadas a 4:3 y 1:1 (Suiza sale como rectángulo rojo de 640×480; Alemania, 3:5 en la realidad, a 4:3). Eso contradice el requisito de D7 de «mantener las proporciones originales sin deformarlas».

Propuesta: **`fonttools/region-flags`**, fijado al commit `c7f54514b5094f124e53c5e58c776c857f757a04` (2024-05-02):

- Banderas descargadas de Wikimedia Commons y **verificadas como dominio público** o exentas de copyright; su `COPYING` lista los casos exentos por ley nacional (entre los nuestros: AM, AZ, KZ, MD, RS). Licencia compatible con CLAUDE.md (dominio público).
- **Proporciones oficiales:** CH 1:1, DE 3:5, GB 1:2, BE 13:15, DK 28:37…
- Cubre los 51 países de los GameSets (comprobado), incluido XK.
- Sin `<script>`, `<foreignObject>`, `<image>` ni referencias externas en los 51 (comprobado); tres archivos (RS, XK, LI) llevan metadatos de Inkscape.
- Peso: 1,17 MB sin comprimir los 51 (Malta 310 KB, Serbia 153 KB, Andorra 135 KB, San Marino 132 KB; la mayoría < 2 KB). SVG comprime bien con gzip.

Alternativa: mantener `flag-icons` 7.6.0 (MIT, 0,44 MB) aceptando el formato 4:3 uniforme. El pipeline está diseñado para que la fuente sea un parámetro: cambiarla no afecta al resto.

### 2.2 Archivos y seguridad (D7)

- Solo se copian los SVG de los países de los GameSets a `public/flags/<hash>.svg` (nombre neutro derivado del hash: el nombre de archivo no debe revelar la respuesta, anti-objetivo de §1; cambio tras la revisión independiente) más `public/flags/COPYING` con la atribución de la fuente. Ningún otro archivo del repositorio de origen entra en la app.
- **Sin modificar el dibujo**: los archivos se copian byte a byte (sin optimizador, que sería una dependencia).
- Validación de cada SVG (test): XML con raíz `<svg>`; sin `<script>`, `<foreignObject>`, `<image>`, `on*=` ni `href`/`xlink:href` que no empiecen por `#`; proporción calculable (`viewBox`, o `width`/`height`); hash SHA-256 igual al registrado en `src/data/flags.json`.
- `src/data/flags.json`: `{ source: { name, commit, license }, flags: { id: { file, sha256, ratio } } }`, con `ratio = ancho / alto`.
- En pantalla, cada bandera se dibuja en una caja con `aspect-ratio` igual a su `ratio`, dentro de un área de tamaño fijo y `object-fit: contain`: nunca se estira. Borde fino para banderas con mucho blanco.
- Se usan como `<img>` (el SVG nunca se inserta en el DOM: aunque tuviera contenido activo, el navegador no lo ejecutaría).

### 2.3 Banderas similares (D8)

Las banderas parecidas **sí** pueden aparecer juntas: son un factor de la generación de distractores (§4). Grupos de similitud **curados a mano** y documentados en `src/data/flagSimilarity.ts` y `docs/geo/banderas.md` (no se usa ninguna detección automática):

| Grupo                  | Países                                           | Rasgo común                      |
| ---------------------- | ------------------------------------------------ | -------------------------------- |
| Cruz nórdica           | DNK, NOR, ISL, SWE, FIN                          | Cruz escandinava                 |
| Tricolor vertical      | FRA, ITA, IRL, BEL, ROU, MDA, AND                | Tres franjas verticales          |
| Tricolor paneslava     | RUS, SVK, SVN, SRB, HRV                          | Blanco, azul y rojo horizontales |
| Franjas horizontales   | NLD, LUX, DEU, AUT, LVA, HUN, BGR, LTU, EST, ARM | Franjas horizontales             |
| Bicolor horizontal     | POL, MCO, UKR                                    | Dos franjas                      |
| Fondo rojo con emblema | ALB, MNE, MKD, TUR, GEO                          | Rojo dominante                   |
| Emblema central        | CYP, XKX, KAZ, AZE, BIH                          | Silueta, mapa o emblema central  |

## 3. Capitales

### 3.1 Fuente y regla

Natural Earth v5.1.2 `ne_10m_populated_places` (dominio público, misma versión que el mapa; SHA-256 `9b8e3de09048ef00dfc70357dbb9fa324493f214b5e0ae4daf1aa79a8d10116b`). Capital = el lugar con `FEATURECLA = 'Admin-0 capital'` del país (`ADM0_A3`). Se ignoran `Admin-0 region capital` (Edimburgo, Banja Luka, Funchal, Batumi…) y `Admin-0 capital alt`. Nombres: `NAME_ES` / `NAME_EN` (vienen de Wikidata), más `WIKIDATAID`.

Correcciones en `data-pipeline/capitals.overrides.ts`, cada una con motivo y referencia; documentadas en `docs/geo/capitales.md`. Un override que ya no coincida con la fuente hace fallar la generación.

| Caso | Fuente                              | Tratamiento                                                                                                                                                                            |
| ---- | ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| KAZ  | «Nur-Sultan» / «Nur-Sultán» (Q1520) | **Astaná** / **Astana** (D5). La ciudad recuperó el nombre en septiembre de 2022; Natural Earth 5.1.2 (2022) no lo recoge. Mismo `WIKIDATAID`. Referencia: Wikidata Q1520.             |
| XKX  | Pristina con `ADM0_A3 = KOS`        | Mapeo `KOS → XKX` (excepción ya documentada en `europa-territorios.md`).                                                                                                               |
| NLD  | Ámsterdam (capital) y La Haya (alt) | **Ámsterdam** (capital según la Constitución). Nota: «El Gobierno y el Parlamento tienen su sede en La Haya.» La Haya nunca aparece como opción en preguntas de los Países Bajos (D4). |
| CHE  | Berna                               | Berna. Nota: «Suiza no fija una capital en su Constitución; Berna es la ciudad federal y sede del Gobierno.»                                                                           |
| CYP  | Nicosia                             | Nicosia (ciudad dividida; respuesta inequívoca).                                                                                                                                       |

### 3.2 Países y capitales con el mismo nombre (D6)

Se mantienen **todos** los países con datos válidos. Casos que se tratan expresamente:

| País | Capital             | Tratamiento                                                                                            |
| ---- | ------------------- | ------------------------------------------------------------------------------------------------------ |
| LUX  | Luxemburgo          | Enunciado «la ciudad de Luxemburgo» en `capital-to-country`; nota: «Luxemburgo es también su capital.» |
| MCO  | Mónaco              | Nota: «Mónaco es una ciudad-estado: país y capital coinciden.»                                         |
| SMR  | San Marino          | Enunciado «la ciudad de San Marino»; nota: «San Marino es también su capital.»                         |
| VAT  | Ciudad del Vaticano | Nota: «El Vaticano es una ciudad-estado: Ciudad del Vaticano es el propio Estado.»                     |
| AND  | Andorra la Vieja    | Sin nota (nombre distinto).                                                                            |

Las notas son datos (`note: { es, en }` en `capitals.json`), se muestran **después** de responder (feedback y resultados), nunca antes.

### 3.3 Ciudades que se confunden con la capital

Para «¿Cuál es la capital de X?», un distractor puede ser la **ciudad más poblada del país que no es su capital** (Estambul para Turquía, Zúrich para Suiza, Milán para Italia…). Regla objetiva, no curada: mayor `POP_MIN` (población de la ciudad, no del área metropolitana) del país en Natural Earth, excluyendo `Admin-0 capital` y `Admin-0 capital alt` (por eso La Haya nunca aparece), y solo si `POP_MIN ≥ 50 000`. Se guarda en `capitals.json` como `decoy: { es, en, wikidata }`.

Comprobado con los datos: `POP_MAX` (área metropolitana) daba Katowice para Polonia, Stuttgart para Alemania y **Tiráspol** (capital de la región separatista de Transnistria) para Moldavia; `POP_MIN` da Łódź, Hamburgo y Bălți. El umbral evita señuelos irreconocibles (Diekirch, 6 000 hab., para Luxemburgo; Akureyri, 13 000, para Islandia). Sin señuelo: AND, VAT, MLT, MNE, SMR, LIE, LUX, MCO, ISL.

### 3.4 Capitales que se confunden entre sí

Grupos curados en `src/data/capitalConfusions.ts` (documentados): SVK–SVN (Bratislava/Liubliana), EST–LVA–LTU, ROU–HUN–SRB (Bucarest/Budapest/Belgrado), CZE–SVK, HRV–BIH–SRB–MNE, MKD–BGR, GEO–ARM–AZE, AUT–HUN, MDA–ROU, BEL–LUX–NLD, NOR–SWE–DNK–FIN–ISL.

## 4. Motor de opción múltiple

### 4.1 Modelo

```ts
// src/core/game/choice.ts — puro
type ChoiceKind = 'flag-to-country' | 'country-to-flag' | 'capital-to-country' | 'country-to-capital';
interface ChoiceQuestion {
  countryId: string;        // lo preguntado; también el id de la pregunta en la sesión
  kind: ChoiceKind;
  options: readonly string[]; // ids de opción; exactamente uno es correctId
  correctId: string;
}
interface ChoiceRules extends SessionRules {
  version: number; questionsPerGame: number; optionsPerQuestion: number; autoAdvanceMs: number;
}
interface DistractorSource {           // la aporta cada categoría
  optionId(countryId): string;          // id de opción que representa a ese país en esta variante
  similar(countryId): readonly string[]; // ids de opción "parecidos" (bandera, confusión, ciudad señuelo)
  nearby(countryId): readonly string[];  // ids de opción de los países más cercanos
  pool: readonly string[];               // todos los ids de opción válidos
  sameLook(a, b): boolean;              // dos opciones se verían iguales (mismo texto o misma bandera)
}
createChoiceGame(questions, kindOf, sources, seed, rules) → { session; questions: readonly ChoiceQuestion[] }
```

- Ids de opción: país `ESP`; capital `cap:ESP`; ciudad señuelo `city:<wikidata>`. La sesión recibe `questions = countryIds` y `answerId = optionId`; correcto ⇔ `optionId === correctId`. `session.ts` no cambia.
- Todo se genera al crear la partida con un RNG derivado de la semilla: misma semilla + conjunto + versión de reglas + datos → mismas preguntas, variantes, opciones y orden.

### 4.2 Estrategia «Balanced» (D3)

Por pregunta, 3 distractores elegidos de cubos en orden, uno por cubo, con el RNG de la partida:

| Variante             | Cubo 1 «similar»                                             | Cubo 2 «cercano»                | Cubo 3 «aleatorio»  |
| -------------------- | ------------------------------------------------------------ | ------------------------------- | ------------------- |
| `flag-to-country`    | países con bandera del mismo grupo de similitud              | 8 países elegibles más próximos | cualquiera del pool |
| `country-to-flag`    | banderas del mismo grupo de similitud                        | banderas de los 8 más próximos  | cualquiera          |
| `capital-to-country` | países del mismo grupo de confusión de capitales             | 8 más próximos                  | cualquiera          |
| `country-to-capital` | ciudad señuelo del país y capitales de su grupo de confusión | capitales de los 8 más próximos | cualquiera          |

- Si un cubo está vacío o agotado, se toma del siguiente (similar → cercano → aleatorio).
- Siempre se descartan: la respuesta, opciones ya elegidas, opciones que `sameLook` con alguna elegida, y La Haya en preguntas de NLD.
- "Más próximos" = distancia entre `labelPoint` del dataset existente, restringida al pool elegible.
- Ampliable: una dificultad futura solo cambiaría cuántas opciones salen de cada cubo (`{ similar: 1, nearby: 1, random: 1 }` es Balanced).
- El orden final de las 4 opciones se baraja.

### 4.3 Elegibilidad

Todos los países del GameSet con bandera (Banderas) o capital (Capitales) válidas; hoy, los 44/46/51 de cada conjunto en ambos modos.

## 5. Reglas (D2)

```ts
FLAGS_RULES    = { version: 1, questionsPerGame: 10, optionsPerQuestion: 4, maxAttempts: 2, pointsByAttempt: [100, 40], autoAdvanceMs: 1200 }
CAPITALS_RULES = { …mismos valores… }  // objetos separados: configurables por modo
```

Opción fallada: tachada y deshabilitada. Dos fallos: se revela la correcta (0 puntos) y se espera a «Continuar». Acierto: avance automático.

## 6. Interfaz (provisional)

- Inicio: «Banderas» y «Capitales» (D10).
- Configuración (`GameSetup`): conjunto y dirección: «Bandera → país», «País → bandera», «Mezcla» (por defecto); en Capitales, «Capital → país», «País → capital», «Mezcla» (D1). En Mezcla, la variante de cada pregunta se sortea con la semilla.
- URL: `?mode=flags|capitals&set=…&seed=…&q=mix|to-country|from-country`; `q` desconocido → `mix` con aviso.
- Partida: `GameHud` compartido; enunciado (bandera grande con sus proporciones, o nombre); **rejilla 2×2** de opciones ≥ 44 px (teclas 1–4 en escritorio; Enter continúa tras revelar; los diálogos tienen prioridad, como en S4). En `country-to-flag` las opciones son banderas.
- Feedback: acierto → verde y «¡Correcto! +100»; fallo → opción en rojo y tachada, «No. Te queda 1 intento.»; revelado → la correcta en verde, «Era …» y «Continuar». La nota de la capital (§3.2), si existe, aparece tras responder.
- Accesibilidad: la bandera del enunciado tiene `alt="Bandera"`; las banderas de opciones, `aria-label="Opción 1…4"`. Limitación conocida: `flag-to-country` no es jugable con lector de pantalla.
- Sin mapa durante la pregunta (D9).
- Resultados: `ResultsSummary` compartido; errores «Bandera de Eslovaquia: elegiste Eslovenia»; al tocar uno, el país se encuadra en el mapa (MapView, `focusRequest`) (D9).

## 7. Arquitectura

```
data-pipeline/sources.ts              + populated places NE 5.1.2, region-flags (commit)
data-pipeline/capitals.ts (+ .overrides.ts)  → src/data/capitals.json
data-pipeline/flags.ts                → public/flags/*.svg, public/flags/COPYING, src/data/flags.json
src/core/game/choice.ts               motor común (generación, Balanced, evaluación)
src/core/game/flags.ts, capitals.ts   reglas, elegibilidad y DistractorSource de cada categoría
src/data/flagSimilarity.ts, capitalConfusions.ts   datos curados
src/features/choice/                  ChoiceGame.tsx, ChoiceResults.tsx, choiceGame.ts (reductor puro), Choice.css
src/features/game/launch.ts           modos flags/capitals y parámetro q
src/App.tsx, features/home, i18n      pantallas, botones, textos; capitalName/decoyName/note (es/en)
docs/geo/banderas.md, capitales.md    fuentes, criterios y correcciones
```

- Una pantalla de partida para ambos modos (difieren en datos y textos); sin "framework de modos" para modos futuros.
- `core` solo maneja ids; la presentación (bandera, nombre, capital) es de la interfaz.

## 8. Testing

- **Motor:** exactamente una opción correcta; `optionsPerQuestion` opciones distintas; ninguna pareja `sameLook`; respuesta no repetida como distractor; Balanced usa cada cubo y cae al siguiente cuando falta; La Haya nunca en NLD; reproducible por semilla; semilla de referencia fijada por modo y dirección; pool insuficiente → error explícito; integración con la sesión (2 intentos, 100/40, revelado, `summarize`).
- **Datos:** todo país de los GameSets con bandera y capital; nombres `es`/`en` no vacíos y sin duplicados; overrides aplicados (KAZ Astaná, XKX Pristina) y ninguno huérfano; señuelos que no son capitales de ningún país; SVG seguros, con hash y proporción; ninguna bandera idéntica a otra (hash distinto); notas presentes en LUX, MCO, SMR, VAT, NLD, CHE.
- **Traducciones:** todos los textos nuevos en `es` y `en` (tipo `Messages`); `capitalName`, `decoyName`, `note` en ambos idiomas.
- **Integración:** 3 conjuntos × 2 modos × 3 direcciones × 20 semillas → partidas perfectas = 1000; ninguna pregunta inválida.
- **Navegador:** `browser:choice` (escritorio y móvil) para ambos modos y direcciones; regresión `browser:check`, `browser:locate`, `browser:place`, `browser:seams`.

## 9. Riesgos

| #   | Riesgo                                                                    | Mitigación                                                             |
| --- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| R1  | Fuente desactualizada (Astaná ya visto)                                   | Overrides con referencia; revisión manual contra Wikidata al regenerar |
| R2  | Capital discutible (NLD, CHE)                                             | Decisión explícita, nota tras responder, La Haya fuera de las opciones |
| R3  | Señuelo discutible (ciudad más poblada mal georreferenciada en la fuente) | Revisión de la lista generada en el plan; override si hiciera falta    |
| R4  | Peso de algunas banderas en móvil (Malta 310 KB)                          | Carga por pregunta y precarga de la siguiente; gzip; revisar en iPhone |
| R5  | SVG con contenido activo                                                  | Validación estricta y uso como `<img>`                                 |
| R6  | Opciones que se ven iguales                                               | `sameLook` (texto y hash de bandera) en el motor y tests               |
| R7  | Regresiones en Locate/Place/Explore (`launch`, `App`, `GameSetup`)        | Cambios aditivos; suites de navegador existentes                       |

## 10. Lo que queda al implementador

Estilos provisionales, textos secundarios, estructura interna del reductor y de la pantalla, dentro de lo descrito.

## 11. Decisiones del usuario (2026-11-02)

| #   | Decisión                                                                                                                                     |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | «Banderas» y «Capitales», bidireccionales, mezcla por defecto                                                                                |
| D2  | 4 opciones, 2 intentos, 100/40 (provisional), reglas configurables por modo, sesión sin modificar                                            |
| D3  | Estrategia Balanced por tipo de pregunta (banderas: similitud visual, proximidad, azar; capitales: proximidad, confusiones, azar), ampliable |
| D4  | Ámsterdam; La Haya documentada como sede del Gobierno                                                                                        |
| D5  | Astaná, documentando fuente y diferencia con Natural Earth                                                                                   |
| D6  | No excluir países por preguntas fáciles; tratar expresamente los casos de nombre compartido o capital que requiere aclaración                |
| D7  | Banderas con versión fija, SVG locales, atribución conservada, SVG validados, proporciones originales, sin archivos innecesarios             |
| D8  | Banderas parecidas permitidas juntas; la similitud es un factor de los distractores                                                          |
| D9  | Sin mapa durante la pregunta; mapa en la revisión de errores                                                                                 |
| D10 | «Banderas» y «Capitales»                                                                                                                     |

## 12. Pendiente de confirmar

| #   | Cuestión           | Propuesta                                                                                                                           |
| --- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | Fuente de banderas | `fonttools/region-flags` (dominio público, proporciones oficiales, commit fijado) en lugar de `flag-icons` 7.6.0 (MIT, todas a 4:3) |
