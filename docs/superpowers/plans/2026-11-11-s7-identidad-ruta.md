# S7 Identidad · Corte 1: Ruta de Europa

**Rama:** `feat/s7-identidad` (desde `feat/s6-rutas`, `a9feab7`). Sin push, merge ni despliegue.
**Diseño:** `docs/superpowers/specs/2026-11-11-s6-identidad-propuesta.md` y el lienzo «Expedición · pantallas» (segunda iteración, aprobada con ajustes).

## Alcance

Solo la capa visual de la Ruta y la navegación. No cambia el motor de juego, el registro, el dominio, las lecciones, las prácticas, Arcade ni los enlaces compartidos. Fuera de este corte: la pantalla de lección, las celebraciones, los sonidos nuevos y el fin de unidad.

## Tareas

1. **Tokens y tipografía.** Tokens de Expedición en `src/ui/global.css` (claro y oscuro), con nombres nuevos (`--exp-*`, `--font-display`, `--font-text`, `--font-mono`) para que las pantallas que no se rediseñan no cambien. Fuentes autoalojadas en `public/fonts/` (woff2, subconjunto latino, licencia OFL incluida): Bricolage Grotesque, Figtree y DM Mono. `font-display: swap`. No es una dependencia npm.
2. **Iconos.** `src/ui/Icon.tsx`: un conjunto cerrado de iconos SVG de trazo (brújula, ubicación, forma, bandera, capital, hecho, candado, estrella, repaso, Arcade, pasaporte). Lo usan la Ruta y la barra de pestañas, en sustitución de los caracteres Unicode.
3. **Emblemas regionales.** `src/features/path/Emblem.tsx`: Anclas, Atlántico y Centro, más un emblema genérico para el examen y las unidades sin emblema. Estados: normal, bloqueado, sellado y dorado. SVG estático, sin animación.
4. **Geometría del sendero.** Función pura en `pathView.ts`: la posición de cada nodo en el zigzag y la parte recorrida. Con tests.
5. **Ruta rediseñada** (`PathScreen.tsx`, `Path.css`):
   - Cabecera compacta: continentes («Próximamente» incluido), sección con el viaje de etapas (emblema y barra por unidad) y las cuatro fichas de práctica en una fila.
   - Cada unidad es una etapa con su emblema, el número de países, el progreso y «Ya me lo sé». Las etapas completadas llevan un sello y las doradas, el suyo.
   - Sendero continuo (recorrido en verde, por delante punteado) y cuatro estados de nodo distintos en forma: completado, actual, disponible y bloqueado. Los nombres de los nodos siguen visibles.
   - Al abrir Aprender, la vista se centra en el nodo actual, sin animación si se pide reducir el movimiento.
   - «Continuar» con relieve, fijo sobre la barra inferior.
   - Se conservan las clases y los nombres accesibles en los que se apoyan las comprobaciones de navegador.
6. **Barra de pestañas** con iconos y la pestaña activa marcada; mismo comportamiento en móvil y en escritorio.
7. **Comprobaciones:** `browser:route` nueva (visual y funcional, con capturas), el resto de la batería y `npm run check`.
8. **Revisión independiente**, y corrección de los defectos confirmados con test de regresión.

## Criterios de aceptación

- **R1.** En un iPhone pequeño (375×667) y en uno normal (390×844), al abrir Aprender el nodo actual y «Continuar» se ven sin desplazarse.
- **R2.** Los cuatro estados de nodo se distinguen por la forma o el icono, no solo por el color. Contraste de texto AA en claro y en oscuro.
- **R3.** Todos los accesos de la beta siguen ahí y funcionan: continentes, las cuatro prácticas, los nodos, «Ya me lo sé», el examen, «Continuar» y las pestañas.
- **R4.** Sin desbordamiento horizontal; objetivos táctiles ≥ 44 px; áreas seguras de iPhone respetadas.
- **R5.** Con «reducir movimiento» no hay animaciones (el nodo actual no flota y el centrado es instantáneo).
- **R6.** El mapa no cambia: `browser:perf` en el explorador y en la lección sin empeorar (la Ruta no dibuja el mapa).
- **R7.** `npm run check`, `npm run build` y todas las comprobaciones de navegador (las existentes, `browser:path` incluida, más `browser:route`) pasan.
- **R8.** Las fuentes añadidas suman menos de 150 KB y llevan su licencia.

## Estado (2026-11-11)

Corte ejecutado en `feat/s7-identidad`, con commits locales y sin push.

- **Pruebas:** `npm run check` pasa 1151 tests y `npm run build` es correcto. En navegador: `browser:route` 29/29 (nueva), `browser:path` 50, `browser:atlas` 32, `browser:check` 36, `browser:place` 31, `browser:choice` 99 y `browser:seams` 9. `browser:locate` dio 32/34 una vez en el caso del Vaticano (semilla `x`) y 34/34 al repetirla; no hay cambios en Locate, el juego, el mapa ni `core`, así que es un fallo de temporización de la comprobación.
- **Rendimiento del mapa (R6):** explorador y lección entre 0 y 0,3 % de fotogramas perdidos; no empeora.
- **Tamaño:** el JavaScript principal crece de 123,0 a 126,6 KB gzip. Las fuentes suman 127 KB, servidas aparte.
- **Revisión independiente:** 4 importantes, todas corregidas con su comprobación de regresión en `browser:route`, que falló antes del arreglo y pasa después:
  - la pestaña activa en oscuro (1,90 → 8,47:1);
  - la marca de «hecho» en oscuro (2,61 → 4,98:1);
  - el globo del nodo actual, que se salía a 320 px;
  - las fichas de la bienvenida, que habían cambiado de aspecto (vuelven al de S6).
- **Menores corregidos:**
  - el margen superior seguro en el desplazamiento inicial;
  - la franja de «Continuar» deja pasar los toques;
  - la vista no se desplaza si el nodo actual ya se ve;
  - el examen ya no dice «lección 1 de 1»;
  - la comprobación de fuentes, más estricta.
- **Menores pendientes:**
  - el foco de teclado puede quedar bajo las barras fijas (`scroll-padding`);
  - en móvil horizontal la barra fija ocupa mucho;
  - el emblema bloqueado de Anclas conserva su acento (latente);
  - la lógica de número de etapa y de estado del emblema sigue en el componente, sin test;
  - el contraste de algunos elementos no textuales (iconos de las fichas en oscuro 2,7:1; disco de nodo bloqueado);
  - el espaciado de los puntos del sendero en Safari (por verificar en un iPhone real).
