# ADR 0001 — Stack inicial

- **Estado:** aceptada (provisional, revisable al cierre de la Fase 1)
- **Fecha:** 2026-10-31

## Contexto

Juego educativo de geografía. Prioridad: web de escritorio, compatible con navegador móvil; iOS después. Un único desarrollador en Windows, sin Mac. El mayor riesgo técnico es el motor de mapas (rendimiento, hit testing, drag-and-drop).

## Decisión

- **React + Vite + TypeScript** para la web. **SVG** como renderizador inicial.
- **Motor y lógica geográfica en TypeScript puro** (`src/core/`), sin React ni DOM.
- **Geometría pre-proyectada en el pipeline**: la app recibe coordenadas planas listas para dibujar y para hit testing. Los paths son derivables a SVG, `Path2D` (Canvas) o Skia, lo que mantiene el renderizador sustituible.
- **Natural Earth v5.1.2** como fuente de geometrías (dominio público).
- **Vitest** para tests; **ESLint + Prettier** para calidad.
- **npm** como gestor de paquetes (pnpm no está instalado y no aporta nada sin monorepo).
- Sin backend, sin monorepo.
- **iOS:** Capacitor como vía por defecto; Expo + Skia como alternativa. Se decide con datos medidos (Safari iOS en Fase 1, prototipo de CI macOS antes de la Fase 4).

## Alternativas descartadas (por ahora)

- **Expo universal (RN Web):** mejor ciclo de desarrollo nativo sin Mac, pero penaliza la web, que es el producto inicial (Skia web ≈ 2,9 MB gzip; dos capas de abstracción al depurar el mapa).
- **Canvas desde el inicio:** más rendimiento potencial, peor depuración y accesibilidad. Plan B si SVG no alcanza los objetivos de la Fase 1; el cambio es barato gracias a la geometría pre-proyectada.

## Consecuencias

- `TypeScript ~6.0`: TypeScript 7 (port nativo) aún no es compatible con `typescript-eslint` 8.x (peer `<6.1.0`). Revisar cuando lo sea.
- `npm audit` reporta una vulnerabilidad moderada en `minimatch` ([GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249), CVSS 6.9, solo disponibilidad):
  - **Afecta** a `minimatch < 11.0.1`; instalado `10.2.6`, vía `eslint@10.14.0`, `@eslint/config-array@0.23.5` y `@typescript-eslint/typescript-estree@8.72.1`.
  - **Disparador:** un patrón glob controlado por un atacante con `**/../` y `optimizationLevel ≥ 2`. Aquí los patrones los escribimos nosotros en la configuración de ESLint y solo se ejecuta en desarrollo; no se distribuye en la app → exposición práctica nula.
  - **No existe actualización compatible** (revisado 2026-10-31): el único parche es `11.0.1+` (mayor); no hay backport en 10.x, y `@eslint/config-array@latest` exige `minimatch ^10.2.4`.
  - **Descartado:** `npm audit fix --force` (degradaría ESLint a v4) y `overrides` forzando `minimatch@11` fuera del rango declarado por ESLint.
  - **Revisión:** cuando ESLint/`@eslint/config-array` acepten `minimatch@11` (`npm ls minimatch` + `npm audit`).
