# S6 — «Rutas»: propuesta funcional y estratégica

> Estado: **v2, borrador para discutir** (2026-11-10). Incorpora las decisiones de la revisión del 2026-11-10 (§0.1) y la investigación técnica pedida (§8 y §11). No es un plan de implementación.
> Sustituye la dirección de producto de `2026-11-06-s6-atlas-diseno-funcional.md` (concepto «Atlas»); no sustituye su parte técnica (dominio, persistencia), que se reutiliza.
> Rama analizada: `feat/s6-atlas` (corte 1 implementado, sin integrar). Sin cambios de código.

Marcas: **[V]** verificado en fuentes o en el código · **[I]** inferencia razonada · **[H]** hipótesis por validar.

## 0. Resumen

1. **Aprender tiene dos accesos y un solo progreso:** la ruta regional (principal) y las **Prácticas** por habilidad de cada continente. Ambas escriben y leen el mismo registro por (país, habilidad).
2. **Las Prácticas no son una segunda ruta.** No tienen nodos ni desbloqueos: son sesiones generadas por el registro sobre una sola habilidad, con los mismos datos y, en el primer corte, con los modos que ya existen.
3. **No recomiendo «la mejor evidencia del día».** La simulación muestra que permite llegar a Dominado repitiendo hasta acertar sin saberlo nunca a la primera (§8.3). Retiro esa propuesta de la v1. La regla actual casi basta; propongo un único ajuste pequeño.
4. **Las lecciones mixtas son viables sin refactorizar los modos actuales.** Recomiendo una vertical nueva de lecciones junto a ellos, con tres cambios acotados en código existente (§11.7).
5. **El registro pasa a esquema 2 de forma aditiva:** todo documento actual sigue siendo válido tal cual; la migración es cambiar el número de versión.
6. **Primer corte: Sección 1 de Europa** (3 unidades, 16 países), para probar la experiencia antes de construir el resto.

### 0.1 Decisiones tomadas (2026-11-10)

| #   | Decisión                                                                                                                                                       |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | Ruta principal por continente, por regiones, con ubicación, banderas y capitales combinadas en cada unidad (opción C). Provisional.                            |
| R2  | La ruta no es la única forma de aprender: cada continente ofrece prácticas por habilidad, sin segunda ruta de lecciones en el MVP.                             |
| R3  | Tres niveles de progreso: lección completada, unidad completada, conocimiento dominado tras varios días.                                                       |
| R4  | Unidades doradas al dominar todo su contenido; sellos de pasaporte.                                                                                            |
| R5  | La ruta puede tener desbloqueos; el usuario avanzado salta mediante pruebas. Arcade y Prácticas, siempre accesibles.                                           |
| R6  | Sin monedas, gemas, energía ni vidas por ahora. XP, niveles de usuario y recompensas inmediatas quedan **en estudio** como capa separada del dominio.          |
| R7  | Amigos, desafíos, clasificaciones y feed siguen en la visión. La pestaña Social puede no estar en el primer MVP; los desafíos compartibles empiezan en Arcade. |
| R8  | El sistema registra los errores y distingue repetición asistida de recuerdo independiente.                                                                     |
| R9  | Primer corte: solo la Sección 1 de Europa. Se prueba antes de seguir.                                                                                          |

---

## 1. Qué cambia respecto a «Atlas»

| Principio del 2026-11-06                                   | Estado                                                                                                      |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| P1 Tres entradas: Hoy, Atlas, Jugar                        | **Cambia.** Aprender (ruta + prácticas), Arcade, Perfil; Social más adelante. Hoy desaparece como pantalla. |
| P2 Onboarding para el principiante, salida para el experto | Se mantiene.                                                                                                |
| P3 Registro unificado por entidad y habilidad              | **Se mantiene y es la clave** de «dos accesos, un progreso».                                                |
| P4 Sin perfiles públicos, amigos ni XP                     | **Cambia por fases** (R6, R7).                                                                              |
| P5 Sin monedas, cofres, energía ni rachas punitivas        | Se mantiene.                                                                                                |
| P6 Europa en el MVP, ampliable                             | Se mantiene.                                                                                                |
| P7 No fiarse de `localStorage`                             | Se mantiene.                                                                                                |

Las objeciones que la investigación anterior puso a una ruta siguen siendo ciertas; la respuesta es: Arcade y Prácticas abiertos, pruebas para saltar, lecciones de 2–3 minutos sobre el mapa y unidades generadas a partir de datos.

---

## 2. Investigación: qué funciona para geografía

### 2.1 Productos

| Producto                          | Qué tomar                                                                                                                                                                                       | Qué no                                                                                                            |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| **Duolingo**                      | Ruta única y visible; lección de formatos mezclados; los fallos vuelven al final; segundo nivel opcional sobre lo completado («legendario» ≈ nuestro «dominado»); saltar con prueba [V parcial] | Energía y vidas (el cambio de corazones a energía en 2025 generó rechazo [V]); gemas y tienda; ligas con descenso |
| **Duolingo Ajedrez / Mates**      | El formato funciona fuera de idiomas: puzles cortos y «mini partidas», con prueba de nivel inicial [V]                                                                                          | —                                                                                                                 |
| **Chess.com / Lichess**           | Separan Aprender, Jugar y Puzles sobre un mismo perfil [I]. Es el precedente de «ruta + prácticas + Arcade»                                                                                     | Rating público sin antitrampas                                                                                    |
| **Brilliant**                     | Cada pantalla pide una acción; casi no hay texto [I]                                                                                                                                            | Cursos largos de autor                                                                                            |
| **Memrise / Anki**                | Aprender algo nuevo y repasarlo son momentos distintos; el repaso se programa solo [V]                                                                                                          | La cola de repaso como deuda visible                                                                              |
| **Seterra**                       | Organización pura por habilidad y mapa [V]: es lo que cubren Prácticas y Arcade                                                                                                                 | Sin memoria de lo que sabes                                                                                       |
| **Geofun Games, Globo, GeoBingo** | La agrupación regional es la convención (Geofun: banderas en 22 lecciones regionales) [V, por sus fichas; no probados]                                                                          | Ninguno parece unir ruta, mapa interactivo y dominio con repaso [I]                                               |

### 2.2 Aprendizaje

