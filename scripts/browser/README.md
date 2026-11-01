# Comprobaciones en navegador

Scripts de Node sin dependencias que controlan un Chromium headless por el protocolo DevTools (`cdp.mjs`). Navegador: `$BROWSER_PATH`, o Edge / Chrome en sus rutas por defecto de Windows. No forman parte de `npm run check`: necesitan el build servido.

```sh
npm run build
npm run preview          # en otra terminal (http://localhost:4173/)
npm run browser:check    # interacciones: PASS/FAIL por comprobación; capturas en scripts/browser/out/
npm run browser:locate   # flujo de Localizar países: puntuación, descartados, territorios, revelado, avance, reinicio, abandono, resultados
npm run browser:perf     # fps durante 5 s de pan/zoom continuo en el explorador (node scripts/browser/perf.mjs <url> locate: durante una partida)
```

- `interact.mjs`: clics en países, mar, rueda y pinch de trackpad (ancla fija), arrastre, rueda durante un arrastre (re-anclaje), toque fuera de la cobertura, botones +/−/encuadrar, teclado, zoom contextual junto al Vaticano, taps en los 6 microestados en móvil, pinch con dos dedos, levantar un dedo sin salto, `touchcancel`, scroll de página, rotación, panel del explorador (territorio y reconocimiento limitado) y errores de consola. Sale con código 1 si algo falla.
- `locate.mjs`: partida con semilla fija (`1x9k2q`): sin marcadores en la vista general, +100 y un único avance automático, fallo y descartado sin coste, territorio sin coste, revelado que espera a Continuar, Continuar + Enter avanzan una sola vez, reiniciar cancela el avance pendiente, abandonar con confirmación, resultados 900/1000 con revisión de fallos, enlace sin respuestas, semilla no válida, franja de feedback que deja pasar toques en móvil y barra superior compacta.
- `perf.mjs`: método y resultados en `docs/perf/`.

Nota sobre CDP: en `Input.dispatchTouchEvent` de tipo `touchEnd`, los puntos listados son los que **se levantan**.

No sustituyen la verificación manual en dispositivos reales (Safari iOS en particular).
