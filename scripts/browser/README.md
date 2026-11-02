# Comprobaciones en navegador

Scripts de Node sin dependencias que controlan un Chromium headless por el protocolo DevTools (`cdp.mjs`). Navegador: `$BROWSER_PATH`, o Edge / Chrome en sus rutas por defecto de Windows. No forman parte de `npm run check`: necesitan el build servido.

```sh
npm run build
npm run preview          # en otra terminal (http://localhost:4173/)
npm run browser:check    # interacciones: PASS/FAIL por comprobación; capturas en scripts/browser/out/
npm run browser:locate   # flujo de Localizar países: puntuación, descartados, territorios, revelado, avance, reinicio, abandono, resultados
npm run browser:place    # flujo de Colocar países: arrastre con ratón y táctil, comprobar, pinch con la pieza agarrada, auto-pan, resultados
npm run browser:choice   # Banderas y Capitales: direcciones, opciones, proporción y carga de banderas, teclas, diálogo, resultados y enlace
npm run browser:seams    # mapa solo con costas (Place): ninguna costura entre países a 3 zooms, DPR 1/2/3, claro y oscuro
npm run browser:perf     # fps durante 5 s de pan/zoom continuo en el explorador (node scripts/browser/perf.mjs <url> locate|place: durante una partida; place mide arrastre de la pieza y auto-pan)
```

- `interact.mjs`: clics en países, mar, rueda y pinch de trackpad (ancla fija), arrastre, rueda durante un arrastre (re-anclaje), toque fuera de la cobertura, botones +/−/encuadrar, teclado, zoom contextual junto al Vaticano, taps en los 6 microestados en móvil, pinch con dos dedos, levantar un dedo sin salto, `touchcancel`, scroll de página, rotación, panel del explorador (territorio y reconocimiento limitado) y errores de consola. Sale con código 1 si algo falla.
- `locate.mjs`: partida con semilla fija (`1x9k2q`): sin marcadores en la vista general, +100 y un único avance automático, fallo y descartado sin coste, territorio sin coste, revelado que espera a Continuar, Continuar + Enter avanzan una sola vez, reiniciar cancela el avance pendiente, abandonar con confirmación (con progreso, tras encuadrar Europa para que el clic cuente como intento) y sin ella (sin progreso), también con semillas fijas cuya primera pregunta es San Marino o el Vaticano, resultados 900/1000 con revisión de fallos, enlace sin respuestas, semilla no válida, franja de feedback que deja pasar toques en móvil y barra superior compacta.
- `place.mjs`: partida con semilla fija (`1x9k2q`): mapa solo con costas sin marcadores, toque junto a San Marino sin zoom contextual ni candidatos, rueda durante un arrastre (la pieza sigue bajo el cursor), acierto a 0,9 × tolerancia con un único avance, soltar sin coste, «Comprobar» deshabilitado tras un fallo, feedback sin países ni distancias, auto-pan junto al borde (y sin auto-pan al agarrar junto al borde), «traer la pieza», revelado con «Continuar», redimensionado durante un arrastre, resultados con km y enlace; en móvil, elevación de 48 px de una pieza pequeña (y «Comprobar» evalúa la posición dibujada), segundo dedo con la pieza agarrada (antes y después del umbral), arrastre terminado antes de su primer frame, abandonar en mitad de un arrastre sin dejar bucles de animación y barra superior compacta.
- `choice.mjs`: con las partidas de referencia fijadas en los tests de `core` (semilla `1x9k2q`), en escritorio y móvil: botones en el inicio, dirección desde el enlace, las cuatro direcciones con 4 opciones distintas del tipo correcto, banderas cargadas con su proporción oficial (±2 %) y solo las de la pregunta actual y la siguiente descargadas, nombres accesibles sin países, fallo con opción descartada y repetición gratis, teclas 1–4, diálogo con prioridad (teclas sin efecto, Enter = «No»), revelado con «Continuar», nota del Vaticano solo tras responder, resultados 840/1000 con el mapa y enlace que reproduce la misma partida.
- `seams.mjs`: muestrea los puntos medios de ~1 300 segmentos de frontera compartidos (vértices idénticos en ambos países; FRA–DEU, POL–DEU, ESP–PRT, AUT–CHE, BEL–NLD, HUN–ROU, FIN–SWE, ITA–CHE, CZE–SVK, LTU–LVA, FRA–ESP, UKR–POL) rodeados de tierra a 3 px, y compara cada píxel (3×3) con el color de tierra (diferencia ≤ 6 por canal). Control: con el estilo normal debe detectar las fronteras. Limitación: no cubre fronteras sin vértices compartidos; se complementa con capturas revisadas a mano y con Safari en iPhone.
- `perf.mjs`: método y resultados en `docs/perf/`.

Nota sobre CDP: en `Input.dispatchTouchEvent` de tipo `touchEnd`, los puntos listados son los que **se levantan**.

No sustituyen la verificación manual en dispositivos reales (Safari iOS en particular).
