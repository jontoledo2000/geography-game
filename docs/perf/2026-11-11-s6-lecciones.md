# Rendimiento de las lecciones (S6 Rutas, corte 1)

- **Fecha:** 2026-11-11. Rama `feat/s6-rutas` (`7031bbe` + modo `lesson` de `perf.mjs`).
- **Script:** `node scripts/browser/perf.mjs <url> lesson` y `… explorer` como referencia en los mismos minutos, sobre `npm run build` + `npm run preview`.
- **Método:** el de S2 (`2026-10-31-s2-mapa-europa.md`). Edge headless con GPU real (AMD Radeon integrada, ANGLE/D3D11), traza de Chromium, CPU ×1 y ×4, escritorio 1280×800 y móvil emulado 390×844 @3x (no un iPhone). La máquina tenía carga (VS Code, Chrome y Teams abiertos; unos 3,6 GB libres).

## Escenario `lesson`

Perfil limpio → Bienvenida → «Empezar» (lección 1 de «Anclas») → «Siguiente» → «Siguiente» (primera pregunta: tocar en el mapa entre países resaltados). En cada paso se recogen durante 2 s las tareas largas del hilo principal (`PerformanceObserver('longtask')`, > 50 ms). Después, 5 s de rueda continua sobre el mapa de la lección (el mismo estímulo que el explorador).

## Resultados (dos ejecuciones)

| Configuración | Tarea larga al abrir | Entre ejercicios | Actualizaciones/s | Intervalo p95 / máx. | Descartados | Hilo principal p95 |
| ------------- | -------------------- | ---------------- | ----------------- | -------------------- | ----------- | ------------------ |
| Escritorio ×1 | 54 / 0 ms            | ninguna          | 59,3 / 59,6       | 19,1 / 23,7 ms       | 0,7 / 0,5 % | 3,6 / 3,5 ms       |
| Escritorio ×4 | 114 / 96 ms          | ninguna          | 59,7 / 59,7       | 20,2 / 25,4 ms       | 0,6 / 0,4 % | 12,2 / 13,4 ms     |
| Móvil ×1      | 0 / 0 ms             | ninguna          | 59,9 / 59,9       | 17,4 / 18,3 ms       | 0 / 0 %     | 2,4 / 2,4 ms       |
| Móvil ×4      | 96 / 103 ms          | ninguna          | 59,7 / 59,7       | 19,5 / 46,3 ms       | 0,4 / 0,3 % | 12,6 / 12,0 ms     |

Referencia, explorador en los mismos minutos: 59,8–59,9 actualizaciones/s, **0 % descartados** en las cuatro configuraciones, hilo principal p95 3,0 / 10,7 / 2,4 / 9,9 ms.

## Lectura

- **Cambio entre ejercicios:** ninguna tarea larga en ninguna configuración. Cumple el umbral (sin bloqueos > 100 ms).
- **Abrir la lección:** una única tarea de 96–114 ms con CPU ×4 (construcción de la lección y montaje del mapa), en el límite del umbral. Ocurre una vez, tras pulsar «Empezar» o un nodo, no durante el juego.
- **Pan/zoom dentro de la lección:** **por encima del umbral del corte 1** (≤ 0,2 % descartados): 0,3–0,7 % según configuración, frente al 0 % del explorador. La fluidez visible no cambia (≈ 60 actualizaciones/s; intervalo p95 ≤ 20 ms) y el hilo principal no es el cuello de botella (p95 de 3,5 ms con CPU ×1), así que el coste está en la composición o el pintado. Diferencias con el explorador: marcadores siempre visibles y países resaltados. **Causa sin aislar**; queda pendiente, y hay que confirmarlo en un iPhone real (lista de Safari, `docs/superpowers/specs/2026-11-11-s6-rutas-validacion.md`).

## Tamaño del build

| Chunk                   | `feat/s6-atlas` (`7118c92`) | `feat/s6-rutas` | Diferencia |
| ----------------------- | --------------------------- | --------------- | ---------- |
| JS principal (gzip)     | 111,72 KB                   | 123,00 KB       | +11,3 KB   |
| CSS (gzip)              | 3,96 KB                     | 5,65 KB         | +1,7 KB    |
| Dataset `europe` (gzip) | 516,06 KB                   | 516,06 KB       | 0          |

Muy por debajo del aviso del plan (+60 KB gzip).
