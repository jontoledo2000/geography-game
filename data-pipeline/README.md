# Data pipeline

Genera `src/data/europe.json` a partir de fuentes fijadas. Es reproducible: misma fuente (hash) + misma configuración → mismo resultado.

```sh
npm run data:fetch   # descarga a data-pipeline/.cache/ (ignorado) y verifica SHA-256
npm run data:build   # proyecta, recorta, simplifica y escribe src/data/europe.json + reports/
npm test             # valida integridad y fidelidad del dataset
```

TypeScript se ejecuta directamente con Node ≥ 24 (type stripping nativo): sin `tsx` ni compilación previa.

## Archivos

| Archivo                      | Responsabilidad                                                              |
| ---------------------------- | ---------------------------------------------------------------------------- |
| `sources.ts`                 | URL, versión, licencia y hash de cada fuente                                 |
| `fetch.ts`                   | Descarga con caché y verificación de hash                                    |
| `europe.config.ts`           | Proyección, cobertura, vista inicial, ids, fusiones, estados, simplificación |
| `rings.ts`                   | Limpieza de anillos y agrupación en polígonos (exterior + huecos)            |
| `build.ts`                   | Construcción del dataset y del informe de métricas                           |
| `reports/europe.report.json` | Métricas por país: vértices, áreas, polígonos descartados                    |

Criterios geopolíticos: [`docs/geo/europa-territorios.md`](../docs/geo/europa-territorios.md).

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
