# Rendimiento del mapa de Europa (S2)

- **Fecha:** 2026-10-31 · **Commit base:** rama `feat/s1-geo-pipeline`, Task 8.
- **Script:** `npm run browser:perf` (`scripts/browser/perf.mjs`), sobre `npm run build` + `npm run preview`.
- **Criterio del plan:** ≥ 55 fps de mediana en escritorio; ≥ 45 fps con CPU ×4 y en iPhone real.

## Método

- Edge (Chromium) **headless** en Windows 11, GPU real (ANGLE / D3D11, AMD Radeon integrada). No es software rendering.
- Durante 5 s, en cada `requestAnimationFrame` se envía un evento `wheel` sintético al SVG con el ancla moviéndose en círculo: la cámara cambia en todos los frames (zoom de entrada y salida dentro de los límites, con desplazamiento). Antes se amplía 1,6× para tener más detalle en pantalla.
- Medición con una traza de Chromium (no con `requestAnimationFrame`, que solo ve el hilo principal):
  - **Actualizaciones/s:** commits del hilo principal al compositor dentro de la ventana de entrada (cada uno es una cámara nueva en pantalla) e intervalo entre ellos.
  - **Frames descartados:** `PipelineReporter` con estado `STATE_DROPPED`.
  - **Hilo principal por frame:** duración de `ProxyMain::BeginMainFrame` (script + estilo + layout + grabación de pintado).
- `CPU ×4` = `Emulation.setCPUThrottlingRate(4)`. "Móvil" = emulación 390×844 a 3× (tamaño y densidad de iPhone), **no** un iPhone.

## Resultados medidos

Cuatro ejecuciones; rango entre ejecuciones:

| Escenario                   | Actualizaciones/s | Intervalo p50 / p95 | Descartados | Hilo principal p50 / p95 / máx.  |
| --------------------------- | ----------------- | ------------------- | ----------- | -------------------------------- |
| Escritorio 1280×800, CPU ×1 | 59,7 – 60,0       | 16,6 / 17,4–18,3 ms | 0 – 0,5 %   | 1,7–3,7 / 2,2–5,1 / ≤ 6,3 ms     |
| Escritorio 1280×800, CPU ×4 | 59,0 – 59,7       | 16,7 / 18,8–22,5 ms | 0,6 – 1,6 % | 6,7–13,9 / 11,4–19,0 / ≤ 36,6 ms |
| Móvil (emulado) 390×844 @3x | 59,8 – 59,9       | 16,6 / 17,4–18,0 ms | 0 – 0,3 %   | 1,7–3,2 / 2,1–4,9 / ≤ 10,3 ms    |
| Móvil (emulado), CPU ×4     | 58,7 – 60,0       | 16,6 / 18,3–20,8 ms | 0 – 1,2 %   | 6,7–12,5 / 8,7–18,2 / ≤ 26,7 ms  |

**Lectura:** el mapa se actualiza a ~60 fps en todos los escenarios, por encima de los objetivos del plan. Con CPU ×4 el hilo principal se acerca al presupuesto de 16,7 ms en el p95 y lo supera en picos aislados (≤ 1,6 % de frames descartados): el margen existe pero no es amplio.

## Pendiente (no medido)

- **iPhone real (Safari iOS):** objetivo ≥ 45 fps. Es la medida que decide. Medición objetiva: Web Inspector de Safari (Timelines → Rendering Frames) desde un Mac con el iPhone conectado; sin Mac, solo valoración subjetiva de fluidez.
- **Firefox y Safari de escritorio:** sin medir.
- **Gestos reales** (dedos, trackpad) frente a eventos sintéticos: la entrada sintética no incluye el coste del sistema de entrada del sistema operativo.

## Si el iPhone no llega

Opciones, de menor a mayor coste (abrir ADR antes de cambiar de SVG a Canvas):

1. Durante el gesto, aplicar una transformación CSS al `<svg>` completo (compuesta en GPU, sin repintar) y redibujar a la escala final al terminar.
2. Ocultar las formas de contexto fuera de la vista durante el gesto.
3. Canvas 2D (decisión de arquitectura: ADR).

## Comprobación tras S3 (2026-11-01)

Mismo método, una ejecución por pantalla. Sin regresión: explorador 59,9–60 fps (descartados 0 %, hilo principal p95 ≤ 9,7 ms con CPU ×4); durante una partida de Localizar países 59,9–60 fps (descartados ≤ 0,3 %, p95 ≤ 9,8 ms). `node scripts/browser/perf.mjs <url> locate` mide la partida.
