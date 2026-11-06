# S6 — Investigación de producto

> Estado: **borrador para debate** (2026-11-06). No es una especificación ni decide el modelo final.
> Rama: `feat/flags-capitals` (S5 aún sin integrar en `main`). Sin código, sin dependencias, sin rediseño.

## 0. Cómo leer este documento

Cada afirmación lleva una marca:

- **[V] Verificado**: comprobado en una fuente citada (§12) durante esta investigación.
- **[I] Interpretación**: lectura razonada de hechos verificados o de la experiencia de uso habitual del producto; puede estar equivocada en detalles.
- **[H] Hipótesis**: hay que validarla con usuarios o con datos propios.

No se citan cifras de retención, conversión ni ingresos de terceros: ninguna fuente fiable encontrada las publica, salvo los datos de Duolingo, que es una empresa cotizada. Las cifras de precios de GeoGuessr se contradicen entre fuentes y se omiten.

**Punto de partida del proyecto [V, repo]:**

- Hay cuatro modos de juego: Locate, Place, Flags y Capitals. Además está Explore.
- El contenido es Europa: 46 países en el set por defecto y 51 con los transcontinentales.
- Las partidas tienen **semilla** y un **enlace compartible** que reproduce la misma partida (`share.ts`, `launch.ts`).
- No hay **ninguna persistencia**: sin `localStorage`, sin historial, sin récords y sin cuentas.

La semilla compartible importa mucho en lo que sigue: un desafío diario común y los retos asíncronos entre amigos son casi gratuitos sobre ella.

---

## 1. Contraste crítico de las hipótesis iniciales

| Hipótesis                                            | Veredicto                                    | Por qué                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ---------------------------------------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Empezar debe ser extremadamente sencillo             | **Mantener**                                 | Wordle y Worldle se juegan sin cuenta y con la primera interacción como primera pantalla [V/I]. GeoGuessr exige cuenta incluso para el Daily Challenge gratuito [V], y es justo lo que debemos evitar.                                                                                                                                                                                                                                                           |
| Sesiones cortas y satisfactorias                     | **Mantener**                                 | Ya existe la partida de 10 preguntas. El matiz es que «satisfactoria» la produce la sensación de competencia («lo sé»), no la duración.                                                                                                                                                                                                                                                                                                                          |
| Feedback inmediato y pequeñas recompensas frecuentes | **Dividir**                                  | El feedback inmediato y correctivo tiene base sólida: es la práctica de recuperación [V, §12.4]. Las _recompensas_ (monedas, cofres, gemas) son otra cosa. Su efecto medio es pequeño e inestable en motivación y conducta (Sailer y Homner, 2020 [V]), y pueden desplazar la motivación intrínseca [I]. Brawl Stars quitó las recompensas aleatorias en 2022 y la recepción fue conflictiva [V]. Recomendación: feedback informativo sí, economía de fichas no. |
| Progresión visible                                   | **Mantener, pero sobre el contenido**        | Una barra de XP es progreso abstracto. **El mapa de Europa coloreándose según lo que dominas** es progreso visible _sobre la materia_ [I]. Ningún competidor analizado lo usa como eje [I].                                                                                                                                                                                                                                                                      |
| Razones para volver al día siguiente                 | **Mantener, cambiando el mecanismo**         | Hay dos razones legítimas: **un reto nuevo y común cada día**, el modelo de Wordle con un puzzle diario y compartible [V], y **lo que estás a punto de olvidar**, que es la repetición espaciada [V]. No hacen falta rachas que castigan.                                                                                                                                                                                                                        |
| Perfiles personalizables                             | **Posponer**                                 | Sin funciones sociales nadie ve tu perfil. En GeoGuessr la personalización es una tienda de avatares ligada a la suscripción [V]. Su valor depende de que exista lo social.                                                                                                                                                                                                                                                                                      |
| Récords, estadísticas y logros                       | **Récords y estadísticas sí; logros, pocos** | Los récords personales y las estadísticas son baratos, locales y sirven al jugador experto. Los logros solo valen si marcan hitos reales («Balcanes dominados»), no acciones triviales [I].                                                                                                                                                                                                                                                                      |
| Retos entre amigos y funciones sociales              | **Dividir**                                  | Un reto asíncrono por enlace («supera mi 9/10 en esta partida») cuesta casi nada sobre la semilla actual. Lo social real (amigos, clasificaciones globales, perfiles públicos) exige backend, moderación y antitrampas. En España, los menores de 14 años necesitan consentimiento parental para el tratamiento de sus datos (LOPDGDD art. 7 [V]). Posponer lo segundo.                                                                                          |
| Educativo sin parecer escolar                        | **Mantener**                                 | La clave es esconder buenos métodos (recuperación activa y espaciado) dentro de partidas, no añadir «lecciones» con texto [I].                                                                                                                                                                                                                                                                                                                                   |

**Una suposición que no estaba en tu lista y conviene cuestionar:** que Europa basta para un producto comercial.

- Con 46 países × 4 habilidades salen unos 184 elementos de conocimiento.
- Un aprendiz constante podría dominarlos en 3–5 semanas [H].
- Eso es estupendo para validar el modelo, pero limita la retención del aprendiz a largo plazo y la disposición a pagar.
- El contenido nuevo (otros continentes) es la palanca de retención más honesta. La arquitectura ya lo permite (GameSets con `region`).

---

## 2. Benchmark competitivo

### 2.1 Tabla resumen

