# Capitales (modo Capitales)

Decisiones aprobadas el 2026-11-02 (spec S5, D4–D6). Datos: `src/data/capitals.json`, generado con `npm run data:capitals` (`data-pipeline/capitals.ts`). Correcciones: `data-pipeline/capitals.overrides.ts`. Los tests de `src/data/capitals.test.ts` fijan todo lo que se describe aquí.

## Fuente

- Natural Earth `ne_10m_populated_places` **v5.1.2**, dominio público, SHA-256 `9b8e3de09048ef00dfc70357dbb9fa324493f214b5e0ae4daf1aa79a8d10116b` (la misma versión que el mapa).
- Nombres: `NAME_ES` y `NAME_EN` (procedentes de Wikidata en Natural Earth) y `WIKIDATAID`. Coinciden con la norma de la Fundéu (Kiev, Chisináu, Tiflis, Ereván, Skopie, Vilna, Tallin, Reikiavik, Liubliana, La Valeta…).
- Se cubren los 51 países de los GameSets.

## Regla

- **Capital:** el único lugar del país con `FEATURECLA = "Admin-0 capital"`. Nunca son respuesta las capitales regionales (`Admin-0 region capital`: Edimburgo, Banja Luka, Funchal, Batumi…) ni las alternativas (`Admin-0 capital alt`: La Haya).
- **Señuelo** (distractor de «¿Cuál es la capital de X?»): la ciudad más poblada del país que no es capital ni capital alternativa, por población de la ciudad (`POP_MIN`), si tiene al menos 50 000 habitantes. Con la población metropolitana (`POP_MAX`) salían Katowice (Polonia), Stuttgart (Alemania) y Tiráspol (Transnistria, para Moldavia); por eso se usa `POP_MIN`. Sin señuelo: Andorra, Vaticano, Malta, Montenegro, San Marino, Liechtenstein, Luxemburgo, Mónaco e Islandia.

## Correcciones respecto a Natural Earth

| País | Fuente                  | Dato usado          | Motivo                                                                                                                                                               |
| ---- | ----------------------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| KAZ  | Nur-Sultan / Nur-Sultán | **Astana / Astaná** | La ciudad recuperó el nombre de Astaná en septiembre de 2022; Natural Earth 5.1.2 no lo recoge. Mismo lugar (Wikidata [Q1520](https://www.wikidata.org/wiki/Q1520)). |
| XKX  | `ADM0_A3 = KOS`         | Pristina para `XKX` | Natural Earth usa otro código para Kosovo (ver `europa-territorios.md`).                                                                                             |

Nombres de señuelos corregidos (solo en español; `DECOY_NAME_OVERRIDES`, tras la revisión independiente de S5):

| País | Fuente     | Nombre usado   | Motivo                                                                                      |
| ---- | ---------- | -------------- | ------------------------------------------------------------------------------------------- |
| KAZ  | Alma Ata   | **Almaty**     | «Alma Ata» es el nombre soviético; la ciudad se llama Almaty desde 1993 (Fundéu: «Almaty»). |
| BIH  | Bania Luka | **Banja Luka** | Grafía habitual en español (es.wikipedia, prensa).                                          |

Cada corrección guarda lo que dice la fuente: si la fuente cambia (o se corrige), la generación falla en lugar de sobrescribir datos buenos.

## Casos especiales de capitalidad

Las notas se muestran **después** de responder, nunca antes.

| País | Capital             | Nota                                                                                                                                                      |
| ---- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NLD  | Ámsterdam           | Capital según la Constitución; el Gobierno y el Parlamento tienen su sede en La Haya. La Haya nunca aparece como opción en preguntas de los Países Bajos. |
| CHE  | Berna               | La Constitución no fija capital: Berna es la ciudad federal y sede del Gobierno.                                                                          |
| LUX  | Luxemburgo          | La capital es la ciudad de Luxemburgo (mismo nombre que el país).                                                                                         |
| MCO  | Mónaco              | Ciudad-estado: país y capital coinciden.                                                                                                                  |
| SMR  | San Marino          | La capital es la ciudad de San Marino (mismo nombre que el país).                                                                                         |
| VAT  | Ciudad del Vaticano | Ciudad-estado: Ciudad del Vaticano es el propio Estado.                                                                                                   |

Nicosia (Chipre) es una ciudad dividida, pero la respuesta es inequívoca y no lleva nota. Ningún país se excluye por tener una pregunta fácil (D6).

## Capitales que se confunden

Grupos curados a mano en `src/data/capitalConfusions.ts`: países cuyas capitales se suelen confundir (por nombre parecido o por proximidad). Son el cubo «similar» de la estrategia Balanced en el modo Capitales, junto al señuelo del país.

| Grupo                         | Países                  |
| ----------------------------- | ----------------------- |
| Bratislava y Liubliana        | SVK, SVN                |
| Bálticos                      | EST, LVA, LTU           |
| Bucarest, Budapest y Belgrado | ROU, HUN, SRB           |
| Praga y Bratislava            | CZE, SVK                |
| Balcanes occidentales         | HRV, BIH, SRB, MNE      |
| Skopie y Sofía                | MKD, BGR                |
| Cáucaso                       | GEO, ARM, AZE           |
| Viena y Budapest              | AUT, HUN                |
| Chisináu y Bucarest           | MDA, ROU                |
| Benelux                       | BEL, LUX, NLD           |
| Nórdicos                      | NOR, SWE, DNK, FIN, ISL |

## Regenerar

`npm run data:capitals` descarga (o reutiliza) la fuente fijada, verifica su hash y reescribe el JSON. Revisar el diff antes de hacer commit y contrastar con Wikidata cualquier cambio de nombre.