- **Recuperación activa y espaciado:** base del corte 1; se mantiene [V].
- **Intercalar lo parecido:** mezclar categorías similares mejora la discriminación (Kornell y Bjork, 2008); con categorías poco parecidas, agrupar funciona igual o mejor (Carvalho y Goldstone, 2012) [V]. Consecuencia: presentar en bloque regional y practicar contrastando lo confundible (Francia–Italia, Países Bajos–Luxemburgo). El repo ya tiene `flagSimilarity.ts` y `capitalConfusions.ts`.
- **Un país es una red:** ubicación, bandera y capital se recuerdan mejor enlazadas y ancladas al mapa [I].

### 2.3 Diferencias con los idiomas

El contenido es finito (~195 países) y casi sin dependencias: bloquear en exceso es artificial y saltar debe ser fácil. El aula es el mapa. El olvido es medible por elemento, así que el repaso puede ser exacto.

---

## 3. Estructura de la aplicación

```
┌───────────────────────────────────────────────────────┐
│   Aprender            Arcade            Perfil        │   (Social: más adelante)
└───────────────────────────────────────────────────────┘
    │                    │                 │
    │                    │                 ├─ Nombre y avatar
    │                    │                 ├─ Mapa de dominio por continente
    │                    │                 ├─ Estadísticas, sellos, récords
    │                    │                 └─ Datos (exportar/importar), idioma
    │                    │
    │                    ├─ Partida libre: Localizar · Colocar · Banderas · Capitales
    │                    ├─ Récords personales
    │                    └─ Retar por enlace · Desafío diario
    │
    └─ Continente (Europa)
        ├─ Ruta: secciones → unidades → lecciones → desafío
        └─ Prácticas: Ubicación · Banderas · Capitales · Formas
```

- **Aprender** es la pantalla inicial: la ruta del continente activo con un botón «Continuar».
- **Primera apertura:** «Empiezo de cero» (primera lección de inmediato) o «Ya sé algo» (prueba que coloca al usuario en la ruta). Sin cuenta.
- Móvil: barra inferior. Escritorio: barra lateral.

---

## 4. Aprender: dos accesos, un progreso

### 4.1 Navegación entre ruta y prácticas

La pantalla de un continente tiene la ruta como contenido principal y, fija encima, una fila de cuatro fichas de habilidad:

```
  EUROPA                                           12 de 46 países
 ┌────────────┬────────────┬────────────┬────────────┐
 │ Ubicación  │ Banderas   │ Capitales  │ Formas     │   ← fichas: progreso + entrada a la práctica
 │ ▓▓▓░░ 16/46│ ▓▓░░░ 11/46│ ▓░░░░ 6/46 │ ▓░░░░ 5/42 │
 └────────────┴────────────┴────────────┴────────────┘

   Sección 1 · Europa esencial
      ● Anclas            (dorada)
      ● Atlántico         (completada)
      ◉ Centro            ← Continuar
      ○ Cierre de sección
   Sección 2 · Norte y Este …
```

- Cada ficha hace dos cosas a la vez: **muestra** el progreso de esa habilidad en el continente (la «lente» de la v1) y **abre** su página de práctica. Así las prácticas están siempre a un toque, sin competir con la ruta por el protagonismo.
- Las fichas no se bloquean nunca (R5).
- Alternativa descartada: un selector «Ruta | Prácticas» en dos pestañas. Esconde las prácticas detrás de un cambio de vista y separa visualmente dos cosas que comparten progreso [I].

### 4.2 La página de una práctica («Banderas de Europa»)

| Zona            | Contenido                                                                                             |
| --------------- | ----------------------------------------------------------------------------------------------------- |
| Cabecera        | «Banderas de Europa · 11 de 46 aprendidas · 3 dominadas»                                              |
| Mapa            | Europa coloreada por el nivel de esa habilidad en cada país (`MapView` ya admite tintes por país [V]) |
| Botón principal | **Practicar**: sesión de ~10 preguntas elegida por el registro                                        |
| Opciones        | Ámbito: toda Europa / una sección / una región. Contenido: «solo lo que he visto» o «incluir nuevas»  |
| Enlace          | «Jugar por puntos» → abre el mismo modo en Arcade                                                     |

Cómo elige **Practicar** las preguntas, por este orden: errores recientes → lo que toca repasar → lo más débil → elementos nuevos (pocos por sesión, y en el orden de los grupos didácticos de la ruta). Los nuevos se presentan antes de preguntarse.

Con esto un usuario puede aprender todas las banderas de Europa sin pisar la ruta, y no hay nada que escribir a mano: el orden sale de los mismos grupos, las preguntas de los mismos modos y el progreso del mismo registro.

**En el primer corte** la práctica es deliberadamente simple: los modos actuales con una lista de preguntas elegida por el registro. Los cuatro modos ya aceptan una lista explícita y un modo «sin puntuación», y el generador de repasos ya selecciona por habilidad [V]. Falta forzar la habilidad, rellenar con elementos nuevos y presentar los nuevos (para ubicación ya existe `GroupIntro`).

### 4.3 En qué se diferencian Ruta, Prácticas y Arcade

|                     | Ruta                              | Prácticas                             | Arcade                                   |
| ------------------- | --------------------------------- | ------------------------------------- | ---------------------------------------- |
| Para qué            | Aprender desde cero, guiado       | Trabajar una habilidad                | Jugar y competir                         |
| Qué pregunta        | Lo que toca en la unidad + repaso | Lo que el registro dice que necesitas | Al azar dentro del conjunto, por semilla |
| Formatos            | Mixtos, con ayudas al presentar   | Un modo                               | Un modo                                  |
| Puntos y tiempo     | No                                | No                                    | Sí                                       |
| Enlace reproducible | No                                | No (depende de tu progreso)           | Sí                                       |
| Desbloqueos         | Sí, con salto por prueba          | No                                    | No                                       |
| Alimenta el dominio | Sí                                | Sí                                    | Sí                                       |

Riesgo: que Prácticas y Arcade parezcan lo mismo. La frontera es «sin puntos, eligen por ti» frente a «con puntos, eliges tú». Es una de las cosas que debe confirmar la prueba del primer corte.

### 4.4 Cómo se reutiliza el progreso

Tres reglas, sin cambios desde la v1:

1. El progreso se guarda **una vez, por elemento** (país + habilidad).
2. La ruta es **un orden**, no un almacén: lo único propio es qué nodos se han superado, y eso se deriva del registro (§11.4).
3. Las habilidades y las regiones son **lentes** calculadas sobre el mismo registro.

Efectos concretos:

