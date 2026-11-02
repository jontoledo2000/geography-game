# Data pipeline

Genera `src/data/europe.json` a partir de fuentes fijadas. Es reproducible: misma fuente (hash) + misma configuración → mismo resultado.

```sh
npm run data:fetch   # descarga a data-pipeline/.cache/ (ignorado) y verifica SHA-256
npm run data:build   # proyecta, recorta, simplifica y escribe src/data/europe.json + reports/ (incl. la vista previa)
npm run data:preview # solo regenera reports/europe.preview.svg
npm run data:names   # regenera src/data/names.{es,en}.json (nombres de países, CLDR)
npm run data:capitals # regenera src/data/capitals.json (capitales y señuelos, Natural Earth)
npm run data:flags   # regenera public/flags/*.svg + COPYING y src/data/flags.json (region-flags, commit fijado)
npm test             # valida integridad y fidelidad del dataset
```

TypeScript se ejecuta directamente con Node ≥ 24 (type stripping nativo): sin `tsx` ni compilación previa.

## Archivos

| Archivo                      | Responsabilidad                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------- |
| `sources.ts`                 | URL, versión, licencia y hash de cada fuente                                    |
| `fetch.ts`                   | Descarga con caché y verificación de hash                                       |
| `europe.config.ts`           | Proyección, cobertura, vista inicial, ids, fusiones, estados, simplificación    |
| `rings.ts`                   | Limpieza de anillos y agrupación en polígonos (exterior + huecos)               |
| `build.ts`                   | Construcción del dataset y del informe de métricas                              |
| `reports/europe.report.json` | Métricas por país: vértices, áreas, polígonos descartados                       |
| `preview.ts`                 | Vista previa visual: `reports/europe.preview.svg` (ids, estados, vista inicial) |

Criterios geopolíticos: [`docs/geo/europa-territorios.md`](../docs/geo/europa-territorios.md).

## Nombres de países (`names.ts`)

`src/data/names.es.json` y `names.en.json` (`id → nombre`) se generan una vez y se versionan: la app nunca depende del CLDR del navegador.

1. id → ISO 3166-1 alfa-2 con `ISO_A2_EH` de la primera feature de origen de cada forma (los 73 ids tienen código; `XKX` → `XK`).
2. Nombre con `Intl.DisplayNames` de Node (Node 24.22.1 trae **CLDR 48.0**, licencia Unicode-3.0). La versión exacta queda en el campo `source` del JSON.
3. Correcciones documentadas en `names.overrides.ts`, con su motivo: `PSE` "Palestina"/"Palestine" (CLDR: "Territorios Palestinos"), `ALA` "Islas Åland" (CLDR quita la Å en español), `BIH` en "Bosnia and Herzegovina" (CLDR usa "&").

Regenerar con otra versión de Node puede cambiar nombres: revisar el diff antes de hacer commit.

## Capitales (`capitals.ts`)

`src/data/capitals.json` (`id → { es, en, wikidata, note?, decoy? }`) desde Natural Earth `ne_10m_populated_places` v5.1.2 (fijada en `sources.ts`), con las correcciones documentadas en `capitals.overrides.ts`. Regla, señuelos y casos especiales: [`docs/geo/capitales.md`](../docs/geo/capitales.md).

## Banderas (`flags.ts`)

Copia sin modificar las 51 banderas de los GameSets desde `fonttools/region-flags` (commit fijado en `sources.ts`) a `public/flags/<hash>.svg` (nombre neutro: 16 primeros dígitos de su SHA-256, para que el archivo no revele la respuesta), con su `COPYING`, y escribe `src/data/flags.json` (`hash`, proporción). Valida la seguridad de cada SVG (`svgProblems`). Detalle: [`docs/geo/banderas.md`](../docs/geo/banderas.md).

## Dependencias (solo desarrollo; nunca importadas desde `src/`)

Verificadas el 2026-10-31 con `npm view` antes de instalar:

| Paquete                                        | Versión | Licencia | Uso                                                    |
| ---------------------------------------------- | ------- | -------- | ------------------------------------------------------ |
| `d3-geo`                                       | 3.1.1   | ISC      | Proyección LAEA, recorte, áreas esféricas              |
| `topojson-server`                              | 3.0.1   | ISC      | Topología: fronteras compartidas como arcos únicos     |
| `topojson-simplify`                            | 3.0.3   | ISC      | Simplificación Visvalingam que preserva topología      |
| `topojson-client`                              | 3.1.0   | ISC      | Reconstrucción y `merge` (disolver fronteras internas) |
| `polylabel`                                    | 2.1.0   | ISC      | Punto de etiqueta dentro del polígono                  |
| `@types/*`, `@types/geojson`, `@types/node@24` | —       | MIT      | Tipos                                                  |

`polylabel` no publica tipos: declaración local en `polylabel.d.ts`.

## Algoritmo (resumen)

