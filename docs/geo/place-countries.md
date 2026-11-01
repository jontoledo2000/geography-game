# Colocar países (Place): elegibilidad y piezas

Decisiones aprobadas el 2026-11-01 (spec S4, D5, D6, P1). Fuente de verdad en código: `PLACE_EXCLUSIONS` y `PLACE_RULES.piecePolicy` en `src/core/game/place.ts`; los tests de `place.test.ts` y `piece.test.ts` fallan si este documento y el código divergen.

## Principio

La geometría no cambia: los países excluidos o las partes omitidas **siguen en el dataset**, se dibujan en el mapa y se juegan en Locate. Place solo decide qué países pregunta y qué polígonos forman la pieza que se arrastra.

## Países excluidos de Place

Elegibles = países del GameSet que no están en esta lista. No hay umbral de área: cada exclusión es explícita y se puede retirar cambiando la lista (y subiendo `PLACE_RULES.version`, porque cambia lo que produce una semilla).

| País | Motivo        | Detalle                                                                                                                 |
| ---- | ------------- | ----------------------------------------------------------------------------------------------------------------------- |
| RUS  | `clipped`     | Recortado por la cobertura: la silueta tiene bordes rectos artificiales que delatan su posición, y no cabe en la vista. |
| KAZ  | `clipped`     | Recortado por la cobertura (solo en `europe-with-transcontinental`).                                                    |
| VAT  | `impractical` | ≈ 0,1 km de ancho en los datos: menos de 1 px incluso con el zoom máximo en un iPhone vertical.                         |
| MCO  | `impractical` | ≈ 6 km: unos 11 px con el zoom máximo en iPhone, por debajo del objetivo táctil de 44 px.                               |
| SMR  | `impractical` | ≈ 10 km: unos 19 px con el zoom máximo en iPhone.                                                                       |

Se mantienen, aunque son pequeños: Liechtenstein (≈ 43 px con zoom máximo en iPhone), Andorra (55 px), Malta (66 px) y Luxemburgo (148 px), con halo de agarre de 44 px y tolerancia mínima de 25 km.

Recuentos: `europe-m49` 40, `europe-extended` 42, `europe-with-transcontinental` 46.

## Geometría omitida de las piezas

Política del MVP: `main-cluster` con 400 km. La pieza es el polígono de mayor área más los polígonos cuya caja dista ≤ 400 km de la caja de ese polígono (sin encadenar). Lo omitido no se arrastra, pero se resalta junto al país al acertar o revelar, y no afecta a la validación (la pieza solo se traslada).

| País | Omitido             | Polígonos | Área aprox. |
| ---- | ------------------- | --------- | ----------- |
| ESP  | Islas Canarias      | 8         | 7 441 km²   |
| PRT  | Azores y Madeira    | 14        | 3 402 km²   |
| NOR  | Svalbard, Jan Mayen | 21        | 61 352 km²  |
| CAN  | Islas del Atlántico | 5         | 499 km²     |

Canadá solo es contexto (no está en ningún GameSet); figura porque la regla también le afecta. Ningún otro país omite geometría: Sicilia, Cerdeña, Córcega, Creta, Shetland, Bornholm, Baleares, Ceuta y Melilla forman parte de sus piezas.

El modelo admite la política `full` (todos los polígonos) para el futuro; cambiarla sube `version`.
