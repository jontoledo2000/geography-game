# Europa: criterios geográficos y geopolíticos

- **Estado:** aprobado para S1 y S2 (2026-10-31). Los GameSets siguen siendo configurables.
- **Configuración:** `data-pipeline/europe.config.ts` (fuente de verdad ejecutable) y `src/data/gameSets.ts`.

## Principio

La **geometría** es neutral y completa dentro de la cobertura: el dataset contiene todas las formas de Natural Earth que caen en ella (incluidos países de contexto como Marruecos o Irán). **Qué países se preguntan** lo deciden los **GameSets**. Las reglas de cada modo (p. ej. si un clic en Åland cuenta como Finlandia) usan `status` y `sovereignId`, no la geometría.

## Fuente

- Natural Earth **v5.1.2**, `ne_10m_admin_0_countries.geojson`, dominio público ([términos](https://www.naturalearthdata.com/about/terms-of-use/), verificado 2026-10-31). Hash fijado en `data-pipeline/sources.ts`.
- Natural Earth dibuja las fronteras según el **control de facto** ([política de fronteras disputadas](https://www.naturalearthdata.com/about/disputed-boundaries-policy/)).

## GameSets candidatos

| GameSet                             | Criterio                                                                                                             | Nº  |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------- | --- |
| `europe-m49`                        | Región 150 "Europe" de UN M49: 43 Estados miembros de la ONU + Santa Sede                                            | 44  |
| `europe-extended` (**por defecto**) | `europe-m49` + Chipre (UE, Consejo de Europa; M49 lo clasifica en Asia Occidental) + Kosovo (reconocimiento parcial) | 46  |
| `europe-with-transcontinental`      | `europe-extended` + Turquía, Georgia, Armenia, Azerbaiyán, Kazajistán                                                | 51  |

Lista M49 **verificada** el 2026-10-31 contra la [página oficial de la División de Estadística de la ONU](https://unstats.un.org/unsd/methodology/m49/): los 44 Estados coinciden; Chipre figura en Asia Occidental (145). M49 incluye además **territorios** en la región Europa (`ALA`, `FRO`, `GGY`, `IMN`, `JEY`, `SJM`, `GIB`); `europe-m49` toma **solo los Estados**. Svalbard y Jan Mayen (`SJM`) no es una forma separada en Natural Earth: forma parte de Noruega.

## Identificadores

`id = idOverrides[ADM0_A3] ?? ISO_A3_EH`. En la fuente, `ISO_A3` vale `-99` para Francia, Noruega, Kosovo y las zonas de Chipre; `ISO_A3_EH` lo corrige salvo para Kosovo y Chipre.

| `ADM0_A3` (NE) | id    | Motivo                                                                                                  |
| -------------- | ----- | ------------------------------------------------------------------------------------------------------- |
| `KOS`          | `XKX` | Kosovo no tiene código ISO 3166-1; `XKX` es el código provisional de uso común (Comisión Europea, etc.) |
| `ALD`          | `ALA` | Vía `ISO_A3_EH` (Åland)                                                                                 |
| `PSX`          | `PSE` | Vía `ISO_A3_EH` (Palestina)                                                                             |
| `SAH`          | `ESH` | Vía `ISO_A3_EH` (Sáhara Occidental)                                                                     |
| `KAB`          | `KAZ` | Vía `ISO_A3_EH`: Baikonur (arrendado a Rusia) se fusiona con Kazajistán                                 |

Cualquier id producido por más de una feature debe estar en `expectedMerges`; si no, el build falla.

## Fusiones

### Chipre (aceptado provisionalmente para el juego general)

`CYP` = `CYP` + `CYN` (República Turca del Norte de Chipre) + `CNM` (zona de amortiguación de la ONU) + `ESB` (Dhekelia) + `WSB` (Akrotiri).

- **Motivo:** en un juego general "Chipre" es la isla; un clic en el norte debe contar como Chipre.
- **Limitaciones (documentadas, no ocultas):**
  - El norte está bajo control de facto de la RTNC (solo reconocida por Turquía). Natural Earth la representa separada por su criterio de facto.
  - Dhekelia y Akrotiri son **territorio soberano británico** (Sovereign Base Areas); al fusionarlas se atribuyen a Chipre a efectos de juego, lo cual no es exacto jurídicamente.
  - La zona de amortiguación la administra la ONU.
- **Trazabilidad:** `CountryShape.sourceIds` conserva los códigos de origen de cada forma fusionada.
- **Revisión futura:** un modo "experto" podría usar formas separadas; la fusión es reversible desde la configuración.

### Kazajistán

`KAZ` + `KAB` (Baikonur, arrendado a Rusia hasta 2050). Fusión por coherencia con ISO (`ISO_A3_EH = KAZ`).

## Estado (`status`) y soberanía (`sovereignId`)

Por defecto `sovereign`. El campo `TYPE` de Natural Earth **no** es fiable para esto (marca Reino Unido, Francia o Åland como `Country`), así que el build exige una decisión explícita para cualquier feature con `TYPE` no soberano o con `SOVEREIGNT ≠ ADMIN`.

| id                  | status                 | sovereignId | Nota                                                                                     |
| ------------------- | ---------------------- | ----------- | ---------------------------------------------------------------------------------------- |
| `XKX`               | `partially_recognized` | —           | Kosovo                                                                                   |
| `PSE`               | `partially_recognized` | —           | Palestina (Estado observador de la ONU)                                                  |
| `ESH`               | `territory`            | —           | Sáhara Occidental (territorio no autónomo según la ONU)                                  |
| `ALA`               | `territory`            | `FIN`       | Región autónoma, parte integrante de Finlandia; NE la separa                             |
| `FRO`, `GRL`        | `territory`            | `DNK`       | Países constituyentes del Reino de Dinamarca                                             |
| `GIB`               | `territory`            | `GBR`       | Territorio británico de ultramar                                                         |
| `IMN`, `JEY`, `GGY` | `territory`            | `GBR`       | Dependencias de la Corona (no forman parte del Reino Unido; la Corona responde de ellas) |
| `ISR`               | `sovereign`            | —           | NE lo marca `Disputed`; revisado: Estado miembro de la ONU                               |

## Cobertura frente a vista inicial

- **Cobertura** (`width × height` del dataset): rectángulo proyectado que contiene los anclajes de `coverageAnchors` con un 2 % de margen: Azores, Canarias, Madeira, Islandia, Svalbard, Nueva Zembla, Urales, Bakú, Chipre y Creta. Todo lo que queda fuera se recorta.
- **Vista inicial** (`initialView`): encuadre por defecto de la cámara (Islandia–Volga, Chipre–Cabo Norte). Es independiente de la cobertura: **Canarias, Madeira y Azores están en los datos** aunque no se vean en el primer encuadre.
- Rusia, Kazajistán, Groenlandia y los países de contexto de África y Asia se recortan por el borde de la cobertura.

## Nombres

Los identificadores son independientes del idioma. Los nombres visibles salen de `src/data/names.<idioma>.json`, generados desde CLDR 48 con tres correcciones documentadas (Palestina, Islas Åland, "Bosnia and Herzegovina" en inglés); detalle en `data-pipeline/README.md`. El campo `name` del dataset (inglés de Natural Earth) es solo procedencia y no se muestra.

## Proyección

- **Implementación:** `d3.geoAzimuthalEqualArea()` de `d3-geo`, **esférica**, `rotate([-10, -52])` (centro en 10°E 52°N), escalada y trasladada para que la cobertura mida 1000 unidades de ancho, eje y hacia abajo.
- **No es EPSG:3035.** EPSG:3035 (ETRS89-LAEA) usa el mismo centro pero sobre el elipsoide GRS80, en metros, con falso este 4 321 000 y falso norte 3 210 000. Nuestra versión es esférica y en unidades de mapa arbitrarias: las coordenadas no son intercambiables y hay diferencias pequeñas de forma y posición respecto a la versión elipsoidal (no medidas).
- **Unidades:** `kmPerUnit = R / scale` con R = 6371,0088 km (radio medio IUGG). Al ser una proyección equivalente (equal-area) sobre la esfera, `área en unidades² × kmPerUnit²` reproduce el área esférica; los tests lo usan para validar proyección y unidades.
- **Recorte:** `clipExtent` de d3 sobre el rectángulo proyectado de cobertura, aplicado tras proyectar.

## Calidad de la fuente para microestados

A escala 1:10m, Natural Earth aproxima los microestados: el polígono del Vaticano mide 0,01 km² (real ≈ 0,49 km²) y el de Mónaco 18,8 km² (real ≈ 2 km²). No afecta a la identificación (los ids y los enclaves son correctos), pero sí a su forma. Métricas y detalle: `data-pipeline/README.md`.

## Decisiones aprobadas (2026-10-31)

1. **Conjunto por defecto:** `europe-extended` (46), `DEFAULT_GAME_SET` en `src/data/gameSets.ts`. Los otros conjuntos siguen disponibles (el explorador permite cambiarlo).
2. **Territorios:** se pueden seleccionar en el explorador, que muestra su nombre y su soberanía (`sovereignId`), pero **no puntúan** en los modos de juego ni se aceptan como respuesta equivalente a su Estado soberano (tocar Åland no es una respuesta válida para Finlandia).
3. **Selección:** la contención geométrica exacta manda; marcadores, tolerancia de costa y zoom contextual solo resuelven ambigüedades, que nunca se resuelven eligiendo un país arbitrariamente (ver el plan, Task 6).
4. **Fuente:** se mantiene Natural Earth; no se añaden fuentes hasta observar problemas concretos en el mapa.
5. **Fidelidad antes que tamaño:** se mantienen los 489 KB gzip y la simplificación actual; la preservación de islas y enclaves tiene prioridad sobre la compresión.

## Modo Banderas

Fuente, licencia, proporciones, seguridad y peso de las banderas: [`banderas.md`](banderas.md).

## Modo Capitales

Fuente, regla, correcciones y casos especiales de capitalidad: [`capitales.md`](capitales.md).

## Modo Colocar países

Qué países pregunta Place y qué geometría omiten sus piezas (sin cambiar el dataset): [`place-countries.md`](place-countries.md).

## Decisiones pendientes

1. Insets o vistas dedicadas para Canarias, Madeira y Azores (los datos ya están).
2. Representación de Chipre en un posible modo experto.
3. Tamaño (aplazado por la decisión 5): opciones por orden de impacto si hiciera falta: reducir la cobertura noroeste (Groenlandia/Canadá), simplificar más las formas lejos de la vista inicial, o niveles de detalle (LOD) cargados según el zoom.
4. Fuente de mayor resolución para microestados, solo si se observan problemas (dominio público o licencia permisiva; OSM queda excluido por ODbL).