| Situación                                                               | Qué ocurre                                                                                                                             |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Aprendes las banderas nórdicas en Prácticas y luego llegas a esa unidad | La lección «Sus banderas» lo sabe: omite las presentaciones de lo ya Sabido y se queda en una comprobación corta, o se ofrece saltarla |
| Completas «Atlántico» en la ruta                                        | Las fichas suben (Ubicación +5, Banderas +5, Capitales +5) y esas banderas entran en el repaso de la práctica de banderas              |
| Juegas una partida de Capitales en Arcade                               | Cada primera respuesta del día cuenta como evidencia, igual que hoy                                                                    |
| Dominas todos los elementos de una unidad, vengan de donde vengan       | La unidad se vuelve dorada                                                                                                             |
| Dominas todo en Prácticas sin hacer la ruta                             | Los nodos siguen sin completar, pero «Ya me lo sé» los supera con una prueba. Completar es de la ruta; dominar es del registro         |

---

## 5. Ruta de Europa

### 5.1 Jerarquía

**Continente → Sección → Unidad → Lecciones → Desafío.** Una unidad es un grupo didáctico (los 9 ya definidos y verificados como partición de `europe-extended`).

```
EUROPA
├─ Sección 1 · Europa esencial            ← PRIMER CORTE
│   ├─ U1 Anclas            ESP FRA ITA DEU GBR
│   ├─ U2 Atlántico         PRT IRL BEL NLD LUX
│   ├─ U3 Centro            POL CZE SVK AUT CHE HUN
│   └─ Cierre: Banderas · Capitales · Examen de sección
├─ Sección 2 · Norte y Este      U4 Nórdicos · U5 Bálticos · U6 Este
├─ Sección 3 · Sureste           U7 Balcanes occidentales · U8 Balcanes del sur
└─ Sección 4 · Los pequeños      U9 Microestados · Gran examen de Europa
```

### 5.2 Plantilla de una unidad

| Nodo | Nombre            | Qué hace                                                                    | Duración |
| ---- | ----------------- | --------------------------------------------------------------------------- | -------- |
| 1    | Dónde están       | Presenta los países en el mapa y practica su ubicación                      | 2–3 min  |
| 2    | Sus banderas      | Presenta las banderas ancladas al mapa; contrasta las parecidas             | 2–3 min  |
| 3    | Sus capitales     | Presenta las capitales                                                      | 2–3 min  |
| 4    | Todo junto        | Mezcla las tres habilidades, añade las formas y países anteriores           | 3 min    |
| 5    | Repaso            | Generado: lo que toca repasar de unidades anteriores (desde la U2)          | 1–2 min  |
| 6    | Desafío de unidad | Sin ayudas, mapa completo. Superarlo completa la unidad y abre la siguiente | 3 min    |

### 5.3 Desbloqueo y saltos

- Lineal dentro del continente. Cada unidad y cada sección ofrecen **«Ya me lo sé»**: lanza su desafío y, si se supera, completa todo lo anterior.
- Entre continentes no hay bloqueo. Arcade y Prácticas nunca se bloquean.

---

## 6. Primera unidad completa: «Anclas»

España, Francia, Italia, Alemania, Reino Unido. Es también el primer minuto de la aplicación: la primera interacción llega en la segunda pantalla.

Reglas comunes de toda lección:

- 9–12 ejercicios, barra de progreso, sin vidas.
- **Un intento por ejercicio.** Si se falla, se muestra la respuesta y el ejercicio **vuelve al final**; la lección termina cuando todo se ha respondido bien una vez.
- Cada ejercicio se registra con su formato y con una marca si es una repetición (§8.1).
- Ayuda: **con ayuda** = candidatos resaltados o recién mostrados; **sin ayuda** = el usuario recupera la respuesta por sí mismo.

### Lección 1 · «Dónde están»

| #   | Ejercicio                                                                                                             | Formato                | Ayuda |
| --- | --------------------------------------------------------------------------------------------------------------------- | ---------------------- | ----- |
| 1   | El mapa de Europa se acerca a **España**, iluminada y con su nombre. Luego **Francia**. El usuario avanza a su ritmo. | Presentación           | —     |
| 2   | España y Francia resaltadas: «Toca Francia.»                                                                          | Tocar entre resaltados | Con   |
| 3   | Se presentan **Italia**, **Alemania** y **Reino Unido**.                                                              | Presentación           | —     |
| 4   | Las tres resaltadas: «Toca Italia.»                                                                                   | Tocar entre resaltados | Con   |
| 5   | Las cinco resaltadas: «Toca Alemania.»                                                                                | Tocar entre resaltados | Con   |
| 6   | Se ilumina Reino Unido: «¿Qué país es?» → Reino Unido · Francia · Alemania · Italia                                   | Elegir nombre          | Con   |
| 7   | Sin resaltar, Europa occidental: «Toca España.»                                                                       | Localizar              | Sin   |
| 8   | Sin resaltar: «Toca Reino Unido.»                                                                                     | Localizar              | Sin   |
| 9   | Sin resaltar: «Toca Francia.»                                                                                         | Localizar              | Sin   |
| 10  | Sin resaltar: «Toca Italia.»                                                                                          | Localizar              | Sin   |
| 11  | Sin resaltar: «Toca Alemania.»                                                                                        | Localizar              | Sin   |

Cierre: los cinco países iluminados en el mapa de Europa. «5 países nuevos.»

### Lección 2 · «Sus banderas»

| #   | Ejercicio                                                                                                                 | Formato                    | Ayuda |
| --- | ------------------------------------------------------------------------------------------------------------------------- | -------------------------- | ----- |
| 1   | «Toca Alemania.» Mapa sin resaltar.                                                                                       | Calentamiento              | Sin   |
| 2   | La bandera de **España** aparece sobre el país; luego la de **Reino Unido**.                                              | Presentación               | —     |
| 3   | Bandera de España: «¿De qué país es?» → España · Reino Unido                                                              | Bandera → país             | Con   |
| 4   | Se presentan **Francia** e **Italia**, una junto a otra: «Franjas verticales. Francia empieza en azul; Italia, en verde.» | Presentación con contraste | —     |
| 5   | «Italia»: elegir entre las banderas de Italia y Francia.                                                                  | País → bandera             | Con   |
| 6   | Se presenta **Alemania**.                                                                                                 | Presentación               | —     |
| 7   | Bandera de Francia: → Francia · Italia · Alemania · España                                                                | Bandera → país             | Sin   |
| 8   | Emparejar las 5 banderas con los 5 nombres.                                                                               | Emparejar                  | Sin   |
| 9   | Bandera de Alemania: «Toca este país en el mapa.»                                                                         | Bandera → mapa             | Sin   |
| 10  | «Reino Unido»: elegir entre 4 banderas.                                                                                   | País → bandera             | Sin   |
| 11  | Bandera de Italia: «Toca este país en el mapa.»                                                                           | Bandera → mapa             | Sin   |

