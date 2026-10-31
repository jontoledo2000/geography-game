# Comprobaciones en navegador

Scripts de Node sin dependencias que controlan un Chromium headless por el protocolo DevTools (`cdp.mjs`). Navegador: `$BROWSER_PATH`, o Edge / Chrome en sus rutas por defecto de Windows. No forman parte de `npm run check`: necesitan el build servido.

```sh
npm run build
npm run preview          # en otra terminal (http://localhost:4173/)
npm run browser:check    # interacciones: PASS/FAIL por comprobación; capturas en scripts/browser/out/
npm run browser:perf     # fps durante 5 s de pan/zoom continuo (escritorio y móvil emulado, CPU ×1 y ×4)
```

- `interact.mjs`: clics en países, mar, rueda y pinch de trackpad (ancla fija), arrastre, rueda durante un arrastre (re-anclaje), toque fuera de la cobertura, botones +/−/encuadrar, teclado, zoom contextual junto al Vaticano, taps en los 6 microestados en móvil, pinch con dos dedos, levantar un dedo sin salto, `touchcancel`, scroll de página, rotación, panel del explorador (territorio y reconocimiento limitado) y errores de consola. Sale con código 1 si algo falla.
- `perf.mjs`: método y resultados en `docs/perf/`.

Nota sobre CDP: en `Input.dispatchTouchEvent` de tipo `touchEnd`, los puntos listados son los que **se levantan**.

No sustituyen la verificación manual en dispositivos reales (Safari iOS en particular).
