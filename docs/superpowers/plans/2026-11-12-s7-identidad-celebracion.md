# S7 Identidad · Corte 3: fin de unidad, sellos y pasaporte

**Rama:** `feat/s7-identidad`. Commits locales, sin push, merge ni despliegue.

## Alcance

La pantalla de fin de unidad (desafío superado), de fin de sección (examen superado) y de unidad dorada; el sello de tampón compartido con el pasaporte de Perfil; el sonido Rumbo de nivel 4. No cambian las reglas de concesión de sellos (`pathProgress`, `stamps`), el dominio, el registro, las semillas, Arcade ni los enlaces compartidos. El resto de Perfil (lentes, mapa, sonido, datos) no se toca.

Fuente: prototipo aprobado `Fin` (Expedición) y la propuesta de identidad (`docs/superpowers/specs/2026-11-11-s6-identidad-propuesta.md`, §6–§8).

## Decisiones

- **Cuándo se celebra** (función pura `celebrationOf`):
  - desafío de unidad superado: la unidad, completada o, si ya lo está todo dominado, dorada;
  - examen de sección superado: la sección (rosa de los vientos), completada o dorada;
  - cualquier otra sesión de la ruta tras la que una unidad completada pasa a dorada: esa unidad, dorada. El dorado se reconoce cuando se alcanza de verdad, no solo al superar el desafío.
  - Sin celebración: lecciones normales, prácticas que no doran nada y desafíos fallidos (mantienen su pantalla actual).
- **Pantalla:** fondo océano; arriba «Sección 1 · Etapa N» y «Repetir sello»; la página del pasaporte (papel, girada) con el sello grande y los huecos de las otras etapas de la sección; título («¡Anclas sellada!» / «¡Anclas dominada!»), tres cifras (países, a la primera, días) y una tarjeta «Completada» o «Dominada»; botón principal «Siguiente etapa · Atlántico» y, debajo, «Volver a la ruta» y «Ver pasaporte».
- **Completar frente a dominar:** completar es el logro de la pantalla (sello verde «COMPLETADA», título «sellada»). El dominio aparece como la meta siguiente («Se vuelve dorada cuando aciertes cada país sin ayuda en días distintos»), sin contador cuando aún no hay nada dominado; si hay algo, una línea secundaria («3 de 20 ya dominados»), nunca una barra protagonista. El dorado cambia la tinta del sello a oro, añade «DOMINADA», un brillo breve y la octava del motivo.
- **Sello:** tampón circular SVG con anillo de texto (sección · unidad · coordenadas), el motivo regional de `Emblem` en tinta y una banda con el estado. Coordenadas: la media de las capitales del grupo (datos fijos y documentados; la app no tiene latitudes en tiempo de ejecución).
- **Animación:** el sello cae, se estampa con rebote (620 ms) y deja una salpicadura de tinta; el texto sube después. Dorado: brillo ≤ 1,2 s. Solo `transform`/`opacity`, sin mapa en esta pantalla. Con «reducir movimiento», el sello aparece ya estampado. Nada bloquea los botones.
- **Rumbo nivel 4:** golpe de tampón (seno grave con caída de tono, sin archivos) sincronizado con el impacto, y el motivo sol–re–sol completo en triángulo; el dorado añade la octava. Exclusivo: corta lo que sonara. Lo dispara la propia pantalla al montarse (y «Repetir sello»), respetando el silencio.
- **Pasaporte en Perfil:** una página de papel por sección con los mismos sellos en pequeño (conseguido, dorado) y huecos punteados con el motivo tenue (pendiente), con el nombre y el estado en texto debajo.

## Criterios de aceptación

- **C1.** Superar el desafío de Anclas muestra la celebración: sello de Anclas «COMPLETADA», «¡Anclas sellada!», 5 países, aciertos a la primera del desafío y días jugados; sin «0/…» de dominio.
- **C2.** «Siguiente etapa · Atlántico» abre la primera lección de Atlántico; «Ver pasaporte» abre Perfil con Anclas conseguido; «Volver a la ruta» vuelve a la ruta.
- **C3.** Con Anclas ya dominada en días distintos, superar el desafío muestra «¡Anclas dominada!» con el sello dorado y el sonido con octava.
- **C4.** El examen de sección muestra el sello de la sección.
- **C5.** Contraste AA del texto en claro y en oscuro; objetivos ≥ 44 px; sin desbordamiento horizontal en 320 px; con «reducir movimiento», sin animaciones; con silencio, sin sonido.
- **C6.** El pasaporte de Perfil muestra los sellos con la misma identidad y su estado en texto accesible.
- **C7.** `npm run check`, `npm run build` y todas las comprobaciones de navegador pasan (incluidas `route`, `lesson`, `path` y la nueva `celebration`).