| Producto                         | Propuesta                                                  | Público                                                | Bucle principal                                              | Vuelta diaria                              | Social                                    | Monetización                                                                                              |
| -------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------ | ------------------------------------------ | ----------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| **GeoGuessr**                    | Adivinar dónde estás con Street View                       | Aficionados y competitivos; comunidad de streaming [I] | Ronda de 5 ubicaciones → distancia → puntos                  | Daily Challenge gratuito con cuenta [V]    | Duelos, rankings globales, Party [V]      | Suscripción; el gratuito es casi solo el diario [V]                                                       |
| **Seterra**                      | Cuestionarios de mapas, más de 400 [V]                     | Estudiantes y docentes, y también _speedrunners_ [V]   | Elegir mapa → nombrar o localizar todo → tiempo y porcentaje | Débil [I]                                  | Mínimo [I]                                | Gratis con anuncios / premium [V parcial]; desde 2022 forma parte de GeoGuessr [V]                        |
| **StudyGe**                      | Atlas y quiz completo: mapas, banderas, escudos, datos [V] | Aprendices de todas las edades                         | Elegir región/modo → quiz → logros                           | Logros y ranking [V]                       | Multijugador en tiempo real [V]           | Freemium muy fragmentado: suscripciones, «para siempre», packs por región, quitar anuncios, diamantes [V] |
| **Worldle** (Teuteuf)            | Un país al día por su silueta                              | Público general                                        | 6 intentos con distancia y dirección → rondas extra [V]      | El puzzle del día y la racha [V]           | Cuadrícula compartible sin spoilers [V]   | Diario gratis; archivo y sincronización con Premium [V]                                                   |
| **Duolingo**                     | Aprender idiomas como un juego                             | Masivo; principiantes adultos                          | Lección corta → XP → racha → ligas                           | Racha, misiones, ligas, notificaciones [V] | Ligas, Friend Streaks, Friends Quests [V] | Freemium; Super/Max; energía para gratuitos [V]                                                           |
| **Wordle / NYT Games**           | Un puzzle breve al día                                     | Adultos; ritual diario                                 | 1 partida/día → compartir                                    | Solo hay uno por día [V]                   | Compartir el resultado                    | Diario gratis; archivo para suscriptores [V]                                                              |
| **Brawl Stars**                  | Partidas de 2–3 min, progresión de personajes              | Adolescentes y jóvenes [I]                             | Partida → trofeos → desbloqueos                              | Misiones, pase de temporada [V parcial]    | Clubes, equipos                           | Pase y moneda; sin cajas de botín desde 2022 [V]                                                          |
| **Anki (FSRS)**                  | Repetición espaciada óptima                                | Estudiantes intensivos                                 | Repasar lo que «toca» hoy                                    | Cola de repaso diaria                      | Ninguno                                   | Gratis en escritorio [I]                                                                                  |
| **Chess.com / Lichess, puzzles** | Problemas con rating propio                                | Jugadores de ajedrez                                   | Puzzle → rating sube/baja                                    | Puzzle del día; Puzzle Rush [V parcial]    | Rankings                                  | Freemium (Chess.com), gratis (Lichess) [I]                                                                |

### 2.2 Ficha por producto (10 puntos)

**GeoGuessr**

1. **Propuesta:** la emoción de deducir el lugar a partir de pistas visuales.
2. **Público:** adultos aficionados, competitivos y con fuerte cultura de streaming [I].
3. **Primeros 30 s:** muro de registro antes de jugar, incluso para el diario [V]. Es la fricción más alta del benchmark.
4. **Bucle:** ronda de 5 → mapa de distancias → puntuación [I].
5. **Progresión:** rankings y divisiones en duelos [V parcial]; nivel de cuenta [I].
6. **Vuelta diaria:** el Daily Challenge [V].
7. **Social:** duelos, Party, rankings globales [V].
8. **Perfil:** avatares, _flair_ y emotes en una tienda [V].
9. **Monetización:** suscripción con un nivel gratuito casi inexistente [V]. El efecto, según las alternativas que surgen («WorldGuessr», «OpenGuessr» [V]), es que la monetización agresiva alimenta clones gratuitos [I].
10. **Adaptar:** el reto diario común y la revelación con distancias (ya la tenemos en Locate y Place). **Evitar:** el registro obligatorio y el muro de pago para el juego básico.

**Seterra**

1. **Propuesta:** cubrirlo todo, con más de 400 cuestionarios [V].
2. **Público:** docentes, estudiantes y una comunidad de speedrun (hay categorías en speedrun.com [V]).
3. **Primeros 30 s:** botón «Free!» y a jugar [V/I].
4. **Bucle:** completar un mapa entero contra el reloj [I]. Modos _Pin_, _Type_ y _Learn_ [V parcial].
5. **Progresión:** porcentaje y tiempo por mapa [I]. No hay progresión transversal.
6. **Vuelta diaria:** débil [I].
7. **Social:** mínimo [I].
8. **Perfil:** mínimo [I].
9. **Monetización:** anuncios y premium [V parcial].
10. **Adaptar:** el formato «todo el mapa contrarreloj» como récord para expertos y el modo _Learn_ (explorar antes de examinarse), que se parece a nuestro Explore. **Evitar:** la falta de progreso entre sesiones, que hace que sea una herramienta y no un hábito [I].

**StudyGe** (el competidor más cercano a nuestra categoría)

1. **Propuesta:** el atlas más completo: mapas políticos, ríos, montañas, históricos, banderas, escudos y más de 30 indicadores por país [V].
2. **Público:** aprendices amplios; calificado 4+ en el App Store [V].
3. **Primeros 30 s:** muchas opciones. Las reseñas dicen que no hay instrucciones en la app [V].
4. **Bucle:** elegir región y modo → quiz [V].
5. **Progresión:** logros y ranking [V].
6. **Vuelta diaria:** sin mecanismo distintivo claro [I].
7. **Social:** multijugador en tiempo real, con quejas de bloqueos [V].
8. **Perfil:** poco [I].
9. **Monetización:** precios listados en el App Store de EE. UU. [V]:
   - Premium mensual de 3,99 a 6,99 $.
   - Anual, 24,99 $.
   - «Para siempre», 19,99–39,99 $.
   - «Countries of the world», 19,99 $.
   - Quitar anuncios, 1,99 $.
   - Packs por región y diamantes.
   - Reseñas que citan anuncios forzados de 5 s y la sensación de muro de pago [V].
   - Efecto: un catálogo confuso [I].
10. **Adaptar:** confirma que hay disposición a pagar por desbloqueos permanentes («lifetime») [V: existe y hay reseñas que lo valoran]. **Evitar:**
    - La amplitud a costa de la claridad.
    - Repetir siempre la misma región: las reseñas se quejan de que «pregunta mucho la misma región» [V], que es justo lo que resuelve un buen planificador de repaso.
    - La monetización fragmentada.

**Worldle y la familia Teuteuf (Travle, WhenTaken, práctica con XP)**

1. **Propuesta:** un reto de geografía al día.
2. **Público:** general.
3. **Primeros 30 s:** la silueta y un campo de texto; sin cuenta [V].
4. **Bucle:** 6 intentos con distancia, dirección y porcentaje → rondas extra de vecinos, capital y bandera [V].
5. **Progresión:** estadísticas, distribución y racha [V]; XP en el modo práctica [V].
6. **Vuelta diaria:** el puzzle único del día [V].
7. **Social:** cuadrícula compartible sin spoilers [V].
8. **Perfil:** nada [I].
9. **Monetización:** diario gratis; archivo y sincronización entre dispositivos en Premium [V]. Encaja bien porque lo gratis es el producto completo y lo de pago es «más» [I].
10. **Adaptar:**
    - El reto diario con resultado compartible sin revelar respuestas.
    - Las rondas extra temáticas tras el reto principal, que combinan modos como los nuestros.
    - «Premium = más contenido y sincronización».

    **Evitar:** que el diario sea lo único. Un aprendiz no aprende Europa con un país al día [I].

**Duolingo**

