# S7 Identidad · Corte 2: lecciones (visual y sonido)

**Rama:** `feat/s7-identidad`. Commits locales, sin push, merge ni despliegue.

## Alcance

La capa visual y sonora del reproductor de lecciones (`LessonPlayer`, `MatchBoard`, el bloque de Colocar dentro de la lección) y los sonidos Rumbo de respuesta y fin de lección. No cambian las reglas, el orden de los ejercicios, la repetición al final, el registro, el dominio ni las semillas. Arcade y Perfil no se rediseñan: los componentes compartidos con Arcade (`ChoiceQuestionView`, `PlaceGame`) solo se restilan dentro de `.lesson`. No entran el sonido ni la celebración del sello.

## Decisiones

- **Mapa protagonista:** el mapa ocupa toda la pantalla de la lección. La barra superior y la pregunta flotan sobre él con fondo sólido, sin desenfoque ni sombras animadas, para no encarecer el pan/zoom.
- **Hoja de feedback**, con tres usos:
  - acierto: confirmación breve y «Continuar». El avance automático de la beta (900 ms) se mantiene, y «Continuar» permite adelantarlo;
  - error: «Era X», «Elegiste Y» cuando aplica, «Volverá al final» cuando el ejercicio vuelve, y «Continuar»;
  - una ranura opcional (`extra`) para futuras ayudas y datos, que hoy no se rellena.
- **Transiciones:** la pregunta entra en 180 ms y la hoja sube en 220 ms. Con «reducir movimiento», ninguna animación.
- **Rumbo:**
  - acierto: las dos primeras notas del motivo sol–re–sol;
  - error: dos notas graves y suaves;
  - fin de lección: el motivo completo.

  Todos con el mismo timbre (triángulo), volumen moderado y sin solapes: un sonido nuevo apaga el anterior. Sin nivel de interfaz, porque un clic en cada botón no aporta al ritmo. Se conservan el silencio persistente y el silencio por defecto con «reducir movimiento».

## Criterios de aceptación

- **L1.** En 375×667 y en 390×844 el mapa ocupa al menos el 70 % de la altura en las preguntas de mapa, y la pregunta y la barra no tapan el país preguntado al empezar.
- **L2.** Acierto, error (con «Elegiste» y «Volverá al final») y repetición («Otra vez») se ven y se leen en claro y en oscuro (contraste AA).
- **L3.** Los formatos funcionan como antes: localizar con y sin resaltados, opción múltiple de bandera y capital, bandera o capital → mapa, emparejar y Colocar; abandono con confirmación.
- **L4.** Sonidos: acierto, error y fin suenan con el mismo timbre; un sonido corta el anterior; silencio persistente.
- **L5.** `browser:perf` en el modo lección no empeora respecto a la medida anterior de la rama.
- **L6.** `npm run check`, `npm run build`, `browser:lesson` (nueva) y todas las comprobaciones existentes pasan.

## Estado (2026-11-12)

Corte ejecutado en `feat/s7-identidad`, con commits locales y sin push.

- **Pruebas:** `npm run check` pasa 1158 tests y `npm run build` es correcto. En navegador: `browser:lesson` 43/43 (nueva), `route` 29, `path` 50, `atlas` 32, `check` 36, `locate` 34, `place` 31, `choice` 99 y `seams` 9.
- **`browser:locate`:** las dos aserciones intermitentes del Vaticano no se han repetido en ninguna de las ejecuciones de esta fase (34/34 en todas). Siguen vigiladas.
- **Rendimiento en lecciones (L5):** antes del cambio, 0–0,2 % de fotogramas perdidos; después, 0–0,2 % en la primera medida. Las medidas finales dieron 1–3 % en escritorio, pero un A/B alternando los dos builds en los mismos minutos dio rangos solapados (antes 1,4 / 0,9 %; después 2,7 / 0,9 %): es carga de la máquina, no un efecto de los cambios, que no tocan el mapa. El umbral de ≤ 0,2 % del corte 1 sigue sin cumplirse en escritorio con carga (ver `docs/perf/2026-11-11-s6-lecciones.md`).
- **Tamaño:** JavaScript principal de 127,5 KB gzip (+0,9 KB).
- **Revisión independiente:** 1 crítico y 4 importantes, todos corregidos:
  - emparejar con errores dejaba la lección sin «Continuar»: regresión en `browser:lesson`, que falló antes del arreglo y pasa después;
  - un toque al avanzar podía contestar el ejercicio siguiente (ahora hay 300 ms de protección): ídem;
  - la bandera revelada podía quedar bajo la hoja: hay comprobación, pero ya pasaba antes del arreglo (el caso concreto no se reprodujo);
  - el lector de pantalla no anunciaba las preguntas ni la hoja: sin prueba automática, solo revisión del código; hay que verificarlo con VoiceOver en el iPhone;
  - la comprobación de «sin solapes» de sonido no demostraba nada: ahora cuenta solo los niveles maestros.

  Menores corregidos: la opción equivocada atenuada por debajo de AA, y el aviso de resaltados que se cortaba y robaba toques.

- **Menores pendientes:**
  - los círculos de icono de la hoja por debajo de 3:1 contra su fondo (decorativos: el título lleva el sentido);
  - `.feedback` y `.match` son nombres de clase globales;
  - las copias de ayudas sin uso en `path.mjs`;
  - la hoja en móvil horizontal;
  - en `mn` la hoja tapa las opciones tras responder (el mapa y el título muestran la respuesta).