### Lección 3 · «Sus capitales»

| #   | Ejercicio                                                                   | Formato        | Ayuda |
| --- | --------------------------------------------------------------------------- | -------------- | ----- |
| 1   | Bandera de Francia: «¿De qué país es?»                                      | Calentamiento  | Sin   |
| 2   | El mapa se acerca a España y muestra **Madrid**; luego Francia y **París**. | Presentación   | —     |
| 3   | «Madrid es la capital de…» → España · Francia                               | Capital → país | Con   |
| 4   | Se presentan **Roma**, **Berlín** y **Londres**.                            | Presentación   | —     |
| 5   | «Capital de Italia» → Roma · Madrid · París · Berlín                        | País → capital | Sin   |
| 6   | «¿De qué país es capital Berlín? Tócalo en el mapa.»                        | Capital → mapa | Sin   |
| 7   | Emparejar las 5 capitales con los 5 países.                                 | Emparejar      | Sin   |
| 8   | «Capital de Reino Unido» → Londres · París · Berlín · Roma                  | País → capital | Sin   |
| 9   | «¿De qué país es capital París? Tócalo en el mapa.»                         | Capital → mapa | Sin   |
| 10  | «Capital de España» → Madrid · Roma · Londres · París                       | País → capital | Sin   |

### Lección 4 · «Todo junto»

| #   | Ejercicio                                                                          | Formato            | Ayuda |
| --- | ---------------------------------------------------------------------------------- | ------------------ | ----- |
| 1   | Arrastrar a su sitio las siluetas de los cinco países sobre el mapa sin fronteras. | Colocar (5 piezas) | Sin   |
| 2   | Bandera de Reino Unido: «Toca este país.»                                          | Bandera → mapa     | Sin   |
| 3   | «Capital de Alemania»                                                              | País → capital     | Sin   |
| 4   | Se ilumina Italia: «¿Qué país es?»                                                 | Elegir nombre      | Sin   |
| 5   | «Francia»: elegir entre las banderas de Francia e Italia y dos más.                | País → bandera     | Sin   |
| 6   | «¿De qué país es capital Madrid? Tócalo.»                                          | Capital → mapa     | Sin   |
| 7   | «Toca Alemania.» Mapa completo de Europa.                                          | Localizar          | Sin   |
| 8   | Emparejar 4 países con su bandera **y** su capital.                                | Emparejar triple   | Sin   |
| 9   | «Toca Italia.» Mapa completo.                                                      | Localizar          | Sin   |

### Desafío de «Anclas»

- 15 preguntas sin presentaciones ni resaltados, sobre el mapa completo: 5 de ubicación, 5 de banderas, 5 de capitales. (Desde la U2 se añaden 3 de unidades anteriores.)
- Los fallos **no** se repiten: es una comprobación.
- Se supera con 12 de 15 a la primera [H].
- Si no se supera: se muestran los fallos, «Practicar estos» (4–6 ejercicios) y reintento inmediato. Sin penalización.

### Qué queda al terminar, el mismo día

| Capa         | Estado                                                                                                                     |
| ------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Ruta         | 4 lecciones completadas, unidad **completada**, sello de «Anclas», U2 abierta                                              |
| Registro     | 15 elementos en **Aprendiendo** (ubicación, bandera y capital de 5 países). Nada «Sabido» todavía: se acaba de enseñar hoy |
| Mañana       | Las lecciones de la U2 preguntan sin ayuda por estos países; cada acierto los pasa a **Sabido**                            |
| Días después | Con aciertos en días distintos llegan a **Dominado** y la unidad se vuelve **dorada**                                      |

---

## 7. Al terminar una unidad

1. **Celebración sobre el mapa:** los países de la unidad se iluminan en el mapa del continente, que se llena unidad a unidad.
2. **Resumen breve:** «5 países · 15 conocimientos nuevos», cambios de nivel (`levelChanges`, ya existe) y la confusión más repetida (`confusions`, ya existe).
3. **Sello** de la región en el pasaporte.
4. **Se abre la siguiente unidad.**
5. **Completada, no dominada.** El nodo se vuelve dorado cuando todos sus elementos alcanzan Dominado.
6. **Sin castigo por el tiempo.** Una unidad dorada no se rompe; aparece una marca discreta «para repasar» (`needsReview`, ya existe).

Al terminar una sección: nodos transversales de banderas y capitales, y examen. Al terminar el continente: gran examen y sello de continente.

---

## 8. Modelo de aprendizaje: errores, repetición y dominio

### 8.1 Qué se registra

Hoy ya se guarda, por respuesta: el país, el resultado (a la primera / en un intento posterior / revelada) y las respuestas equivocadas [V]. La fuerza de la evidencia se deduce del modo y del contexto de la sesión entera.

Para las lecciones hace falta guardar dos cosas más **por respuesta**:

- **el formato del ejercicio**, del que se deducen la habilidad y si hubo ayuda;
- **una marca de repetición**, cuando el ejercicio vuelve dentro de la misma lección después de haber mostrado la respuesta.

Con eso cada respuesta cae en una de estas clases:

| Clase                      | Cuándo                                                                                           | Efecto en el dominio                                           |
| -------------------------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| **Recuerdo independiente** | Acierto a la primera, sin ayuda, y es lo primero que cuenta ese día para ese elemento            | Puede subir de nivel (si se cumple el hueco mínimo en días)    |
| **Fallo**                  | Cualquier error, con o sin ayuda                                                                 | Cuenta como fallo. Nada posterior de ese día puede compensarlo |
| **Repetición asistida**    | Acierto con ayuda, repetición tras ver la respuesta, o cualquier acierto posterior del mismo día | Se registra y cuenta en estadísticas. Nunca sube de nivel      |

### 8.2 Las tres políticas comparadas

- **A · Actual:** solo cuenta la primera respuesta del día a cada elemento.
- **B · Mejor evidencia del día** (lo que propuse en la v1).
- **C · Propuesta:** cuenta el primer fallo o el primer acierto sin ayuda del día, lo que ocurra antes. Un acierto con ayuda no «gasta» el día.

### 8.3 Simulación

Ejecutada con las funciones reales del repositorio (`foldAnswer`, `levelOf`, `MASTERY_RULES` v1) en un script desechable fuera del proyecto. Niveles: Aprendiendo (caja 1) · Sabido (cajas 2–3) · Dominado (caja 4+).