1. **Propuesta:** aprender un idioma gratis, en pocos minutos al día.
2. **Público:** masivo. 52,7 M de usuarios activos diarios en el 4T de 2025 [V] y 58,7 M en el 2T de 2026 [V, extracto de PDF que conviene confirmar].
3. **Primeros 30 s:** objetivo → nivel → primera lección antes de registrarse [I].
4. **Bucle:** lección → XP → racha → liga semanal [V].
5. **Progresión:** camino de unidades, XP, ligas y gemas [V].
6. **Vuelta diaria:**
   - La racha es su palanca central. En junio de 2026, 15,4 M de usuarios «revivieron» su racha en un evento [V].
   - La relación racha → retención publicada es **correlacional** [V].
   - Las notificaciones se optimizan con tests A/B [V parcial, fuente de proveedor].
7. **Social:** Friend Streaks con hasta 5 amigos, que se pierden si cualquiera falla [V]; Friends Quests semanales [V].
8. **Perfil:** avatar y logros [I].
9. **Monetización:**
   - Suscripción. Hay 12,2 M de suscriptores de pago en el 4T de 2025 [V].
   - En 2025 sustituyó los corazones por **energía** para usuarios gratuitos [V]. Duolingo dice que subió el uso y la conversión [V], pero hubo varias peticiones públicas para revertirlo y críticas en prensa [V].
   - En su carta del 4T de 2025, la propia empresa atribuye parte de la desaceleración de usuarios a la «fricción» de las ofertas de suscripción y dice que prioriza el crecimiento sobre la monetización [V].
10. **Adaptar:**
    - El camino con unidades cortas.
    - El repaso de errores (Practice Hub [V]).
    - El modelo estadístico de olvido por elemento, publicado por Duolingo: _half-life regression_, Settles y Meeder, 2016 [I: referencia conocida, no reverificada aquí].
    - La sesión que empieza en un toque.

    **Evitar:**
    - Rachas que castigan y racha compartida que te hace culpable del fallo de otro.
    - Limitar el aprendizaje con energía o vidas.
    - Las ligas que premian el volumen (XP) por encima del aprendizaje.

**Wordle y NYT Games**

1. **Propuesta:** un ritual breve y compartido.
2. **Público:** adultos.
3. **Primeros 30 s:** la cuadrícula y a jugar [I].
4. **Bucle:** una partida al día [V].
5. **Progresión:** estadísticas y racha [I].
6. **Vuelta diaria:** la escasez, porque solo hay uno. En 2024 los juegos de NYT se jugaron 11 100 M de veces [V].
7. **Social:** compartir la cuadrícula; la conversación ocurre fuera de la app [I].
8. **Perfil:** ninguno [I].
9. **Monetización:** diario gratis; archivo (más de 1 000 Wordles) para suscriptores desde 2024 [V].
10. **Adaptar:** la escasez diaria como evento común, el resultado compartible y el archivo como valor premium. **Evitar:** nada importante. Su límite es que no enseña, solo entrena [I].

**Brawl Stars**

1. **Propuesta:** acción en partidas de 2–3 minutos.
2. **Público:** adolescentes y jóvenes [I].
3. **Primeros 30 s:** jugando de inmediato con un tutorial integrado [I].
4. **Bucle:** partida → trofeos → desbloqueos [I].
5. **Progresión:**
   - _Trophy Road_ como eje [V].
   - En diciembre de 2022 retiró las cajas de botín y las sustituyó por recompensas deterministas (_Starr Road_, créditos) [V].
   - Análisis del sector la calificaron de revolución y de error [V].
6. **Vuelta diaria:** misiones y pase de temporada [V parcial].
7. **Social:** clubes y equipo [I].
8. **Perfil:** iconos, pins y skins [I].
9. **Monetización:** pase y compras [I].
10. **Adaptar:** la progresión determinista (sabes qué obtienes y cuándo) y las partidas muy cortas. **Evitar:**
    - Economías con varias monedas.
    - Recompensas aleatorias.
    - Presión de temporada. Además, Apple y varios reguladores vigilan las cajas de botín [I].

**Anki con FSRS**

1. **Propuesta:** recordar lo máximo con el mínimo de repasos.
2. **Público:** estudiantes intensivos.
3. **Primeros 30 s:** complicado [I].
4. **Bucle:** cola de repaso del día [I].
5. **Progresión:** estadísticas de retención [I].
6. **Vuelta diaria:** «tienes N tarjetas pendientes» [I].
7. **Social:** ninguno.
8. **Perfil:** ninguno.
9. **Monetización:** no aplica.
10. **Adaptar:**
    - FSRS es un planificador libre, integrado en Anki desde la versión 23.10 [V].
    - La idea de que el repaso lo decide el olvido previsto y no el usuario.
    - En el MVP basta un sistema por cajas (§6.3), con FSRS como mejora futura.

    **Evitar:** la sensación de deuda, con montañas de repasos atrasados. Hay que limitar el repaso diario y perdonar las ausencias [I].

**Chess.com y Lichess (puzzles)**

1. **Propuesta:** mejorar con problemas a tu nivel.
2. **Público:** jugadores de ajedrez.
3. **Primeros 30 s:** un puzzle [I].
4. **Bucle:** puzzle → rating ± [V].
5. **Progresión:**
   - Rating de tipo Glicko, también para los propios puzzles [V].
   - Chess.com rehízo sus ratings en octubre de 2025 por inflación [V].
   - _Puzzle Rush_: tantos como puedas en 5 min [V parcial].
6. **Vuelta diaria:** el puzzle del día [I].
7. **Social:** rankings.
8. **Perfil:** el rating es el perfil [I].
9. **Monetización:** Chess.com limita los puzzles para gratuitos [I].
10. **Adaptar:**
    - Un número que refleja tu nivel _real_, que es «progreso significativo» para expertos.
    - El formato contrarreloj como récord.

    **Evitar:** un rating que se infla, porque destruye la confianza [V: el caso de Chess.com].

---

## 3. Bucles de juego y retención

### 3.1 Los cuatro bucles posibles

```
Bucle de sesión (minutos)      pregunta → respuesta → feedback inmediato → siguiente
Bucle de aprendizaje (días)    presentar → practicar → repasar cuando toca → dominar
Bucle de reto (diario)         reto común del día → resultado → compartir → mañana otro
Bucle de maestría (semanas)    récord personal → intentar batirlo → subir de nivel real
```

- **Locate, Place, Flags y Capitals ya resuelven el bucle de sesión** [V, repo]. Su feedback (revelación en el mapa, distancias) es de calidad.
- **Falta todo lo que está por encima de la sesión.** Sin persistencia no hay aprendizaje, reto ni maestría. El trabajo de S6 es sobre todo diseñar esos tres bucles superiores.

### 3.2 Qué hace volver a cada perfil