## Pendientes de la fase anterior que entran

- Comprobar que la respuesta revelada en el mapa no queda bajo la hoja en pantallas pequeñas (nueva comprobación en `browser:lesson`).
- Recomendación sobre el avance automático de 900 ms (abajo), sin cambiar la mecánica.

## Avance automático de 900 ms: recomendación (sin cambiar la mecánica)

Hoy un acierto avanza solo a los 900 ms y «Continuar» lo adelanta; un error espera siempre a «Continuar». Propuesta por tipo de respuesta:

| Caso                                                           | Recomendación                                                                                                                                                                       | Por qué                                                                                                                                                   |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Acierto sencillo                                               | Mantener el avance automático (900 ms) y «Continuar» para adelantarlo. Añadir una línea de progreso fina en la hoja que se vacía en esos 900 ms, para que el avance sea previsible. | El ritmo es parte de la diversión y el mapa ya muestra el acierto; un toque obligatorio por acierto alarga la lección un 15–20 % sin aportar información. |
| Error                                                          | Sin cambios: nunca avanza solo.                                                                                                                                                     | Hay que ver la respuesta revelada y lo que se tocó; el tiempo de lectura es de cada persona.                                                              |
| Respuesta con explicación o dato adicional (la ranura `extra`) | Sin avance automático: espera a «Continuar», también si fue un acierto.                                                                                                             | El tiempo de lectura de un texto no se puede predecir; un avance que corta la lectura incumple WCAG 2.2.1 (tiempo ajustable).                             |

Decisiones de producto que quedan abiertas, y por eso no se implementan en este corte:

- **Preferencia «Avanzar solo tras acertar»** (activada por defecto) en Perfil, para quien usa lector de pantalla o necesita más tiempo. Con VoiceOver, 900 ms puede cortar el anuncio de la hoja.
- **Duración:** si se añade la línea de progreso, medir con usuarios si 900 ms se percibe como prisa. Una alternativa es 1 100 ms con la línea visible.

Implementación cuando se decida: `feedbackDelay(exercise, right)` (puro, en `lessonView.ts`) recibe si la hoja lleva `extra` y devuelve `null` en ese caso. La línea de progreso es una transición CSS de `transform` dentro de la hoja, sin tocar el mapa.

## Respuestas reveladas y hoja inferior (pendiente del corte 2)

**Comprobación: no se cumplía.** La nueva prueba de `browser:lesson` falla a propósito cada toque de la lección 1. Antes del arreglo, en 320×568 y 375×667, España (con Canarias) quedaba entera bajo la hoja e Italia al 18–48 %. El mapa centraba el país en toda su altura, sin contar la hoja, y no reencuadraba si el país ya estaba «a la vista» aunque fuera debajo de ella.

**Arreglo:**

- `frameBounds` (puro, `core/camera`) acepta márgenes de lo que tapa el mapa.
  - Si al centrarlo el límite del mapa deja el país bajo la hoja, acerca la cámara paso a paso hasta que quepa.
  - Si no cabe nunca, se queda con el zoom que más muestra.
- `MapView` recibe `frameInsets`, que se lee al encuadrar: la hoja aparece en el mismo render que la petición.
  - El pan y el zoom no cambian.
  - Arcade no lo usa.
- La lección encuadra la respuesta por su cuerpo principal, sin islas lejanas, con la misma regla que las piezas de Colocar.
- Tras un fallo con resaltados, encuadra solo la respuesta y no todos los candidatos.

**Resultado:**

- En 375×667, cada país revelado queda entero por encima de la hoja.
- En 320×568, Italia es la excepción. Está en el borde sur del mapa (Sicilia) y no puede subir entera sin que el mapa se salga de la pantalla. Se ve ≥ 80 %, con su punto de etiqueta (en tierra firme) por encima de la hoja.
- Medido tras el arreglo: en 320×568, Italia 85 %, España 99 % y el resto 100 %; en 375×667, Italia 98 % y el resto 100 %.
- Las banderas reveladas ya quedaban por encima de la hoja (comprobación del corte 2).

