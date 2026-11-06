# Grupos didácticos

Grupos pequeños de países que las sesiones guiadas de S6 presentan juntos (spec S6 §7.3). Son datos (`src/data/didacticGroups.ts`), como los GameSets.

## Criterio

1. **Anclas primero:** países grandes o muy conocidos.
2. **Después, vecindad:** grupos de países contiguos, que se recuerdan mejor juntos.
3. **Microestados al final:** son un reto aparte.
4. Entre 3 y 6 países por grupo.

Cada lista de grupos declara su GameSet y debe ser una **partición exacta** de él (sin duplicados, omisiones ni sobrantes). Un test lo comprueba (`src/data/didacticGroups.test.ts`).

## Europa (`europe-extended`, 46 países)

| #   | Id              | Grupo                                    | Países                       |
| --- | --------------- | ---------------------------------------- | ---------------------------- |
| 1   | `anchors`       | Anclas                                   | ESP, FRA, ITA, DEU, GBR      |
| 2   | `atlantic`      | Atlántico                                | PRT, IRL, BEL, NLD, LUX      |
| 3   | `central`       | Centro                                   | POL, CZE, SVK, AUT, CHE, HUN |
| 4   | `nordic`        | Nórdicos                                 | NOR, SWE, FIN, DNK, ISL      |
| 5   | `east`          | Este                                     | RUS, UKR, BLR, ROU, MDA      |
| 6   | `baltic`        | Bálticos                                 | EST, LVA, LTU                |
| 7   | `west-balkans`  | Balcanes occidentales                    | SVN, HRV, BIH, SRB, MNE      |
| 8   | `south-balkans` | Balcanes del sur y Mediterráneo oriental | ALB, MKD, XKX, GRC, BGR, CYP |
| 9   | `microstates`   | Microestados                             | AND, MCO, SMR, VAT, LIE, MLT |

Aprobados provisionalmente (2026-11-06); se revisarán con la validación del corte 1.

## Ampliación

Otro continente o conjunto añade su propia `GroupList` con su `setId`; la progresión no cambia.