| Motivo para volver                                   | Aprendiz               | Jugador experto | Coste                     | ¿Artificial?                   |
| ---------------------------------------------------- | ---------------------- | --------------- | ------------------------- | ------------------------------ |
| Repasos pendientes («5 países a punto de olvidarse») | **Alto**               | Bajo            | Medio (modelo de dominio) | No: responde a la memoria real |
| Reto diario común                                    | Medio                  | **Alto**        | Bajo (semilla por fecha)  | No: escasez real, no castigo   |
| Siguiente región por aprender                        | **Alto**               | Bajo            | Medio                     | No                             |
| Batir un récord personal                             | Bajo                   | **Alto**        | Bajo                      | No                             |
| Contenido nuevo (otro continente)                    | **Alto**               | **Alto**        | Alto (datos)              | No                             |
| Reto de un amigo por enlace                          | Medio                  | Medio           | Bajo                      | No                             |
| Racha diaria con pérdida                             | Alto a corto plazo [H] | Medio           | Bajo                      | **Sí**: castiga la ausencia    |
| Ligas semanales por XP                               | Medio [H]              | Medio           | Alto (backend)            | **Sí**: premia el volumen      |
| Notificaciones push                                  | Variable               | Variable        | Medio (solo iOS)          | Depende del tono               |

[I] Los dos motivos no artificiales más baratos (reto diario y récords) sirven sobre todo al experto. El que más sirve al aprendiz (repasos pendientes) es el que requiere el modelo de dominio. **Por eso el modelo de dominio es la pieza central de cualquier opción con componente educativo.**

### 3.3 Política sobre rachas (propuesta para debatir)

- **No** habría racha diaria que se pierde.
- **Sí** habría «días jugados este mes» o un **objetivo semanal flexible** (por ejemplo, 3 de 7 días). Se celebra al cumplirlo y no se castiga al fallar [H].
- El reto diario se podría jugar **solo el día que toca**, como Wordle, pero perderse uno no tiene coste.
- **Decisión pendiente:** ¿se puede jugar el reto de días anteriores? (El archivo es lo que monetizan NYT y Worldle [V]).

---

## 4. Tres conceptos de producto

### A. «Contrarreloj»: arcade

**Idea:** un juego de habilidad geográfica. Lo que importa es tu precisión y tu velocidad, y batirlas.

- **Inicio:** se elige modo y región y se juega. Tras la partida aparece «Nuevo récord» o «a 2 s de tu mejor marca».
- **Formatos por modo:**
  - _Clásico 10_ (el actual).
  - _Contrarreloj 60 s_: cuantas más aciertes, mejor.
  - _Europa completa_: los 46 sin repetir, con tiempo; el formato speedrun de Seterra.
  - _Sin fallos_: termina al primer error.
- **Reto diario:** mezcla de modos, igual para todos.
- **Progresión:** récords por modo × región × formato. Más adelante, un rating de habilidad por modo, al estilo de los puzzles de ajedrez.
- **Pantallas:** Inicio (diario y jugar), Selector de partida, Partida, Resultados con récord, Récords y estadísticas.

| A favor                                          | En contra                                                                              |
| ------------------------------------------------ | -------------------------------------------------------------------------------------- |
| Lo más cercano a lo que ya existe: menor coste   | El principiante sin conocimientos se frustra: fallar 9 de 10 no enseña [I]             |
| Fuerte para expertos y para compartir            | No hay respuesta a «he aprendido algo concreto»                                        |
| Escala bien: nuevas regiones son nuevos tableros | Compite de frente con Seterra y GeoGuessr, que son gratis o tienen mucha comunidad [I] |
| Poca persistencia necesaria                      | La retención depende de la competición, que pide backend para ser real                 |

### B. «Ruta»: aprendizaje progresivo

**Idea:** aprender Europa desde cero en unidades cortas, al estilo de Duolingo pero sobre el mapa.

- **Inicio:** «Empieza desde cero» → primera lección de 3–5 países → camino de unidades por región.
- **Lección:**
  1. _Presentar_: el mapa resalta cada país con su nombre, y opcionalmente su bandera y su capital.
  2. _Practicar_: Locate con tolerancia generosa, o elección entre los países del grupo.
  3. _Comprobar_: preguntas mezcladas.
- **Repaso:** una sesión diaria que mezcla lo pendiente con los errores recientes.
- **Progresión:** unidades completadas y países dominados.
- **Pantallas:** Camino, Lección, Repaso, Mapa de dominio, Perfil.

| A favor                                                                              | En contra                                                                 |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| Mayor potencial educativo y respuesta clara a «aprendí algo»                         | Tiende a la estructura escolar si las lecciones no son muy cortas [I]     |
| Diferencia frente a Seterra y StudyGe, que no tienen un camino guiado con repaso [I] | El experto se aburre en un camino lineal; necesita poder saltarlo         |
| La retención se apoya en algo real: el olvido                                        | Europa se acaba en semanas; la retención a largo plazo pide más contenido |
|                                                                                      | Mayor coste: modelo de dominio, planificador y diseño de unidades         |

### C. «Atlas»: híbrido

**Idea:** un único modelo de dominio por país y habilidad que **alimentan todas las partidas**, con tres puertas de entrada:

```
HOY        reto diario común + repaso pendiente (2–5 min)
APRENDER   el mapa de dominio; regiones con sesiones guiadas
JUGAR      los cuatro modos libres + formatos arcade + récords
```

- **Lo que lo hace distinto:**
  - **Cada respuesta en cualquier modo cuenta para el dominio.** El experto que juega en arcade también «rellena su atlas» sin pasar por lecciones.
  - El aprendiz que hace lecciones también acumula récords.
  - No son dos apps pegadas, sino dos puertas a un mismo progreso [I].
- **Las lecciones no se escriben a mano:**
  - Una sesión guiada es una partida _generada_ sobre un grupo pequeño de países, mezclando modos.
  - Añadir un continente consiste en añadir sus agrupaciones didácticas como datos, igual que hoy se añade un GameSet.
  - Es crucial para un desarrollador en solitario.
- **Prueba de nivel inicial:** el experto hace una partida rápida que «siembra» su dominio y se salta lo que ya sabe.

| A favor                                                                                   | En contra                                                                                                                 |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Sirve a los dos perfiles con un solo modelo                                               | El más complejo de los tres; riesgo de sobrecarga si se implementa todo                                                   |
| El mapa de dominio es progreso visible sobre la materia y una identidad visual fuerte [I] | Hay que diseñar bien la pantalla inicial para que tres puertas no confundan [H]                                           |
| Reutiliza al 100 % los cuatro modos                                                       | El modelo de dominio debe tratar con cuidado evidencias de distinta dificultad (opción múltiple frente a clic en el mapa) |
| Escala por datos (agrupaciones por región)                                                |                                                                                                                           |

### 4.1 Comparación estratégica

Puntuación de 1 a 5 (5 = mejor). **[I]**: es mi valoración razonada, no una medida.