## Diferencias respecto al prototipo `Fin`

- **Sin barra «Dominio 0/20».**
  - Completar es el logro, y el dominio aparece como «Siguiente meta: el sello dorado…».
  - Solo si ya hay algo dominado se añade «Ya tienes N de M dominados.».
- **Textos del sello.** El prototipo tenía un anillo continuo con el texto girado. Aquí el nombre va por el arco superior y las coordenadas, legibles, por el inferior, como en un tampón real.
- **Coordenadas.** Las de Anclas en el prototipo eran las de Madrid. Aquí son la media de las capitales del grupo o de la sección.
- **Variantes nuevas** que el prototipo no tenía:
  - el sello dorado: tinta de oro, «DOMINADA», brillo y octava;
  - la sección: rosa de los vientos y «Sección 1 · Examen».
- **Golpe de tampón.** Es un seno grave con caída de tono en lugar de ruido filtrado: sin búferes de audio y con el mismo `AudioContext`.
- **Pantallas estrechas o bajas.** En ≤ 360 px, «Repetir sello» se queda en icono, con su nombre accesible. En ≤ 620 px de alto, la página y el sello encogen para que «Siguiente etapa» quede a la vista sin desplazar.

## Problemas pendientes

- **Dorado fuera de una sesión de la ruta.** Si se alcanza en Arcade o en una práctica de Formas, se ve en la ruta y en el pasaporte, pero sin celebración. Celebrarlo exige decidir dónde: por ejemplo, al volver a la ruta.
- **Cifra «días».** Cuenta los días con sesiones de los nodos de la etapa, no los de prácticas o Arcade.
- **Accesibilidad.** La pantalla lleva el foco al título al abrirse. Falta verificarla con VoiceOver en el iPhone, junto con el sonido de nivel 4 en Safari.
- **Sello pequeño del pasaporte.** A 72 px, los textos del sello son textura, no se leen. El nombre y el estado van en texto debajo.

## Estado (2026-11-12)

Corte ejecutado en `feat/s7-identidad`, con commits locales y sin push.

- **Pruebas:**
  - `npm run check` pasa 1181 tests y `npm run build` es correcto.
  - En navegador: `browser:celebration` 44/44 (nueva), `lesson` 45/45, `path` 50, `route` 29, `check` 36, `atlas` 32, `locate` 34, `place` 31, `choice` 99 y `seams` 9.
- **`browser:locate`:** sin las aserciones intermitentes (34/34).
- **Revisión independiente:** ningún crítico y dos importantes, corregidos con un test que falló antes del arreglo:
  - un desafío o examen fallido que de paso doraba una unidad perdía su pantalla de fallo; ahora un fallo nunca celebra (`celebration.test.ts`);
  - en las preguntas de opción múltiple sobre el mapa, el margen de la hoja contaba también la parte que cubre las opciones, no el mapa; ahora es solo la parte sobre el mapa (`sheetInset`, `lessonView.test.ts`).
- **Menores corregidos:**
  - Arcade vuelve al encuadre de siempre (sin márgenes);
  - concordancia de género: «¡Etapa Atlántico sellada!», «Sello de Centro: conseguido»;
  - el botón principal dice explícitamente si vuelve a la ruta;
  - el «antes» de la sesión se calcula una sola vez.
- **Menores pendientes:**
  - un examen que dora una unidad sin dorar la sección solo anuncia la sección;
  - si la pantalla queda abierta al cambiar de día, la celebración puede recalcularse;
  - con «reducir movimiento» y sonido activado, el golpe sigue esperando 0,5 s aunque el sello ya esté puesto;
  - falta comprobar en el navegador un dorado alcanzado en una lección normal;
  - el encuadre no se recalcula si la hoja cambia de alto después.

## Pendientes resueltos antes de la beta (2026-11-12)

Regla: un logro se reconoce dondequiera que se consiga, una sola vez.

