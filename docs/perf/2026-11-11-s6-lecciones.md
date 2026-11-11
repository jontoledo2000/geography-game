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

## Investigación y corrección (2026-11-11, segunda pasada)

**Reproducción en condiciones comparables.** Las medidas de referencia del explorador y de Localizar se toman tras pulsar «Acercar» (zoom ≈ 2, mapa de 960×800 en Localizar); la lección se medía con el encuadre de sus candidatos (zoom ≈ 1, Europa entera, mapa de 1280×701). Con el mismo zoom ≈ 1 (`PERF_ZOOM=0`), el explorador y Localizar también descartan 0,3–1 % y la GPU pasa ~3,1 s de cada 5 s rasterizando.

**Perfil (traza de Chromium, escritorio ×1, 5 s de rueda).** Tiempo sumado por hilo y evento (`PERF_TRACE`):

- Hilo principal (React, estado de la lección, cámara): 0,64 s en Localizar frente a 0,80 s en la lección. No es el cuello de botella: ni React ni el estado de la lección se actualizan durante el pan/zoom (la cámara se aplica de forma imperativa).
- Raster en GPU (`RendererRasterWorker`): 2,05 s en Localizar frente a 3,43 s en la lección.

**Aislamiento por capas** (`PERF_HIDE` / `PERF_CSS`, A/B intercalado, medianas de 4–5 rondas): ocultar los marcadores no cambia nada; ocultar los resaltados baja el raster a ~2,75 s. Dentro del resaltado, el coste está en el **contorno**: sin relleno no mejora; sin contorno, 3,00 s y 0,3 % de descartados (base: 3,58 s y 2,3 %). Un contorno de 1 px en lugar de 1,5 px (uniones redondeadas, `non-scaling-stroke`) da 3,07 s y 0,3 %; `bevel` a 1,5 px, 3,32 s y 0,5 %.

**Corrección aplicada:** contorno de 1 px en los resaltados de candidatos y presentaciones **solo dentro de la lección** (`.lesson__map .map__hl--selected`). El explorador, Localizar y los demás modos no cambian.

**Evidencia de la corrección:** solo el A/B intercalado de arriba (medianas, misma configuración y mismos minutos): raster 3,58 → 3,07 s y descartados 2,3 → 0,3 % en escritorio ×1.

**Ejecuciones completas tras la corrección** (dos, mismos minutos). Con el ruido de la máquina **no muestran una mejora medible de extremo a extremo** frente a las de antes: la suma de descartados es parecida (en móvil ×1 aparece un 1,7 % aislado) y la tarea larga al abrir llegó una vez a 153 ms. El explorador y Localizar de esta tabla están medidos tras «Acercar» (zoom ≈ 2); con zoom ≈ 1, como la lección, en escritorio ×1 dieron 1 / 0,9 % (explorador) y 0,3 / 0,6 % (Localizar).

| Configuración | Explorador | Localizar | Lección (antes) | Lección (después) | Tarea larga al abrir |
| ------------- | ---------- | --------- | --------------- | ----------------- | -------------------- |
| Escritorio ×1 | 0 / 0 %    | 0 / 0 %   | 0,7 / 0,5 %     | 0,5 / 0 %         | 0 / 0 ms             |
| Escritorio ×4 | 0,3 / 0 %  | 0 / 0 %   | 0,6 / 0,4 %     | 0,2 / 0,3 %       | 83 / 82 ms           |
| Móvil ×1      | 0 / 0 %    | 0 / 0 %   | 0 / 0 %         | 0 / 1,7 %         | 0 / 0 ms             |
| Móvil ×4      | 0 / 0 %    | 0 / 0 %   | 0,4 / 0,3 %     | 0,2 / 0,4 %       | 99 / 153 ms          |

Entre ejercicios, ninguna tarea larga en ninguna configuración.

**Conclusión: el umbral (≤ 0,2 %) sigue sin cumplirse en la lección.** La corrección reduce el raster de los resaltados (A/B), pero no se ve de extremo a extremo con este ruido. Causa probable de lo que queda: la lección encuadra candidatos repartidos por el continente, con Europa entera en pantalla; a ese zoom todos los modos rasterizan toda la geometría en cada fotograma (el explorador y Localizar también descartan 0,3–1 % con zoom ≈ 1). Reducirlo más exigiría cambios en el motor del mapa (p. ej. geometría simplificada a poco zoom), fuera de una corrección acotada. Además, abrir una lección produce una tarea de 82–153 ms con CPU ×4 (una sola vez, al entrar). La máquina tuvo ruido alto y variable durante las medidas (una misma variante dio 0,3 % y 7 %), por eso se usan medianas. **Queda pendiente la validación en un iPhone real.**

## Tamaño del build

| Chunk                   | `feat/s6-atlas` (`7118c92`) | `feat/s6-rutas` | Diferencia |
| ----------------------- | --------------------------- | --------------- | ---------- |
| JS principal (gzip)     | 111,72 KB                   | 123,00 KB       | +11,3 KB   |
| CSS (gzip)              | 3,96 KB                     | 5,65 KB         | +1,7 KB    |
| Dataset `europe` (gzip) | 516,06 KB                   | 516,06 KB       | 0          |

Muy por debajo del aviso del plan (+60 KB gzip).