| Criterio                                   | A. Contrarreloj                        | B. Ruta                  | C. Atlas                                   |
| ------------------------------------------ | -------------------------------------- | ------------------------ | ------------------------------------------ |
| Diversión inmediata                        | **5**                                  | 3                        | 4                                          |
| Facilidad de onboarding                    | 4 (fácil de empezar, duro si no sabes) | **5** para principiantes | 4 (necesita la prueba de nivel bien hecha) |
| Retención potencial                        | 3 (sin social real)                    | 4 (hasta agotar Europa)  | **4–5**                                    |
| Aprendizaje real                           | 2                                      | **5**                    | 4–5                                        |
| Competición y comunidad                    | **4** (con backend) / 2 (sin él)       | 1                        | 3                                          |
| Diferenciación frente a StudyGe/Seterra    | 2                                      | 4                        | **5**                                      |
| Complejidad de implementación (5 = simple) | **5**                                  | 2                        | 2–3 si se acota el MVP                     |
| Escalabilidad a continentes/ciudades       | **5**                                  | 3 (más diseño didáctico) | 4 (agrupaciones como datos)                |
| Potencial comercial                        | 3                                      | 4                        | **4**                                      |
| Riesgo de sobrecarga (5 = poco riesgo)     | **5**                                  | 3                        | **2**: es su mayor peligro                 |

---

## 5. Recomendación (propuesta, pendiente de tu aprobación)

**Recomiendo el concepto C, «Atlas», con un MVP deliberadamente estrecho:** el modelo de dominio y el mapa de dominio, el repaso, el reto diario y los récords. Lo social, los perfiles, el XP y los logros quedan fuera del MVP.

**Razones:**

1. **Es el único que responde a las tres sensaciones** que quieres al cerrar la app:
   - «Aprendí algo» → el país pasó a dominado.
   - «Mejoré» → el récord o el mapa más lleno.
   - «Superé un reto» → el diario.
2. **Sus motores de retención no son artificiales:** el olvido real, el reto común y el contenido nuevo.
3. **Diferencia de verdad.** El mercado de cuestionarios de geografía está saturado de modos (StudyGe y Seterra tienen más). No ganaremos por cantidad de modos, sino por:
   - la calidad del mapa y la interacción (ya conseguida);
   - un modelo de aprendizaje que decide qué preguntarte;
   - el mapa como tablero de progreso [I].
4. **Reutiliza todo lo construido** y la semilla compartible resuelve el diario y los retos sin backend.

**Lo que haría cambiar esta recomendación:**

- Si eliges al **jugador experto** como perfil principal y quieres competición pública pronto, A más un backend mínimo es más directo.
- Si el objetivo comercial es **educación formal** (colegios, docentes), B gana: la «ruta» encaja con un temario.
- Si el lanzamiento comercial se limita a Europa durante mucho tiempo, el valor del aprendizaje se agota pronto y A envejece mejor.

---

## 6. Diseño de la experiencia (concepto C)

### 6.1 Los primeros 30 segundos

Objetivo: **jugar antes de configurar y ver progreso antes de 30 s.**

| t    | Pantalla                               | Qué ocurre                                                                                                                                      |
| ---- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 0 s  | Pantalla única: mapa de Europa en gris | Título y una pregunta: «¿Cuánto sabes de Europa?». Hay tres respuestas: **Empiezo de cero**, **Me defiendo**, **Ponme a prueba**. Sin registro. |
| 3 s  | «Empiezo de cero» → sesión guiada 1    | El mapa resalta España, Francia, Italia, Alemania y Reino Unido (países ancla, grandes y conocidos) con sus nombres; un toque en cada uno.      |
| 12 s | Práctica                               | «Toca Francia». La tolerancia es generosa; si fallas, se revela al instante y vuelve a salir dentro de la misma sesión.                         |
| 25 s | Cierre                                 | Los 5 países se colorean en el mapa: «Has empezado tu atlas: 5 de 46». Botones: _Siguiente grupo_ y _Ver mi mapa_.                              |

- **«Ponme a prueba»** abre una partida rápida de Locate de 10 preguntas sobre toda Europa. Los aciertos siembran el dominio, el mapa se colorea con lo que ya sabes y se propone la región más débil. El experto ve su atlas medio lleno en 40 s y entra directo en Jugar.
- **«Me defiendo»** lleva a una prueba más corta, de 5 preguntas, y luego a la ruta desde el primer grupo con huecos.
- [H] Validar que esta pregunta inicial no intimide y que los tres caminos se entiendan.

### 6.2 Enseñar geografía desde cero

- **Anclas primero, después vecindad:**
  - Empezar por países grandes o muy conocidos y añadir vecinos por adyacencia.
  - Agrupar por zonas facilita recordar (agrupación espacial) [I].
  - Los microestados van al final de cada región, como un pequeño reto.
- **Agrupaciones didácticas como datos**, documentadas en `docs/geo/` como los GameSets. Por ejemplo:
  - Península Ibérica y Francia.
  - Islas Británicas y Benelux.
  - Centro de Europa.
  - Alpes y microestados.
  - Italia y Malta.
  - Nórdicos.
  - Bálticos.
  - Balcanes occidentales.
  - Balcanes orientales, Grecia y Chipre.
  - Europa oriental.

  Las subregiones de ONU M49 dan una base neutral, pero son demasiado grandes para lecciones (Europa del Sur tiene 15 países). Habría que subdividirlas.

- **Orden por habilidad (decisión pendiente):** primero _dónde está_ (Locate) y después _capas_ opcionales (capital, bandera, forma con Place). Una alternativa es presentar las cuatro cosas a la vez, pero mi intuición es que satura [H].
- **Dificultad progresiva dentro de un país:**
  1. Elegir entre los países del grupo.
  2. Locate en el mapa de la región.
  3. Locate en el mapa completo.
  4. Place con la pieza.

### 6.3 Medir el dominio

**Unidad:** el par _(país, habilidad)_, con habilidad = `ubicación | forma | bandera | capital`. Con el set por defecto salen unos 184 elementos.

**Niveles visibles:** Nuevo → Visto → Aprendiendo → **Sabido** → **Dominado**.

**Propuesta de reglas** (un sistema por cajas de tipo Leitner, simple e interpretable; FSRS sería una mejora futura):

- Cada elemento tiene una caja de 0 a 5 y una fecha de «próximo repaso». Los intervalos de partida serían 1, 3, 7, 16 y 35 días; habría que calibrarlos.
- **Acierto al primer intento, sin ayuda y con el elemento pendiente o nuevo:** sube una caja.
- **Acierto tras fallos o con ayuda:** no sube.
- **Fallo:** baja a la caja 1 y se repasa pronto.
- **Contra el atracón:** solo la primera respuesta del día a cada elemento puede subirlo. Jugar 5 veces seguidas Banderas no «domina» banderas.
- **Peso según la dificultad de la prueba:**
  - Las pruebas de **reconocimiento** (opción múltiple, elegir entre pocos) solo llevan hasta **Sabido**.
  - **Dominado** exige prueba de **recuerdo**:
    - Locate en el mapa completo, para la ubicación.
    - Place, para la forma.
    - Para banderas, acertar en ambas direcciones y con distractores de su grupo de similitud.
    - Para capitales, ambas direcciones, o una respuesta escrita en el futuro, que es una decisión pendiente.