| Caso                                                                                                                               | A · Actual                                               | B · Mejor del día                                             | C · Propuesta                          |
| ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------- | -------------------------------------- |
| **Principiante que repite.** Día 1: acierta con ayuda, falla sin ayuda, ve la respuesta, repite y acierta, y acierta en el desafío | Aprendiendo, toca mañana                                 | **Sabido**, toca en 3 días                                    | Aprendiendo, toca mañana               |
| … al día siguiente acierta solo                                                                                                    | Sabido                                                   | Sabido                                                        | Sabido                                 |
| … al día siguiente falla                                                                                                           | Aprendiendo                                              | **Sabido**, «por comprobar»                                   | Aprendiendo                            |
| **Repetir hasta acertar.** Cinco días (1, 2, 4, 8, 16) fallando siempre a la primera y acertando al repetir                        | Aprendiendo                                              | **Dominado (caja 5)**                                         | Aprendiendo                            |
| **Experto que falla por descuido** algo dominado y lo acierta más tarde el mismo día                                               | Dominado, «por comprobar», toca mañana                   | Dominado, **sube a caja 5**; el fallo desaparece              | Dominado, «por comprobar», toca mañana |
| … acierta al día siguiente                                                                                                         | Dominado, marca retirada                                 | —                                                             | Dominado, marca retirada               |
| … vuelve a fallar al día siguiente                                                                                                 | Baja a Sabido                                            | Baja a Sabido                                                 | Baja a Sabido                          |
| **Cinco lecciones en un día**, todo acertado                                                                                       | Ubicación, bandera y capital: Aprendiendo. Forma: Sabido | Ubicación y forma: **Sabido**. Bandera y capital: Aprendiendo | Igual que A                            |
| … día 2, repaso sin ayuda acertado                                                                                                 | Todo Sabido                                              | Todo Sabido                                                   | Todo Sabido                            |
| **Vuelve tras una semana** sin repasar (día 8)                                                                                     | Aprendiendo; no ha bajado nada; marca «para repasar»     | Sabido; marca «para repasar»                                  | Igual que A                            |
| … y acierta sin ayuda                                                                                                              | Sabido, toca en 3 días                                   | Sabido (caja 3), toca en 7                                    | Igual que A                            |
| … y falla                                                                                                                          | Aprendiendo, toca mañana                                 | Sabido, «por comprobar»                                       | Igual que A                            |
| **Elemento pendiente que hoy aparece primero con ayuda y después sin ayuda**                                                       | **No sube** (el ejercicio con ayuda gastó el día)        | Sube                                                          | Sube                                   |

### 8.4 Conclusiones

1. **B se descarta.** Permite llegar a Dominado sin haber acertado nunca a la primera, y borra los fallos del experto. Es exactamente el riesgo que señalabas.
2. **A ya se comporta bien** en casi todo: el principiante que repite no gana nivel, el descuido del experto se trata como fallo ocasional (no baja de nivel, queda «por comprobar») y el que vuelve tras una semana no pierde nada.
3. **El problema que atribuí a A en la v1 no era tal.** Que lo enseñado hoy termine el día en «Aprendiendo» aunque se supere el desafío es lo correcto: acertar cinco minutos después de ver la respuesta no demuestra que se recuerde mañana. La unidad queda completada (ruta) y los elementos, en aprendizaje (registro).
4. **A tiene un defecto real, pequeño:** un ejercicio con ayuda puede gastar la oportunidad del día de un elemento pendiente (última fila). C lo corrige sin abrir ninguna vía de inflado, porque un acierto con ayuda nunca sube nivel y un fallo sigue cerrando el día.
5. **Detalle por ajustar:** la forma queda en «Sabido» el primer día porque colocar una pieza cuenta como evidencia fuerte desde la primera respuesta. Dentro de la unidad que presenta el país, propongo limitar la primera evidencia a «media» para que todo lo nuevo empiece igual.

### 8.5 Carga de repaso tras un atracón

- Completar la U1 en un día deja 15 elementos pendientes para mañana. Las lecciones de la U2 preguntan por la U1 entre 10 y 15 veces (calentamientos, intercalados y desafío), así que avanzar en la ruta ya repasa.
- Completar tres unidades en un día deja unos 45. El tope actual de 10 repasos diarios tardaría cuatro o cinco días en absorberlos y la marca «para repasar» aparecería en casi todo. El tope y el umbral de esa marca se pensaron para una recomendación al día y hay que recalibrarlos (§13, D6).
- Sigo proponiendo **no** limitar el contenido nuevo por día: el dominio ya exige días distintos.

---

## 9. Gamificación: dos capas

**Dominio** mide lo que sabes: es lento, exige días y no se puede forzar. **Actividad** mide lo que haces: es inmediata. Mezclarlas es el error; separadas, se refuerzan.

### 9.1 Recompensa inmediata sin números (primer corte)

| Elemento                                                  | Dónde                                                            |
| --------------------------------------------------------- | ---------------------------------------------------------------- |
| Sonido y animación de acierto y fallo; vibración en móvil | Cada ejercicio                                                   |
| Racha de aciertos dentro de la lección                    | Efímera, sin consecuencias                                       |
| Lección perfecta                                          | Cierre de lección                                                |
| Países que se iluminan en el mapa                         | Cierre de lección y de unidad                                    |
| Sello de pasaporte                                        | Cierre de unidad, sección y continente                           |
| Unidad dorada                                             | Cuando se domina, días después                                   |
| Hitos                                                     | «10 países», «Primera unidad dorada», «Europa esencial completa» |
| Récords personales                                        | Arcade y tiempo del desafío de unidad                            |

Nota técnica: el sonido en Safari iOS solo arranca tras un gesto del usuario, y hace falta un ajuste para silenciarlo.

### 9.2 XP y niveles de usuario (en estudio)

| Pregunta                          | Respuesta                                                                                                                                                                            |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| ¿Qué mediría?                     | Actividad: ejercicios respondidos, lecciones y desafíos completados, repasos hechos                                                                                                  |
| ¿Qué aporta que el dominio no dé? | Recompensa el mismo día (el dominio tarda días); un objetivo diario o semanal; una moneda común para comparar con amigos                                                             |
| ¿Riesgos?                         | Que se persiga el número repitiendo lo fácil; que se confunda con saber                                                                                                              |
| ¿Cómo se evitan?                  | Repetir el mismo elemento el mismo día vale poco o nada; repasar algo pendiente vale más que repetir algo reciente; el XP nunca cambia niveles de dominio ni desbloquea contenido    |
| ¿Niveles de usuario?              | Rangos con nombre (Viajero, Explorador, Cartógrafo…) derivados del XP. Cosméticos                                                                                                    |
| ¿Hay que decidirlo ahora?         | **No.** El XP se puede calcular a partir del registro de respuestas, que ya guarda todo lo necesario. Añadirlo más tarde no exige migrar datos y se aplicaría también a lo ya jugado |

