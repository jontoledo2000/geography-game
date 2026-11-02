# Geography Game

Juego educativo de geografía: mapas interactivos fluidos, varios modos (Locate, Place, Flags, Capitals, Shapes) y sesiones cortas. Web de escritorio primero, compatible con navegador móvil; iOS después (Capacitor por defecto). Proyecto indie, un desarrollador, en Windows.

Fase actual y plan: `docs/superpowers/plans/`. Decisiones: `docs/decisions/` (ADR). Antes de cambiar el stack o la arquitectura, escribe o actualiza un ADR.

## Stack

React 19 + Vite + TypeScript (`~6.0`, ver ADR 0001) · SVG para el mapa · Natural Earth para geometrías · Vitest · ESLint + Prettier · npm · Node ≥ 24. Sin backend, sin monorepo.

## Comandos

- `npm run dev`: servidor de desarrollo
- `npm run check`: typecheck + lint + formato + tests. **Debe pasar antes de dar algo por terminado.**
- `npm test` / `npm run test:watch`
- `npm run build`
- `npm run data:build` / `npm run data:preview`: regenerar el dataset y su vista previa visual
- Despliegue de prueba (manual, Cloudflare Worker `geo-app`): `docs/deploy.md`
- `npm run data:names`: regenerar los nombres de países (CLDR)
- `npm run data:capitals` / `npm run data:flags`: regenerar capitales (Natural Earth) y banderas (region-flags); ver `docs/geo/capitales.md` y `banderas.md`
- `npm run browser:check` / `browser:locate` / `browser:place` / `browser:choice` / `browser:seams` / `browser:perf`: interacciones, costuras del mapa sin fronteras y fps en Chromium headless (con `npm run preview` activo; ver `scripts/browser/README.md`)

## Arquitectura

```
src/core/       TS puro: modelo geográfico, cámara, hit testing, reglas. SIN React, SIN DOM.
src/map/        Renderizado SVG del mapa y adaptación de gestos (pointer events) a la cámara.
src/features/   Pantallas y modos de juego (componen core + map + ui).
src/ui/         Componentes compartidos y estilos.
src/platform/   Adaptadores de plataforma (storage, haptics...). Solo cuando haga falta.
data-pipeline/  Scripts Node que generan los datos geográficos desde fuentes fijadas.
docs/           ADRs, planes y documentación técnica específica.
```

Reglas:

- `src/core` no importa React, DOM ni capas superiores (lo impone ESLint). Es el código que se reutilizará en iOS.
- La geometría llega **pre-proyectada** desde el pipeline; la app no proyecta en tiempo de ejecución. Pan/zoom = una transformación de cámara.
- El hit testing se hace en `core` con coordenadas de mapa, **no** con eventos sobre elementos SVG individuales.
- La lógica de negocio no vive en componentes. Los componentes llaman a funciones puras.
- No crees carpetas o módulos vacíos "por si acaso". No introduzcas abstracciones hasta el segundo uso real.

## Datos geográficos

- Fuente única de verdad: salida generada por `data-pipeline/` (versionada en el repo); las descargas crudas van a `data-pipeline/.cache/` (ignorado).
- Fuentes permitidas: Natural Earth (dominio público), datasets CC0/MIT/ISC verificados. **Prohibido** mezclar datos ODbL u otras licencias share-alike (p. ej. `mledoze/countries`).
- Identificadores: ISO 3166-1 alpha-3; excepciones documentadas (p. ej. Kosovo `XKX`).
- Decisiones sobre territorios y casos geopolíticos: `docs/geo/` (no las decidas en código sin documentarlas).

## Convenciones de código

- Código, identificadores y commits en inglés; documentación en español.
- Funciones puras y tipos explícitos en `core`. Sin `any`. Sin enums de TS (`erasableSyntaxOnly`): usa uniones de literales.
- Importaciones relativas con extensión `.ts`/`.tsx`.
- Componentes React: funciones con nombre exportado (`export function MapView`), un componente por archivo.
- Tests junto al código: `foo.ts` → `foo.test.ts`.

## Testing

- Prioridad: `src/core` y validaciones del pipeline (integridad de datos, transformaciones de cámara, hit testing, casos especiales: microestados, islas, enclaves, multipolígonos).
- TDD para lógica de `core`. Tests útiles, no porcentajes de cobertura arbitrarios.
- La UI se verifica manualmente en navegador (escritorio + móvil) hasta que exista un motivo para tests E2E.

## Dependencias

- Cada dependencia nueva requiere justificación (qué resuelve, alternativa sin ella, licencia, tamaño). Pregunta antes de instalar.
- No añadir por anticipación: gestores de estado, Tailwind, librerías de animación, backends (Supabase, etc.).
- Las dependencias exclusivas del pipeline van en `devDependencies` y nunca se importan desde `src/`.

## Compatibilidad web / iOS

- Entrada unificada con Pointer Events (ratón, táctil, lápiz); `touch-action: none` en el mapa.
- Objetivos táctiles ≥ 44 px; los microestados se seleccionan por tolerancia en píxeles de pantalla.
- Nada de APIs exclusivas de Chromium. Safari iOS es plataforma objetivo (será el WebView de Capacitor).
- Accesos a `window`, `localStorage`, etc. solo fuera de `core`.

## Git

- `main` siempre estable. Trabajo en ramas `feat/…`, `fix/…`, `chore/…`.
- Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `test:`, `refactor:`).
- **No hacer commit, push ni acciones remotas sin autorización explícita.** Nunca operaciones destructivas.