- **Frescura:** separar _nivel alcanzado_ de _repaso pendiente_. En el mapa, un país dominado que lleva meses sin aparecer se ve desvaído («repasar»), pero **no pierde el nivel**. Es una invitación, no un castigo [H].

### 6.4 Repetición espaciada y repaso de errores

- La **sesión de Hoy** incluye hasta unos 10 elementos pendientes, priorizando:
  1. los fallos recientes;
  2. los pendientes que más tiempo llevan vencidos;
  3. un elemento nuevo si hay hueco.
- **Límite diario de repaso.** Si vuelves tras 3 semanas no te espera una montaña de 120 elementos, sino una sesión normal. Los vencidos se reparten [I: aprendido de Anki].
- **Errores dentro de la sesión:** el elemento fallado reaparece 2–3 preguntas después en la misma sesión. Es barato y eficaz [I].
- **Mezcla de modos:** el planificador elige el modo según la habilidad que toca (ubicación → Locate, bandera → Flags…). Así los cuatro modos existentes son los «tipos de ejercicio» de la app.

### 6.5 Gamificación: qué aporta valor real

| Elemento                                                    | Valor                                 | Prioridad                       | Comentario                                                                                |
| ----------------------------------------------------------- | ------------------------------------- | ------------------------------- | ----------------------------------------------------------------------------------------- |
| Mapa de dominio                                             | **Alto**                              | MVP                             | Progreso sobre la materia; la firma visual del producto                                   |
| Récords personales por modo/región/formato                  | **Alto** (expertos)                   | MVP                             | Local y barato                                                                            |
| Reto diario compartible                                     | **Alto**                              | MVP                             | Semilla por fecha; texto compartible sin respuestas                                       |
| Estadísticas (precisión por habilidad, países más fallados) | Medio                                 | MVP (mínimo)                    | Alimentan el «he mejorado»                                                                |
| Hitos de región («Balcanes dominados»)                      | Medio                                 | v1.1                            | Insignias solo para hitos reales, pocas                                                   |
| Objetivo semanal flexible                                   | Medio [H]                             | v1.1                            | Alternativa a la racha                                                                    |
| Reto a un amigo por enlace con su puntuación                | Medio                                 | v1.1                            | Casi gratis sobre `shareUrl`; se puede falsear editando el enlace, aceptable entre amigos |
| XP y niveles                                                | **Bajo**                              | Posponer o descartar            | «Países dominados 23/46» ya es el nivel; un XP paralelo es un número vacío [I]            |
| Perfil personalizable                                       | Bajo sin social                       | Posponer                        |                                                                                           |
| Clasificaciones globales                                    | Medio                                 | Posponer (backend, antitrampas) |                                                                                           |
| Ligas y rachas con pérdida                                  | **Negativo** para nuestros principios | Descartar                       |                                                                                           |

### 6.6 Arcade y récords

- **Formatos:**
  - _Clásico 10_ (el actual).
  - _Contrarreloj 60 s_.
  - _Europa completa_ (con tiempo, sin repetir).
  - _Sin fallos_.

  No hace falta todo en el MVP: Clásico y Europa completa cubren «corto» y «largo».

- **Clave de récord:** `modo × set × formato` (y la dirección en Banderas y Capitales).
- **Por clave se guarda:** mejor puntuación, mejor tiempo y fecha, más un historial resumido de las últimas N partidas para mostrar tendencia.
- **El reto diario:**
  - Una semilla derivada de la fecha y una mezcla fija de modos, por ejemplo 2 Locate, 1 Place, 1 Flags y 1 Capitals.
  - El mismo para todos sin servidor.
  - El resultado compartible es un texto con casillas, sin respuestas.
  - **Decisión pendiente:** ¿la fecha es local o UTC? Con fecha local, dos amigos en husos distintos ven retos distintos durante unas horas.

### 6.7 Navegación y pantallas

```
Primera visita ──► Bienvenida (¿cuánto sabes?) ──► Sesión guiada o prueba de nivel ──► Hoy

Barra principal (3 pestañas + perfil):
┌─────────┬─────────────┬─────────┐
│  Hoy    │  Atlas      │  Jugar  │   (Perfil/ajustes: icono en la cabecera)
└─────────┴─────────────┴─────────┘

Hoy
 ├─ Reto diario ─► Partida ─► Resultado + compartir
 └─ Repaso (N pendientes) ─► Sesión mezclada ─► Resumen («3 países suben a Sabido»)

Atlas
 ├─ Mapa de dominio (colores por nivel; selector de habilidad: ubicación/bandera/capital/forma)
 ├─ Región ─► progreso de la región ─► Siguiente sesión guiada
 └─ Ficha de país (lo que sabes de él; incorpora Explore)

Jugar
 ├─ Modo (Locate · Place · Banderas · Capitales)
 ├─ Región/set y formato
 └─ Partida ─► Resultados (récord) ─► Repetir / Retar a un amigo

Perfil
 ├─ Estadísticas y récords
 ├─ Copia de seguridad (exportar/importar progreso)
 └─ Ajustes (idioma, sonido, accesibilidad)
```

[I] **Explore deja de ser un modo y pasa a ser el Atlas**: el mismo mapa, ahora con tu progreso encima. Las pantallas de partida y de resultados actuales se reutilizan.

### 6.8 Ampliación futura (continentes, ciudades, regiones)

- **El contenido es datos, la mecánica es código.** Para añadir un continente hacen falta:
  1. geometrías del pipeline;
  2. GameSets;
  3. agrupaciones didácticas;
  4. banderas y capitales.

  No hay que escribir lecciones.

- **El elemento de dominio no debe suponer «país».** Para ciudades o regiones administrativas, el identificador del elemento debería ser `(entidad, habilidad)`, con entidad = país ISO-3 hoy y otros identificadores mañana.

  Es la única previsión que vale la pena tener en cuenta desde el principio, porque cambiarla después obliga a migrar el progreso guardado. No requiere ningún sistema genérico ahora: basta con no codificar el identificador como si siempre fuera ISO-3.

- **Atlas por continente:** una pestaña por continente o un mapa mundial con zoom. Se decidirá cuando exista el segundo continente.

### 6.9 Persistencia local frente a backend