Propuesta: primer corte sin XP, con la capa de §9.1, y preguntar a los probadores qué echan en falta. Decidir después.

### 9.3 Fuera por ahora

Monedas, gemas, tienda, energía, vidas, ligas con descenso y unidades que se rompen con el tiempo.

---

## 10. Arcade, Social y Perfil

**Arcade.** Partida libre con los cuatro modos (ya existe), récords personales (falta guardar la duración), reto por enlace con puntuación (ampliar `share.ts`) y desafío diario. Contrarreloj y supervivencia, después. Los desafíos compartibles empiezan aquí (R7).

**Social, por niveles.**

| Nivel               | Incluye                                                                                                                       | Exige                                                                        |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| S0 · Sin backend    | Reto por enlace; compartir resultado, sello o mapa                                                                            | Nada nuevo                                                                   |
| S1 · Backend mínimo | Cuenta opcional, amigos por código, retos asíncronos, clasificación entre amigos, feed de eventos automáticos, sincronización | Backend (ADR), privacidad, edad mínima. Sin texto libre, casi sin moderación |
| S2 · Comunidad      | Clasificaciones globales, ligas, perfiles públicos, duelos                                                                    | Antitrampas, moderación, masa crítica                                        |

La pestaña Social aparece con S1.

**Perfil.** Nombre y avatar locales; mapa de dominio por continente con las cuatro lentes; estadísticas (países aprendidos y dominados, precisión por habilidad, pares más confundidos); pasaporte de sellos; récords; datos (ya existe `DataScreen`).

---

## 11. Viabilidad técnica de las lecciones mixtas

### 11.1 Cómo están hechos los modos hoy [V]

Cada modo tiene tres capas:

| Capa                                 | Locate                        | Flags / Capitals                       | Place                      |
| ------------------------------------ | ----------------------------- | -------------------------------------- | -------------------------- |
| Reglas puras (`core/game`)           | `locate.ts`                   | `choice.ts`, `flags.ts`, `capitals.ts` | `place.ts`, `placement.ts` |
| Estado de pantalla, puro y con tests | `locateGame.ts`               | `choiceGame.ts`                        | `placeGame.ts`             |
| Componente React                     | `LocateGame.tsx` (187 líneas) | `ChoiceGame.tsx` (245)                 | `PlaceGame.tsx` (340)      |

- Los tres componentes son **pantallas completas**: incluyen su cabecera (`GameHud`: progreso, intentos, puntos, reiniciar, abandonar), su franja de respuesta, su temporizador de avance y su propio mapa.
- Los tres aceptan ya una **lista explícita de preguntas**, un modo **sin puntuación** y un aviso por respuesta. Así funcionan hoy las sesiones guiadas y los repasos.
- Todos se apoyan en `session.ts`, que impone tres cosas: preguntas sin repetir, hasta tres intentos por pregunta y un solo modo por sesión.
- `MapView` es muy capaz: resaltados, tintes por país, capa de contenido propia en coordenadas de mapa, encuadre bajo demanda, selección activable y un objeto arrastrable.

### 11.2 Qué se reutiliza como ejercicio individual

| Ejercicio                          | Se reutiliza                                                                                                                                                                        | Hay que hacer                                                                                                                                               | Coste                           |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| Presentación                       | `GroupIntro` (país a país, a ritmo del usuario), `MapView`                                                                                                                          | Añadir bandera y capital a la tarjeta                                                                                                                       | Bajo                            |
| Tocar entre resaltados · Localizar | `MapView`, `GameFeedback`                                                                                                                                                           | Estado puro de un ejercicio de un intento (más simple que `locateGame.ts`)                                                                                  | Bajo                            |
| Elegir nombre de un país resaltado | `MapView`, `ChoiceOption`                                                                                                                                                           | Generar opciones (vecinos y países del grupo)                                                                                                               | Bajo                            |
| Bandera ↔ país · Capital ↔ país    | Generación de pregunta y distractores tal cual (`createFlagsGameFor` y `createCapitalsGameFor` ya aceptan una lista explícita), `ChoiceOption`, `FlagImage`, textos de `display.ts` | Extraer de `ChoiceGame.tsx` la parte que dibuja una pregunta, para usarla desde los dos sitios                                                              | Bajo                            |
| Bandera → mapa · Capital → mapa    | `FlagImage`, `MapView`                                                                                                                                                              | Componer enunciado + toque en el mapa                                                                                                                       | Bajo                            |
| Emparejar                          | `FlagImage`, estilos                                                                                                                                                                | Lógica y componente nuevos                                                                                                                                  | Medio                           |
| Colocar                            | `PlaceGame` completo, con lista explícita de piezas                                                                                                                                 | Un modo «incrustado» que oculte su cabecera. Extraer el tablero como pieza suelta es caro: el arrastre está entretejido con el estado de la partida         | Bajo incrustado · Alto extraído |
| Capital como punto en el mapa      | —                                                                                                                                                                                   | `capitals.json` no trae coordenadas; habría que añadirlas en el pipeline. Alternativa del primer corte: encuadrar el país y mostrar el nombre de la capital | Medio (opcional)                |

Dos límites de los generadores actuales que afectan a las lecciones:

- Los distractores salen de un conjunto de países. Para preguntar solo entre lo ya visto se pasa un conjunto reducido (como hace `groupGameSet`), y con menos de cuatro países hay que pedir menos opciones.
- La partida libre exige al menos 10 países en el conjunto. No afecta a lecciones ni prácticas (usan lista explícita), pero impide una partida de Arcade sobre una sola unidad.

### 11.3 Coste de un ejecutor de lecciones