- **Fuente de verdad única.** Los sellos y el dorado se siguen derivando del registro con las reglas de la ruta (`pathProgress`, `stamps`). Lo único nuevo es `geo-app:passport-seen`, que guarda lo ya celebrado en este navegador: el nivel más alto mostrado por sello, que nunca baja (`platform/passportSeen.ts`, `features/path/achievements.ts`). No es progreso: no se exporta ni se fusiona. Si se pierde, en el peor caso no se celebra lo que ya estaba al empezar el registro.
  - Un navegador sin registro parte de lo que su pasaporte muestra ya, para no celebrar tarde lo de la beta.
  - Un dorado perdido por un fallo y recuperado no se celebra de nuevo.
- **Cuándo se calcula.** Al terminar la sesión, sobre el documento ya con sus respuestas (`recordAnswers`). La pantalla final lo guarda y se marca como reconocido en ese momento, así que un cambio de día local no recalcula nada.
- **Dónde se muestra:**
  - **Sesión de la ruta** (lección, desafío, examen, repaso de fallos): la celebración completa. Los demás dorados de la misma sesión van al lado («También en esta sesión»).
  - **Examen:** sella la sección, dorada si toda ella lo está. Las unidades que dore van al lado aunque la sección no esté dorada.
  - **Arcade, prácticas y desafíos fallidos:** un aviso breve sobre la pantalla final, con el emblema y el nombre, «Ver pasaporte» y «Cerrar». Agrupa varios logros en una sola tarjeta. Nunca aparece durante las preguntas.
  - **Cierre antes de verlo** (o partida abandonada): el mismo aviso aparece en la ruta al volver, hasta que se cierra o se abre el pasaporte.
- **Reducir movimiento.** El sello aparece ya puesto y su golpe suena al instante (`play(kind, { immediate })`), con el silencio respetado. El aviso breve nunca espera a una animación.
- **Pruebas:**
  - `achievements.test.ts`, `passportSeen.test.ts`, `celebration.test.ts` (examen que dora una unidad, examen que dora la sección, varios dorados) y `sound.test.ts` (inmediato);
  - en navegador, `browser:achievements` (21 comprobaciones).

### Revisión independiente de los logros

Ningún problema crítico. Tres importantes, corregidos; las comprobaciones de navegador nuevas fallaron en el build anterior y el último build está pendiente de comprobar:

- **Aviso de la ruta:** se reconoce en cuanto se muestra y conserva su contenido hasta cerrarlo (`PendingAchievements`). Si se ignora, no vuelve a salir ni a sonar.
- **Varias pestañas:** el registro de lo celebrado se fusiona con lo guardado al escribir (el nivel más alto gana) y se relee cuando otra pestaña lo cambia (`passportSeen.test.ts`).
- **Importar una copia:** lo que trae se da por reconocido. Tras importar se toma un nuevo punto de partida, sin perder lo que el registro ya tenía.

Menores corregidos:

- un sello conseguido de la misma sesión aparece al lado aunque no sea dorado;
- el aviso tiene altura máxima y deja sitio para desplazar lo que hay detrás;
- el aviso lleva el foco a su título y se cierra con Escape.

Menor aceptado: un logro antiguo aún no mostrado se suma al de la siguiente sesión, para no perderlo nunca.

## Validación final (2026-11-12)

Sobre el build final (`index-yG_9UuPI.js`, servido por el preview local). Cada suite se ejecutó de una en una y su navegador se cerró antes de la siguiente.

| Comprobación           | Resultado  |
| ---------------------- | ---------- |
| `npm run check`        | 1196 tests |
| `npm run build`        | correcto   |
| `browser:lesson`       | 45/45      |
| `browser:celebration`  | 44/44      |
| `browser:achievements` | 24/24      |
| `browser:check`        | pasa       |
| `browser:atlas`        | pasa       |
| `browser:path`         | 50/50      |
| `browser:route`        | 29/29      |

`locate`, `place`, `choice` y `seams` pasaron sobre el build de esta fase anterior a los logros, que no toca sus pantallas.

Decisiones de producto aprobadas:

- el registro local de lo ya celebrado;
- no volver a celebrar logros recuperados;
- agrupar los logros simultáneos;
- congelar la celebración al terminar la sesión;
- dar por vistos los logros importados.

Los logros pendientes de sesiones anteriores se agrupan en un solo aviso o en «También en esta sesión».

Pendiente en un iPhone real: VoiceOver, el sonido Rumbo en Safari y el arrastre de Colocar dentro de la lección.