| Sistema                          | Local (MVP)                                            | Backend (futuro)                      |
| -------------------------------- | ------------------------------------------------------ | ------------------------------------- |
| Estado de dominio y planificador | Sí (unas decenas de KB)                                | Sincronización entre dispositivos     |
| Récords e historial resumido     | Sí                                                     | Clasificaciones globales              |
| Resultados del reto diario       | Sí                                                     | Clasificación diaria verificada       |
| Ajustes                          | Sí                                                     | —                                     |
| Retos a amigos                   | Por enlace (sin servidor)                              | Lista de amigos, notificaciones       |
| Perfil                           | Nombre local opcional                                  | Perfil público, avatar                |
| Compras                          | — (en iOS, StoreKit sin backend propio es posible) [I] | Validación de recibos multiplataforma |

**Riesgo técnico de persistencia [H, verificar antes de diseñar]:**

- Safari (web) borra el almacenamiento de un sitio tras 7 días de uso del navegador sin interacción con él (ITP). En Safari web, un aprendiz que vuelve a la semana y media podría perder su atlas.
- En la app iOS (Capacitor) el riesgo es distinto: el WebView puede liberar almacenamiento, y Capacitor ofrece almacenamiento nativo.
- Mitigaciones:
  - exportar e importar el progreso;
  - en iOS, un adaptador en `src/platform/` (el primer uso real que justifica esa carpeta).

---

## 7. Días 1, 2, 7 y 30: un principiante (Lucía, 16 años, de cero)

> Ilustrativo [H]; las cantidades dependen de los intervalos elegidos.

**Día 1 (8 min)**

1. Elige «Empiezo de cero». La sesión guiada 1 presenta los 5 países ancla.
2. Pasa a la sesión 2, Península Ibérica y Francia (con Portugal y Andorra).
3. Falla Andorra dos veces; vuelve a salir y la acierta.
4. Cierre: «8 de 46 países vistos, 5 sabidos». Juega el reto diario y saca 2/5. Lo comparte con su hermano, que saca 4/5.

**Día 2 (6 min)**

1. Hoy muestra «Repaso: 7 pendientes» y el reto diario.
2. En el repaso, Andorra sale primero: es un fallo reciente. La acierta y sube.
3. Hace la sesión guiada 3, Islas Británicas y Benelux.
4. El mapa ya tiene el oeste coloreado.
5. No se le dice nada sobre si ayer jugó o no.

**Día 7 (no jugó los días 5 y 6) (10 min)**

1. No hay mensaje de «perdiste tu racha».
2. El repaso es una sesión normal de 10 elementos con los vencidos repartidos.
3. Termina Centro de Europa. Desbloquea la capa **Capitales** de Europa occidental y hace su primera sesión de capitales.
4. Abre Jugar → Banderas por curiosidad y saca 6/10. Es su primer récord.
5. Estado: unos 20 países sabidos en ubicación y 2 regiones completas.

**Día 30**

1. Los 46 países están vistos; unos 35 dominados en ubicación y unos 15 capitales sabidas.
2. Los Balcanes occidentales aparecen desvaídos: «repasar».
3. Ha hecho «Europa completa» en Locate: 4 min 12 s, frente a 6 min 40 s en su primer intento. Es una mejora objetiva.
4. Su hermano le ha mandado un reto por enlace en Banderas.

**Riesgo visible:** en un mes ha agotado casi todo lo nuevo de Europa. Su motivo para seguir es el repaso, los récords y el diario, o un continente nuevo.

**Contraste: un experto (Marc, 34) el día 1.** Elige «Ponme a prueba», saca 9/10 y su atlas aparece con 30 países sabidos. Va directo a Jugar → Europa completa, marca 2 min 05 s y comparte el reto diario. Nunca ve una lección si no quiere.

---

## 8. MVP frente a futuras versiones

**MVP (S6 y siguientes), por dependencias:**

| #   | Funcionalidad                                                           | Depende de           | Por qué está en el MVP                         |
| --- | ----------------------------------------------------------------------- | -------------------- | ---------------------------------------------- |
| 1   | Persistencia local + exportar/importar                                  | —                    | Sin ella no hay nada por encima de la sesión   |
| 2   | Modelo de dominio por _(entidad, habilidad)_ alimentado por los 4 modos | 1                    | Pieza central de aprender, repasar y del Atlas |
| 3   | Récords personales (Clásico 10 por modo × set)                          | 1                    | El motivo del experto; barato                  |
| 4   | Reto diario con semilla por fecha + texto compartible                   | — (récord diario: 1) | Motivo diario no artificial, sin backend       |
| 5   | Pantalla Hoy + sesión de repaso                                         | 2                    | El motivo diario del aprendiz                  |
| 6   | Atlas: mapa de dominio + ficha de país (absorbe Explore)                | 2                    | Progreso visible                               |
| 7   | Bienvenida con tres niveles + prueba de nivel                           | 2                    | Onboarding para ambos perfiles                 |
| 8   | Sesiones guiadas por agrupaciones didácticas de Europa                  | 2, datos             | Aprender desde cero                            |
| 9   | Navegación de 3 pestañas                                                | 5, 6                 | Ordena lo anterior                             |

**Versión 1.1:**

- Europa completa / Contrarreloj.
- Hitos de región.
- Objetivo semanal flexible.
- Reto a un amigo con puntuación en el enlace.
- Estadísticas ampliadas con tendencia.
- Sonido y háptica.

**Versión 2:**

- **Un segundo continente.** Es la palanca de retención y comercial más fuerte y quizá condición para lanzar comercialmente.
- App iOS (Capacitor) con almacenamiento nativo.
- Respuesta escrita para capitales.

**Más adelante:**

- Cuentas y sincronización.
- Clasificaciones globales.
- Amigos.
- Perfil personalizable.
- Notificaciones opcionales.
- Game Center (existen plugins de Capacitor, pero hay que verificar su mantenimiento [V parcial]).
- Ciudades y regiones administrativas.
- FSRS.

**Descartado por principios:** rachas con pérdida, energía o vidas, cajas de botín, ligas por volumen y anuncios forzados.

---

## 9. Riesgos y supuestos que requieren validación

| #   | Supuesto o riesgo                                                                | Cómo validarlo (barato)                                                                                                                                        |
| --- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Un mismo producto puede servir a aprendices y expertos                           | 5–6 pruebas guiadas (3 de cada perfil) con un prototipo de la bienvenida y de Hoy                                                                              |
| 2   | El mapa de dominio motiva más que un XP                                          | Pregunta tras la prueba; observar si abren el Atlas sin que se les pida                                                                                        |
| 3   | La pregunta «¿cuánto sabes?» no intimida                                         | Pruebas de primera sesión cronometradas                                                                                                                        |
| 4   | Sin rachas, la gente vuelve                                                      | Medir regreso a 1 y 7 días con amigos y familia en la versión de prueba (sin analítica de terceros: preguntar o usar un registro local que el usuario exporta) |
| 5   | Europa basta para enganchar                                                      | Comprobar cuándo «se acaba» para los probadores                                                                                                                |
| 6   | Opción múltiple y clic en el mapa pueden alimentar un mismo dominio sin inflarlo | Simulación sobre datos propios antes de fijar reglas                                                                                                           |
| 7   | El progreso local no se pierde en Safari                                         | Verificar el comportamiento de ITP y del WebView de Capacitor                                                                                                  |
| 8   | Hay disposición a pagar sin anuncios                                             | Comparables (StudyGe lifetime [V]); prueba de precio más adelante                                                                                              |
| 9   | Público ≥ 14 años si hay datos personales o social (España)                      | Revisión legal antes de cualquier función social                                                                                                               |
| 10  | Sobrecarga: el híbrido crece sin control                                         | Respetar el MVP de §8; cada adición debe justificar a qué bucle sirve                                                                                          |