| Pieza                                                                                        | Capa         | Tamaño orientativo                             | Incertidumbre                                                   |
| -------------------------------------------------------------------------------------------- | ------------ | ---------------------------------------------- | --------------------------------------------------------------- |
| Estado de lección: cola de ejercicios, un intento, reencolar fallos, terminar                | `core`, puro | Similar a `session.ts` (~130 líneas) más tests | Baja                                                            |
| Generador de lección: plantilla + unidad + registro + semilla → lista de ejercicios          | `core`, puro | 200–300 líneas más tests                       | **Media-alta:** aquí está el diseño didáctico                   |
| Estado de la ruta derivado del registro                                                      | `core`, puro | ~100 líneas más tests                          | Baja                                                            |
| Reproductor de lección: cabecera, un mapa que persiste entre ejercicios, cambio de ejercicio | React        | 300–400 líneas                                 | Media: la continuidad de cámara entre ejercicios es lo delicado |
| Seis o siete tipos de ejercicio                                                              | React        | 50–150 líneas cada uno                         | Baja, salvo Emparejar                                           |
| Pantalla de ruta, cierre de lección y de unidad, fichas y página de práctica                 | React        | 500–700 líneas                                 | Baja                                                            |
| Cambios en el registro (§11.4)                                                               | `core`       | ~150 líneas más tests                          | Baja                                                            |

Como referencia, el corte 1 fue de unas 1.050 líneas en `core/learning` y 750 en `features/learning`, sin tests. Este corte es del mismo orden, algo mayor [I]. No doy plazos: dependen de decisiones aún abiertas.

### 11.4 Migración del registro de respuestas

Lo que el esquema 1 no puede expresar [V]: una sesión tiene un único modo; los contextos válidos son una lista cerrada (`guided`, `review`, `free`, `daily`, `daily-practice`); la respuesta no lleva formato ni marca de repetición; no hay identificador de nodo.

| Opción                     | Descripción                                                                                      | Valoración                                                                                                                                                 |
| -------------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M1 · Sin migrar            | Partir cada lección en varias sesiones del esquema 1, una por modo                               | Descartada: no distingue ayuda de recuerdo dentro de una lección, no admite formatos nuevos ni repeticiones, y el nodo habría que esconderlo en otro campo |
| **M2 · Esquema 2 aditivo** | Las sesiones de los cuatro modos conservan su forma exacta. Se añade un tipo de sesión «lección» | **Recomendada**                                                                                                                                            |

Contenido de M2:

- **Sesión de lección:** modo `mixed`; contextos nuevos (lección, desafío, práctica de errores, prueba de salto); identificador de nodo; número de ejercicios planificados.
- **Respuesta de lección:** país, resultado, respuestas equivocadas, **código de formato** y **marca de repetición**. La habilidad, la dirección y la ayuda se deducen del formato.
- **Migración 1 → 2:** cambiar el número de versión. Todo documento del esquema 1 es un documento válido del esquema 2.
- **Estado de la ruta, derivado:** un nodo está completado si existe una sesión de ese nodo con todos sus ejercicios planificados respondidos (y, en un desafío, con el umbral alcanzado). No hace falta un segundo documento ni tocar las garantías de la fusión; exportar, importar y combinar dispositivos siguen funcionando igual.
- **Dominio:** `deriveItems` pasa a tomar habilidad y fuerza por respuesta en las sesiones mixtas, y aplica la política C. Los niveles son derivados: no hay datos que convertir. Se sube la versión de `MASTERY_RULES`.

Consecuencias que conviene aceptar expresamente:

- La versión de prueba ya publicada (esquema 1) tratará un archivo del esquema 2 como «más nuevo»: lo abre en solo lectura y no lo importa. Es el comportamiento diseñado. En sentido contrario no hay problema.
- Con la política C, algún nivel ya calculado puede variar ligeramente al alza (casos como la última fila de §8.3). Los datos guardados no cambian.

### 11.5 Riesgos para las partidas libres y los enlaces reproducibles

| Riesgo                                                      | Por qué                                                                                                                                        | Mitigación                                                                                                                                      |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Que una semilla existente genere otra partida               | Los enlaces `?mode&set&seed&q` dependen del orden exacto de sorteos de `choice.ts`, del muestreo, de los conjuntos y de los datos de similitud | Las lecciones **usan** los generadores, no los modifican. Ya existe un test que fija la huella de las semillas 1–30 de cada conjunto y modo [V] |
| Regresiones al extraer la vista de pregunta de `ChoiceGame` | Es el único cambio dentro de un modo existente                                                                                                 | Es solo presentación; el estado no se toca. Hay tests del estado y comprobaciones de navegador por modo                                         |
| Incrustar `PlaceGame`                                       | Nuevo modo de uso de un componente delicado                                                                                                    | Una sola propiedad para ocultar la cabecera; el arrastre no se toca                                                                             |
| Niveles distintos con los mismos datos                      | Política C y fuerza por respuesta                                                                                                              | Versión de reglas; test con documentos del esquema 1 que compruebe los casos de §8.3                                                            |
| `App.tsx` crece                                             | Ya son 569 líneas con todas las pantallas en una unión                                                                                         | Añadir pestañas, ruta y lección como pantallas nuevas; separar la navegación solo si empieza a estorbar                                         |
| Lecciones y prácticas no reproducibles                      | Dependen del progreso de cada usuario                                                                                                          | Es correcto: no se ofrece compartirlas. Los enlaces siguen siendo cosa de Arcade                                                                |

### 11.6 Incremental frente a refactorización general

|                                                  | Incremental: lecciones como vertical nueva                                                            | Refactorización general: todo es un «ejercicio»                                                             |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Idea                                             | `core/lesson` y `features/lesson` junto a los modos; se reutilizan funciones puras y componentes hoja | Reescribir `session.ts` como motor de ejercicios; los cuatro modos pasan a ser lecciones de un solo formato |
| Código existente que se toca                     | Tres puntos acotados                                                                                  | Los cuatro modos, sus estados, sus resultados y el registro                                                 |
| Riesgo para Arcade y enlaces                     | Bajo                                                                                                  | Alto                                                                                                        |
| Duplicación                                      | Alguna (dos formas de «tocar en el mapa»)                                                             | Ninguna                                                                                                     |
| Tiempo hasta poder probar una lección            | El menor                                                                                              | El mayor: nada es probable hasta terminar                                                                   |
| Si la prueba dice que las lecciones no funcionan | Se retira la vertical; los modos quedan intactos                                                      | Se ha reescrito lo que funcionaba para nada                                                                 |
| Reglas del proyecto                              | Coherente con «sin abstracciones hasta el segundo uso real»                                           | Abstrae antes de validar                                                                                    |

### 11.7 Recomendación

**Incremental.** Lo más sencillo y mantenible es:

1. Vertical nueva de lecciones: estado, generador y ruta en `core`; reproductor y ejercicios en `features`.
2. Tres cambios en código existente, y solo tres:
   - extraer de `ChoiceGame.tsx` el dibujo de una pregunta;
   - una propiedad para incrustar `PlaceGame` sin cabecera;
   - esquema 2 aditivo y dominio por respuesta.
