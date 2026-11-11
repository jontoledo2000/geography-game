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