1. Cada feature se proyecta y recorta con el stream de d3 (`precision 0.01`), se redondea a 3 decimales (≈ 6,9 m) y se agrupa en polígonos por orientación (`rings.ts`).
2. Topología plana (`topojson-server`): cada frontera compartida es un único arco, así que vecinos simplificados nunca dejan huecos ni solapes.
3. `presimplify` (Visvalingam, área de triángulo en unidades²) + **protección** (peso ∞) de: todos los arcos de países < 3000 km² y todos los arcos de anillos < 50 km² (islas, enclaves). Una isla puede perder vértices, nunca desaparecer.
4. `simplify(minWeight = 0.02 unidades² ≈ 0,94 km²)`; `merge` por id (disuelve fronteras internas de las fusiones, p. ej. Chipre).
5. Metadatos: `bbox`, `labelPoint` (`polylabel` sobre el polígono mayor), `areaKm2` (área esférica de la fuente sin simplificar ni recortar).

El build es determinista (mismo hash de salida en ejecuciones repetidas).

## Resultados (dataset actual)

| Métrica                                                                                | Valor                                                                                                                         |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Formas                                                                                 | 73 (todas las de la cobertura, incluidos países de contexto)                                                                  |
| Vértices                                                                               | 138 203 → 76 911                                                                                                              |
| Tamaño                                                                                 | 1,37 MB (1 367 833 bytes) sin comprimir · **489 KB gzip** (objetivo orientativo: 400 KB)                                      |
| Desviación posicional máx. (Hausdorff dirigida, vértice original → borde simplificado) | sobre las 73 formas: mediana 0,92 km · p90 2,41 km (rango más cercano) · máx. 3,46 km (RUS)                                   |
| Desviación de área                                                                     | mediana 0,003 % · máx. 0,22 %                                                                                                 |
| Polígonos perdidos                                                                     | 0 por simplificación. (Chipre: las 11 partes fuente quedan en 1 polígono por la fusión; el informe mide "antes" ya fusionado) |
| Escala                                                                                 | 1 unidad = 6,853 km; cobertura 1000 × 848,7 unidades                                                                          |

Barrido de `minWeight` usado para elegir el valor (misma protección):

| `minWeight`        | gzip   | Desviación máx. | Mediana |
| ------------------ | ------ | --------------- | ------- |
| 0,02 (**elegido**) | 489 KB | 3,5 km          | 0,92 km |
| 0,05               | 369 KB | 7,2 km          | 1,7 km  |
| 0,1                | 289 KB | 17,8 km         | 2,6 km  |

Se prioriza la fidelidad sobre el tamaño (decisión del 2026-10-31). El 26 % de los vértices pertenece a formas fuera de todo GameSet; Groenlandia y Canadá suman el 18 % (fiordos en las esquinas de la cobertura).

## Validación (`npm test`)

- `src/data/anomalies.test.ts`: lista exacta de ids esperados (detecta países ausentes), sin picos (aristas > 25 unidades fuera del borde de cobertura; se comprueba que detecta uno inyectado), sin anillos degenerados, paths SVG válidos.
- `data-pipeline/preview.test.ts`: la vista previa está al día con el dataset y dibuja y etiqueta todos los países.
- `src/data/europe.test.ts`: esquema, ids, anillos (orientación, límites, finitud), `bbox`, `labelPoint`, enclaves (SMR y VAT fuera de ITA), microestados, multipolígonos, fusiones, estados y GameSets (44 / 46 / 51).
- `data-pipeline/validate.test.ts`: reconstruye la proyección con d3 a partir de los parámetros guardados y comprueba anclajes de cobertura, islas atlánticas sobre su país, proyección inversa, **equivalencia de áreas** (área proyectada × `kmPerUnit²` vs. área esférica, < 1 %), coherencia del informe, 0 polígonos perdidos, umbrales de área (2 % / 5 %), desviación ≤ 5 km y tamaño (guarda dura 600 KB).
- `data-pipeline/topo.test.ts` y `rings.test.ts`: helpers del build (anillos desde arcos con dirección, desviación posicional, agrupación de anillos).
- Comprobado por mutación: con `minWeight = 0.1` el test de desviación falla.
- Revisión independiente (2026-10-31): un bug confirmado y corregido — el área de anillos reconstruidos desde arcos ignoraba la dirección de los arcos invertidos (61 de 899 anillos con área errónea; PSE y una parte de CYP quedaban sobreprotegidos). Sin pérdida de geometría en ningún momento.

## Limitaciones conocidas

- **Microestados en la fuente 1:10m:** la geometría de Natural Earth es aproximada a esta escala. Vaticano: 0,01 km² en la fuente (real ≈ 0,49 km²); Mónaco: 18,8 km² (real ≈ 2 km²); Gibraltar: 3,7 km² (real ≈ 6,7 km²). San Marino, Liechtenstein, Andorra, Malta y Luxemburgo son coherentes. `areaKm2` es el área **de la geometría fuente**, no la oficial. La selección de microestados en S2 se resolverá con marcadores, no con su geometría.
- Accidentes menores que la rejilla de 3 decimales (≈ 7 m) desaparecen en el redondeo (antes de simplificar; no cuentan como pérdidas).
- Los tests de fidelidad leen `reports/europe.report.json`, generado por el mismo build; el test de coherencia impide que quede desfasado respecto al dataset.