3. Prácticas del primer corte con los modos actuales y listas de preguntas elegidas por el registro.
4. Arcade, enlaces y partidas libres: sin cambios.
5. Unificar modos y ejercicios se reconsidera **después** de probar la Sección 1, si las lecciones se quedan.

Lo que no he podido verificar leyendo código: la continuidad visual del mapa entre ejercicios y el rendimiento al cambiar de ejercicio en móvil. Habrá que medirlo con las herramientas de `scripts/browser` cuando exista un prototipo.

---

## 12. Alcance

### 12.1 Primer corte: Sección 1 de Europa

| Incluye                                                         | No incluye                                                   |
| --------------------------------------------------------------- | ------------------------------------------------------------ |
| Pestañas Aprender, Arcade y Perfil (Perfil mínimo)              | Pestaña Social                                               |
| Ruta de la Sección 1: Anclas, Atlántico, Centro (16 países)     | Secciones 2–4 (visibles como bloqueadas) y otros continentes |
| Lecciones mixtas, desafío de unidad, cierre de unidad con sello | Cierre de sección con nodos transversales (por decidir, D8)  |
| Repaso dentro de las lecciones y nodo de repaso                 | Notificaciones                                               |
| «Ya me lo sé» por unidad y prueba inicial                       | —                                                            |
| Fichas de habilidad y Prácticas con los modos actuales          | Lecciones propias por habilidad                              |
| Sonido, animación, sellos, unidad dorada                        | XP y niveles de usuario                                      |
| Arcade: lo que ya existe                                        | Récords con tiempo, desafío diario, contrarreloj             |
| Registro en esquema 2; exportar e importar                      | Backend                                                      |

**Qué debe responder la prueba:** ¿una lección sobre el mapa engancha y enseña?, ¿se entiende «completada» frente a «dorada»?, ¿se distinguen Ruta, Prácticas y Arcade?, ¿qué recompensa echan en falta?, ¿vuelven al día siguiente?

### 12.2 Después

| Fase                 | Contenido                                                                            |
| -------------------- | ------------------------------------------------------------------------------------ |
| Europa completa      | Secciones 2–4, cierres de sección, gran examen                                       |
| Arcade completo      | Récords con tiempo, desafío diario, reto con puntuación, contrarreloj, supervivencia |
| Decisión sobre XP    | Con los resultados de la prueba                                                      |
| Segundo continente   | Pipeline de datos, casos geopolíticos, grupos didácticos                             |
| iOS                  | Capacitor (ADR)                                                                      |
| Cuenta y amigos (S1) | Backend (ADR), sincronización, pestaña Social                                        |
| Más geografía        | Ciudades, ríos, montañas; el identificador de entidad ya admite otras clases [V]     |

---

## 13. Decisiones pendientes antes de preparar el plan

| #   | Decisión                                                                                                                                    | Recomendación                                                                                      |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| D1  | Política de conteo: A (actual), B (mejor del día) o C                                                                                       | **C**                                                                                              |
| D2  | ¿Limitar a «media» la primera evidencia de un elemento dentro de la unidad que lo presenta, para que nada nuevo sea «Sabido» el primer día? | Sí                                                                                                 |
| D3  | Intentos en las lecciones: uno (con repetición al final) o tres como en Arcade                                                              | Uno                                                                                                |
| D4  | Arquitectura: incremental o refactorización general                                                                                         | Incremental                                                                                        |
| D5  | Registro: esquema 2 aditivo, con el estado de la ruta derivado del propio registro                                                          | Sí. Implica que la versión de prueba actual no podrá importar archivos nuevos                      |
| D6  | Tope de 10 repasos diarios y umbral de la marca «para repasar»: ¿recalibrar para la ruta? ¿Y eliminar el tope de 2 grupos nuevos al día?    | Recalibrar con datos de la prueba; eliminar el tope de grupos                                      |
| D7  | Navegación de Prácticas: fichas sobre la ruta o pestañas «Ruta / Prácticas»                                                                 | Fichas                                                                                             |
| D8  | ¿El primer corte incluye el cierre de sección (banderas, capitales y examen de la Sección 1)?                                               | Sí al examen; los dos nodos transversales pueden esperar, porque las Prácticas ya cubren ese papel |
| D9  | ¿«Colocar» dentro de las lecciones desde el primer corte (incrustado), o solo en Prácticas y Arcade?                                        | Incrustado en «Todo junto»                                                                         |
| D10 | ¿Capitales como punto en el mapa (cambio en el pipeline) en el primer corte?                                                                | No; encuadrar el país y mostrar el nombre                                                          |
| D11 | Umbral del desafío (12 de 15) y número de ejercicios por lección                                                                            | Empezar así y ajustar en la prueba                                                                 |
| D12 | Sonido: ¿efectos generados por código o archivos de audio con licencia compatible?                                                          | Generados, para no añadir recursos ni dependencias                                                 |
| D13 | Orden de unidades: ¿Bálticos antes que Este?                                                                                                | No afecta al primer corte; decidir antes de la Sección 2                                           |
| D14 | ¿Hay ya resultados de la validación del corte 1 que deban leerse antes de fijar la plantilla de unidad?                                     | Tú lo sabes                                                                                        |

## 14. Fuentes

Las del benchmark anterior siguen en `2026-11-06-s6-investigacion-producto.md` §12.

- Duolingo, «Energy» (blog oficial): https://blog.duolingo.com/duolingo-energy/ · reacción: https://www.androidauthority.com/quitting-duolingo-energy-system-3599842/
- Duolingo, curso de ajedrez: https://blog.duolingo.com/chess-course · novedades de producto: https://blog.duolingo.com/product-highlights/
- Estructura de cursos de Duolingo (sitio no oficial, datos de 2024): https://duolingodata.com/
- Geofun Games: https://www.geofungames.com/learn · Globo: https://apps.apple.com/us/app/globo-learn-world-geography/id6747730729 · GeoBingo: https://apps.apple.com/us/app/-/id6758577949
- Intercalado: Kornell y Bjork (2008); Carvalho y Goldstone (2012), https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2014.00936/pdf ; Yan, Bjork y Bjork (2016), https://sites.lifesci.ucla.edu/psych-bjorklab/wp-content/uploads/sites/13/2016/11/YanBjorkBjork2016.pdf

La descripción de la ruta de Duolingo y las de Brilliant, Chess.com y Memrise proceden de conocimiento previo, no de una comprobación hecha hoy. El análisis técnico de §11 se basa en la lectura del código de `feat/s6-atlas`; la simulación de §8.3, en la ejecución de sus funciones de dominio.