---

## 10. Preguntas estratégicas antes del diseño técnico

1. **Perfil principal.** Cuando aprendiz y experto choquen (qué ve uno al abrir la app por segunda vez), ¿a quién se le da la razón?
2. **Modelo:** ¿A, B o C? Y si es C, ¿aceptas el MVP estrecho de §8 (sin XP, sin perfiles, sin social)?
3. **Contenido para lanzar:** ¿un lanzamiento comercial solo con Europa, o el segundo continente es requisito?
4. **Monetización a largo plazo:** ¿gratis con desbloqueo permanente (por continente o completo), suscripción ligera (archivo de retos y sincronización, al estilo Worldle), pago único en iOS, o sin decidir aún? ¿Descartamos los anuncios?
5. **Habilidades en la ruta:** ¿primero la ubicación y luego capas opcionales (capital, bandera, forma), o las cuatro a la vez?
6. **Dominio de capitales:** ¿hará falta respuesta escrita para «Dominado», o bastan ambas direcciones con opción múltiple?
7. **Rachas:** ¿confirmamos «sin racha con pérdida» y probamos el objetivo semanal flexible?
8. **Reto diario:** ¿fecha local o UTC? ¿Se pueden jugar retos pasados (archivo)? ¿Qué mezcla de modos?
9. **Edad e idioma:** ¿público objetivo de 14 años en adelante? ¿Español primero, inglés a la vez (ya existe `names.en.json`)?
10. **Plataforma de validación:** ¿validamos el concepto en la web (con el riesgo de ITP de Safari) o esperamos a iOS?

---

## 11. Lo que este documento no decide

El modelo final, el diseño visual, las reglas exactas del dominio, los intervalos de repaso, la monetización y cualquier detalle de implementación. Todo ello queda para después del debate y, si procede, para una especificación de S6 y su plan.

---

## 12. Fuentes

### 12.1 Geografía

- GeoGuessr, qué es gratis: <https://www.geoguessr.com/free>
- GeoGuessr (Wikipedia), adquisición de Seterra en 2022: <https://en.wikipedia.org/wiki/GeoGuessr>
- Seterra: <https://www.seterra.com/>
- Seterra en speedrun.com: <https://www.speedrun.com/seterra/guides/l6205>
- StudyGe en el App Store: <https://apps.apple.com/us/app/studyge-world-geography-quiz/id1444539710> · reseñas: <https://apps.apple.com/us/app/studyge-world-geography-quiz/id1444539710?see-all=reviews&platform=ipad>
- Worldle, FAQ: <https://worldle.teuteuf.fr/faq>
- Alternativas gratuitas a GeoGuessr (fuente interesada, solo como señal del mercado): <https://www.worldguessr.com/compare-to-geoguessr>

### 12.2 Aprendizaje y juegos

- Duolingo, cartas a accionistas:
  - 1T 2025: <https://www.sec.gov/Archives/edgar/data/1562088/000156208825000098/q1fy25duolingo3-31x25share.htm>
  - 2T 2025: <https://investors.duolingo.com/static-files/0b55110c-2eb9-466d-8549-5459e0851290>
  - 3T 2025: <https://www.sec.gov/Archives/edgar/data/1562088/000162828025049514/q3fy25duolingo9-30x25share.htm>
  - 4T 2025: <https://investors.duolingo.com/static-files/961ce633-3cee-49d0-bd7a-2c63731d45fb>
  - 2T 2026: <https://investors.duolingo.com/static-files/3c8277ee-bc94-4f5d-9b77-0db3e46f88b8>
- Duolingo, energía: <https://duolingo.fandom.com/wiki/Energy> · crítica: <https://www.androidauthority.com/quitting-duolingo-energy-system-3599842/> · petición: <https://www.change.org/p/duolingo-hearts-not-energy>
- Duolingo, social y repaso:
  - Friend Streak: <https://blog.duolingo.com/friend-streak/>
  - Friends Quests: <https://blog.duolingo.com/friends-quests/>
  - Practice Hub: <https://blog.duolingo.com/guide-to-duolingo-practice-hub/>
- Duolingo, rachas (análisis de terceros; correlacional): <https://marishalakhiani.substack.com/p/breaking-down-duolingos-growth-model> · <https://taplytics.com/blog/how-duolingo-ran-an-experiment-on-their-streaks-feature>
- NYT Games (Wikipedia): <https://en.wikipedia.org/wiki/The_New_York_Times_Games> · archivo de Wordle: <https://techcrunch.com/2024/05/07/nyt-games-wordle-archive-access-1000-past-puzzles>
- Brawl Stars retira las cajas de botín: <https://gameworldobserver.com/2022/12/13/brawl-stars-loot-boxes-removed-supercell> · análisis: <https://www.deconstructoroffun.com/blog/why-removing-loot-boxes-in-brawlstars-failed>
- Anki y FSRS: <https://docs.ankiweb.net/faqs/what-spaced-repetition-algorithm> · <https://github.com/open-spaced-repetition/fsrs4anki>
- Chess.com, nuevos ratings de puzzles (2025): <https://www.chess.com/news/view/announcing-new-puzzles-rating-system>

### 12.3 Gamificación

- Sailer y Homner (2020), _The gamification of learning: a meta-analysis_: <https://doi.org/10.1007/s10648-019-09498-w>

### 12.4 Aprendizaje (práctica de recuperación y espaciado)

- Karpicke y Roediger (2007), intervalos de recuperación: <https://www.gwern.net/doc/psychology/spaced-repetition/2007-karpicke.pdf>
- Resumen de recuperación y espaciado (UBC): <https://applied-science-cisdev.sites.olt.ubc.ca/files/2018/06/retrieval-and-spacing.pdf>
- Cepeda et al. (2006, práctica distribuida), Rowland (2014) y Adesope et al. (2017, efecto del test) son referencias estándar citadas por las fuentes anteriores. No se revisaron directamente aquí.

### 12.5 Legal y plataforma

- LOPDGDD, edad de consentimiento a los 14 años: <https://linklaters.com/insights/blogs/digilinks/spain--new-law-implements-the-gdpr-and-so-much-more>
- Plugins de Game Center para Capacitor: <https://awesome.ecosyste.ms/projects/github.com%2Fopenforge%2Fcapacitor-game-connect>
