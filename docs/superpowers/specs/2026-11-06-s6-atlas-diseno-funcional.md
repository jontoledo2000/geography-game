# S6 — «Atlas»: diseño funcional

> Estado: **v2.1, aprobado** (2026-11-06). D1–D13 con los ajustes de §0.2; PD1–PD5 aprobadas (§13); correcciones técnicas A–D incorporadas en §11.4–11.5.1.
> Parte de: `2026-11-06-s6-investigacion-producto.md` (concepto C).
> Rama: `feat/s6-atlas` (desde `main` con S5 integrada). Corte 1: ver §12 y el plan `docs/superpowers/plans/2026-11-06-s6-atlas-corte-1.md`.

## 0. Decisiones

### 0.1 Principios (aprobados)

| #   | Decisión                                                                                                                                                                                                                                     |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1  | **Game-first, learning-powered.** Tres entradas: **Hoy** (una recomendación clara + desafío diario + repaso cuando toque), **Atlas** (conocimiento y regiones), **Jugar** (modos libres, retos, récords). Hoy **no** es una lista de tareas. |
| P2  | El onboarding prioriza al **principiante**; el avanzado accede directamente a partidas difíciles.                                                                                                                                            |
| P3  | **Registro unificado por entidad y habilidad**, alimentado por partidas libres y guiadas. Un acierto aislado ≠ dominio.                                                                                                                      |
| P4  | Sin perfiles públicos, amigos ni XP. Perfil **local** con estadísticas, récords y mapa de conocimientos.                                                                                                                                     |
| P5  | Retención por progreso real, repaso, desafío diario, récords y retos compartibles. Nada de monedas, cofres, energía ni rachas punitivas.                                                                                                     |
| P6  | **Europa** en el MVP; ampliable a continentes y otras entidades sin rediseñar la progresión.                                                                                                                                                 |
| P7  | No dar por hecho que `localStorage` conserva el progreso indefinidamente.                                                                                                                                                                    |

### 0.2 Ajustes de la revisión v1 → v2

| Tema   | Ajuste                                                                                                                                                                                                                     | Dónde      |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| D2     | «Dominado» exige evidencia en **días distintos**, también al experto; el experto llega a «Sabido» en su primera sesión. Los intervalos son **oportunidades de comprobación**, no un bloqueo fijo, y son **configurables**. | §6.2–6.4   |
| D3/D11 | El tiempo no baja el nivel. **Fallo ocasional ≠ fallo repetido** (se revisa la penalización de dos cajas). Se mantiene el límite de progreso por día, pero **se registran todas las respuestas**.                          | §6.3, §6.5 |
| D1     | Presentación breve **al ritmo del usuario** (sin tiempo fijo por país).                                                                                                                                                    | §3.2, §7.2 |
| D7     | Grupos verificados contra `europe-extended`; totales por habilidad **derivados del código**.                                                                                                                               | §7.3, §2   |
| D8     | Desafío diario **reproducible**: semilla, fecha, reglas y versión de contenido documentadas; solo el primer recorrido completo es oficial.                                                                                 | §9         |
| D9     | Registro de eventos con identificadores únicos, orden determinista, deduplicación, migraciones; **fusión no trivial**; tamaño medido.                                                                                      | §11.4–11.5 |
| D10    | `localStorage` + exportación/importación + avisos proporcionados; **nunca prometer conservación garantizada**.                                                                                                             | §11.3      |
| D13    | Validación con 5–6 personas en tres ejes separados: empezar, aprender, divertirse.                                                                                                                                         | §12.3      |

---

## 1. Tensiones y cómo se resuelven

1. **Game-first frente a principiante.** A quien no sabe dónde está Bélgica no se le pregunta dónde está Bélgica: se le presenta en el mapa y se le pregunta entre los países del grupo (**partida guiada**). «Game-first» = sin pantallas de lectura, no sin enseñar.
2. **Las partidas libres alimentan el dominio, pero un acierto no es dominio.** Solo la **primera respuesta del día** a cada elemento puede cambiar su estado; subir de caja exige un **hueco mínimo** desde la última subida; **Dominado** exige aciertos en ≥ 3 días distintos y variedad de formato (§6).
3. **Hoy con repaso, sin lista de tareas.** Una sola recomendación con frase humana y un botón; sin contadores de pendientes ni casillas.
4. **Variedad frente a coste.** Una sesión = un modo (el motor actual ya acepta una lista explícita de preguntas vía `createSession`); la variedad viene de que cada sesión y cada día cambian de modo. Sesiones mixtas, después.
5. **Dos almacenes en iOS.** Safari y la web instalada no comparten almacenamiento (§11.1): hay que poder **transferir** el progreso (exportar/importar) desde el corte 1.
6. **La habilidad `forma` no existe para todos.** RUS (`clipped`), VAT, MCO y SMR (`impractical`) no están en Place dentro de `europe-extended` (KAZ también, pero no pertenece a ese set). Todo porcentaje se calcula sobre el **conjunto elegible por habilidad**, obtenido de las mismas funciones que usan los modos (§2).

### 1.1 Tensiones nuevas detectadas en la revisión v2

7. **«Sabido en la primera sesión» frente a opción múltiple.** Con 4 opciones, el azar acierta el 25 %: un acierto aislado en Banderas o Capitales no basta para «Sabido». Consecuencia: el experto llega a «Sabido» el primer día en **ubicación** (Locate) y **forma** (Place), pero en banderas y capitales queda en «Aprendiendo» hasta el día siguiente. → **Decisión pendiente PD1** (§13).
8. **Calentamiento dentro de una sesión de grupo nuevo.** La práctica guiada usa Locate restringido al grupo (respuestas fuera del grupo = aviso), y un calentamiento con países de otros grupos necesitaría otra restricción en la misma partida. **Se elimina el calentamiento** de las sesiones de grupo nuevo; el repaso va en su propia sesión.
9. **Rellenar un repaso con elementos «que vencen mañana»** (v1) no aporta: un elemento visto hoy no puede subir hoy. Se sustituye por elementos **cuyo hueco mínimo ya se cumple** (§5.2).
10. **Tamaño del registro.** La estimación de v1 (≈ 0,6 MB/año) era **4 veces optimista** para un formato de un objeto por respuesta. Medido: ver §11.4. Con un formato compacto anidado el crecimiento es asumible, pero hace falta vigilancia de cuota desde el corte 1 y compactación más adelante.

---

## 2. Vocabulario funcional

- **Entidad:** algo geográfico que se aprende. Hoy, un país, identificado por su ISO-3 (`ESP`). Otras clases de entidad llevarán prefijo (`city:Q90`); un identificador sin prefijo es siempre un país.
- **Habilidad:** `location` (Locate), `shape` (Place), `flag` (Banderas, dos direcciones), `capital` (Capitales, dos direcciones).
- **Elemento:** _(entidad, habilidad)_. Unidad de progreso.
- **Conjunto elegible por habilidad** (para un GameSet): `location` = `resolveGameSet`; `shape` = `placeableIds`; `flag` = `flagsEligible`; `capital` = `capitalsEligible`. **Una sola función de `core`** (`skillPool`) los expone; ninguna pantalla mantiene totales a mano.

Totales actuales, **derivados ejecutando esas funciones sobre los datos del repo** (2026-11-06):

| GameSet                         | location | shape  | flag | capital | elementos |
| ------------------------------- | -------- | ------ | ---- | ------- | --------- |
| `europe-m49`                    | 44       | 40     | 44   | 44      | 172       |
| `europe-extended` (por defecto) | 46       | **42** | 46   | 46      | **180**   |
| `europe-with-transcontinental`  | 51       | 46     | 51   | 51      | 199       |

`shape` = 42 coincide con `docs/geo/place-countries.md` (S4). El «41 / 179» de la v1 era un error de cálculo manual: precisamente el motivo para derivarlos.

- **Nivel visible:** Nuevo → Aprendiendo → **Sabido** → **Dominado**, más un **marcador** independiente «para repasar».
- **Grupo didáctico:** 3–6 entidades que se presentan juntas (§7.3). Dato, como un GameSet.
- **Sesión guiada:** el sistema elige el contenido (grupo nuevo o repaso). **Partida libre:** el usuario elige modo, set y formato.

---

## 3. El primer minuto (D1: jugar ya, con salida para expertos)

### 3.1 Bienvenida

Mapa de Europa en gris, título, una línea («Aprende los países de Europa jugando»), botón **Empezar** y enlace secundario **«Ya sé geografía: ponme a prueba»**. Sin registro, permisos ni cookies. Solo aparece si no hay progreso guardado **y** no se ha abierto un enlace de partida (los enlaces compartidos van directos a su partida).

### 3.2 Principiante: «Empezar»

1. **Presentación del grupo «Anclas»** (España, Francia, Italia, Alemania, Reino Unido). Un país cada vez: se encuadra, se resalta y se muestra su nombre. **El usuario avanza a su ritmo**: botón «Siguiente», tocar el país o Enter. Botón «Saltar» siempre visible. No hay temporizador ni texto más allá del nombre.
2. **Práctica:** 5 preguntas de Locate restringidas al grupo. Tocar un país fuera del grupo muestra el aviso existente («no está en esta partida») y no cuenta como intento. Feedback y revelación como en Locate.
3. **Resumen de aprendizaje:** los 5 países teñidos en el mapa con nivel «Aprendiendo»: «Has empezado tu atlas. Mañana comprobaremos si los recuerdas». Botones: **Siguiente grupo** (principal) · **Ir a Hoy**.

Duración típica: 45–90 s según el ritmo de la presentación.

### 3.3 Experto: «Ya sé geografía»

Partida libre normal de Locate (set por defecto, 10 preguntas, reglas actuales). Los aciertos al primer intento de elementos nuevos entran directamente en **Sabido** (evidencia fuerte, §6.2). Resumen de partida con la línea de aprendizaje («9 países pasan a Sabido») y vuelta a Hoy, que le propondrá probar otra habilidad (§5.1).

---

## 4. La segunda apertura

### 4.1 Hoy: una recomendación

```
┌───────────────────────────────────────────┐
│  Recomendación (una)                      │
│  Frase humana + duración aproximada       │
│  [ Jugar ]                                │
├───────────────────────────────────────────┤
│  (corte 2) Desafío diario                 │
├───────────────────────────────────────────┤
│  Mi atlas →        Jugar libre →          │
└───────────────────────────────────────────┘
```

Sin números de pendientes, sin rojo, sin «0 de 3 tareas». Cuando no hay nada que repasar ni grupo nuevo, la recomendación es una partida libre.

### 4.2 Principiante (Lucía), día 2

**Estado** (8 nov): el día 1 hizo «Anclas» y «Atlántico» en sesión guiada (evidencia débil → todos en caja 1, vencen el 8). Falló al primer intento Alemania (tocó Polonia), Irlanda (Reino Unido) y Bélgica (Países Bajos); Luxemburgo quedó revelado.

**Hoy:** «Comprueba lo que viste ayer — 5 países, incluidos los que se te resistieron · 1 min».

**Sesión** (Locate, mapa completo, reglas normales → evidencia fuerte):

| #   | Elemento | Por qué está                                            | Respuesta           | Efecto (§6.3)                                                          |
| --- | -------- | ------------------------------------------------------- | ------------------- | ---------------------------------------------------------------------- |
| 1   | ESP      | calentamiento (acierto ayer)                            | ✓ 1.er intento      | caja 1 → 2: **Sabido**                                                 |
| 2   | LUX      | error reciente (revelado: va primero entre los errores) | ✗ toca BEL, luego ✓ | fallo **repetido** (ayer también falló): sigue en caja 1, vence mañana |
| 3   | BEL      | error reciente                                          | ✓                   | caja 1 → 2: **Sabido**                                                 |
| 4   | DEU      | error reciente                                          | ✓                   | caja 1 → 2: **Sabido**                                                 |
| 5   | IRL      | error reciente                                          | ✓                   | caja 1 → 2: **Sabido**                                                 |

**Resumen:** «4 países pasan a Sabido. Luxemburgo vuelve mañana (lo confundiste con Bélgica)». Botones: **Seguir: Centro de Europa** · **Ir a Hoy**.

Los otros 5 vencidos (FRA, ITA, GBR, PRT, NLD) quedan para el siguiente repaso.

### 4.3 Experto (Marc), día 2

**Estado** (8 nov): ayer, prueba de Locate 9/10 → 9 elementos `location` en caja 2 (Sabido), vencen el 10. Luego una partida libre de Banderas 7/10 → 7 elementos `flag` en caja 1 (Aprendiendo: evidencia media, §6.2), vencen el 8.

**Hoy** (regla 1 de §5.1: 7 vencidos ≥ 3): «Confirma las banderas de ayer — 5 banderas · 1 min». Si acierta, pasan a Sabido. Después, regla 3: «¿Cuántas capitales europeas sabes? 10 preguntas».

Marc nunca ve una sesión guiada si no la pide; la pestaña Jugar tiene todos los modos y sets desde el primer día.

---

## 5. Cómo se genera la sesión recomendada

### 5.1 Qué recomienda Hoy

Reglas en orden; gana la primera que se cumple. Umbrales en un objeto de configuración versionado (`TODAY_RULES`), no repartidos por el código.

| #   | Condición                                                                                       | Recomendación                                              | Tipo              |
| --- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ----------------- |
| 1   | ≥ 3 elementos vencidos o con error reciente **y** repasos recomendados hoy < 10                 | **Repaso** de 5 (§5.2)                                     | guiada (`review`) |
| 2   | Existe un siguiente grupo con elementos `location` nuevos **y** grupos nuevos empezados hoy < 2 | **Grupo nuevo** (§5.3)                                     | guiada (`guided`) |
| 3   | Hay una habilidad nunca jugada **y** el usuario tiene ≥ 10 elementos en Sabido o más            | **Probar habilidad**: partida libre de 10 de esa habilidad | libre             |
| 4   | _(corte 2)_ Existe un récord personal                                                           | **Batir récord**                                           | libre             |
| 5   | Siempre                                                                                         | **Partida rápida** de 10 en el modo menos jugado           | libre             |

**Precisión (tarea 6):** la regla 2 solo se aplica si el usuario ya sigue la ruta guiada (tiene alguna sesión `guided`) o tiene menos de `tryMinKnown` (10) elementos en Sabido o más; así el experto que empezó con «Ya sé geografía» no recibe grupos de principiante (§4.3). Tras la prueba «Ya sé geografía» (sesión libre de origen `welcome`) con al menos `placementMinKnown` (5) elementos en Sabido, el usuario se trata como experto: no se le proponen grupos (salvo que empiece la ruta guiada) y la regla 3 se aplica aunque tenga menos de 10. Un repaso solo se recomienda con ≥ 3 elementos **realmente vencidos o con error**; los adelantables solo completan huecos, y nunca se supera el máximo diario (el repaso se acorta). «Partida rápida» elige el modo con menos respuestas registradas (desempate: Locate, Banderas, Capitales, Place).

No hay un ajuste «soy principiante/experto»: la recomendación se deduce de los datos. El límite de 2 grupos nuevos al día evita presentar demasiado de golpe; desde Jugar se puede seguir jugando sin límite.

### 5.2 Repaso de cinco preguntas

**Entrada:** estado derivado de los elementos, fecha local de hoy, GameSet por defecto.

1. **Habilidad:** para cada habilidad, prioridad = `3 × errores recientes + vencidos`. Gana la mayor; empate → `location`, después `shape`, `capital`, `flag` (orden fijo, determinista).
2. **Candidatos**, en este orden, hasta 5:
   1. errores recientes (último resultado contado = fallo), los revelados primero;
   2. vencidos, por días de retraso descendente y luego caja ascendente;
   3. elementos **no vencidos cuyo hueco mínimo ya se cumple** (pueden subir), los más cercanos a vencer primero;
   4. si aún faltan, la sesión se queda corta (3–4 preguntas); nunca se rellena con nuevos sin presentar. Con menos de 3 candidatos no se recomienda repaso.
3. **Orden:** primero el candidato **sin error reciente** de caja más alta (calentamiento); después el resto en el orden de prioridad del paso 2 (errores: revelados y luego `later`; después vencidos); por último, si queda algún candidato sin error y de caja ≥ 2, se mueve al final (terminar con un acierto probable). Desempates siempre por identificador de entidad (determinista). Ejemplo de §4.2: ESP (calentamiento), LUX, BEL, DEU, IRL.
4. **Formato:** el modo de la habilidad con sus reglas normales y una lista explícita de preguntas; Locate y Place sobre el set completo; Banderas/Capitales en dirección `mix` con los distractores equilibrados de S5 sobre el set completo.

La generación es una función pura de (estado, fecha, contenido, semilla): mismo estado y semilla → misma sesión.

### 5.3 Grupo nuevo

1. **Presentación** de los N países del grupo (3–6), al ritmo del usuario, saltable.
2. **Práctica:** N preguntas de Locate restringidas al grupo, en orden aleatorio por semilla.

Sin calentamiento (tensión 8). Duración típica 1–3 min.

### 5.4 Límites para no generar deuda

- Hoy recomienda como máximo **10 repasos al día** (dos sesiones). Tras una ausencia, se ofrece un repaso normal; el resto se reparte en días siguientes. No existe «tienes 87 repasos».
- Las partidas libres pueden resolver vencidos sin límite (§6.6).

---

## 6. Cómo se adquiere y se pierde dominio

### 6.1 Qué se guarda y qué se deriva

Se guardan **todas** las respuestas (§11.4). El estado de cada elemento (caja, fechas, marcadores) se **deriva** con funciones puras de `core` aplicando las reglas de dominio vigentes. Cambiar una regla recalcula todo el atlas desde el registro.

### 6.2 Fuerza de la evidencia

| Formato                                                                               | Fuerza     | Motivo                                  |
| ------------------------------------------------------------------------------------- | ---------- | --------------------------------------- |
| Práctica de grupo nuevo (Locate restringido al grupo, país presentado segundos antes) | **débil**  | memoria inmediata, elección entre pocos |
| Banderas / Capitales (4 opciones)                                                     | **media**  | reconocimiento; el azar acierta el 25 % |
| Locate sobre un set completo (libre, repaso, prueba, diario)                          | **fuerte** | recuerdo sin opciones                   |
| Place                                                                                 | **fuerte** | recuerdo de forma y posición            |

La fuerza se deduce del modo y del contexto de la sesión, no se guarda.

### 6.3 Reglas (configurables, versionadas: `MASTERY_RULES`)

**Respuesta contada:** solo la **primera respuesta del día local** a cada elemento cambia su estado. Las demás se registran y alimentan estadísticas, pero no el nivel. Así se limita el progreso por día sin perder datos.

**Resultado de una pregunta:** `first` (acierto al primer intento) · `later` (acierto en un intento posterior) · `revealed` (nunca acertada). `later` y `revealed` son **fallos** a efectos de dominio.

**Parámetros por defecto** (todos en `MASTERY_RULES`, con `version`):

| Caja | Intervalo hasta la próxima comprobación recomendada | Hueco mínimo para **entrar** en esta caja desde la anterior |
| ---- | --------------------------------------------------- | ----------------------------------------------------------- |
| 1    | 1 día                                               | —                                                           |
| 2    | 3 días                                              | 1 día (otro día)                                            |
| 3    | 7 días                                              | 2 días                                                      |
| 4    | 16 días                                             | 4 días                                                      |
| 5    | 35 días (luego ×2, máx. 120)                        | 8 días                                                      |

- El **intervalo** marca cuándo se _recomienda_ comprobar (cuándo vence). No bloquea nada.
- El **hueco mínimo** es la única restricción: subir exige que haya pasado al menos ese tiempo desde la última subida. Es lo que garantiza «días distintos» (D2) sin imponer los intervalos completos.

**Elemento nuevo** (primera respuesta contada):

| Resultado | Fuerza        | Efecto                 |
| --------- | ------------- | ---------------------- |
| `first`   | fuerte        | **caja 2 (Sabido)**    |
| `first`   | media o débil | caja 1                 |
| fallo     | cualquiera    | caja 1, error reciente |

**Elemento existente:**

| Resultado | Situación                                                           | Efecto                                                            |
| --------- | ------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `first`   | tenía **«por comprobar»** (fallo ocasional previo)                  | se quita la marca; la caja **se mantiene**; vuelve a su intervalo |
| `first`   | hueco mínimo cumplido y fuerza ≠ débil                              | **caja + 1** (máx. 5)                                             |
| `first`   | hueco no cumplido, o fuerza débil y caja ≥ 1                        | sin cambio                                                        |
| fallo     | **ocasional** (caja ≥ 2): el resultado contado anterior fue `first` | la caja **se mantiene**; marca «por comprobar»; vence mañana      |
| fallo     | **repetido**: el resultado contado anterior también fue fallo       | **caja − 2** (mín. 1); sigue «por comprobar»; vence mañana        |

En caja 1 un fallo, ocasional o repetido, deja el elemento en caja 1, vence mañana y queda como error reciente, **sin** marca «por comprobar» (no hay nivel que proteger). Si un fallo repetido deja la caja en 1, la marca se retira por el mismo motivo. Así, un elemento Aprendiendo que se falla y al día siguiente se acierta sube a Sabido normalmente (ejemplo de §4.2: BEL).

La **última subida** de un elemento nuevo es el día de su primera respuesta contada (la entrada en caja 1 o 2 cuenta como subida a efectos del hueco mínimo).

**Nivel visible:**

| Nivel        | Condición                                                                                                                                                                                                  |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nuevo        | sin respuestas contadas                                                                                                                                                                                    |
| Aprendiendo  | caja 1                                                                                                                                                                                                     |
| **Sabido**   | caja 2–3, o caja ≥ 4 sin variedad                                                                                                                                                                          |
| **Dominado** | caja ≥ 4 **y** variedad: `location` acertada (`first`) alguna vez con evidencia fuerte; `flag`/`capital` acertadas (`first`) en **ambas direcciones**; `shape`: siempre cumple (Place es su único formato) |

**Precisiones (revisión de la tarea 4):** la variedad que exige «Dominado» solo se acumula con respuestas **contadas** (las demás del día no cambian el nivel); la evidencia **débil** no quita la marca «por comprobar»; las respuestas de Banderas y Capitales siempre llevan dirección.

**Marcador «para repasar»** (no cambia el nivel): el elemento está «por comprobar» **o** su vencimiento se ha superado en más de la mitad de su intervalo.

### 6.4 Trayectorias con los valores por defecto

| Perfil                      | Camino más rápido posible                                                                  | Camino recomendado (siguiendo Hoy) |
| --------------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------- |
| Principiante (todo `first`) | día 1 caja 1 (guiada) → día 2 caja 2 **Sabido** → día 4 caja 3 → día 8 caja 4 **Dominado** | día 1 → 2 → 5 → 12                 |
| Experto (todo `first`)      | día 0 caja 2 **Sabido** (prueba) → día 2 caja 3 → día 6 caja 4 **Dominado**                | día 0 → 3 → 10                     |

Dominar exige **tres o cuatro días distintos** con aciertos separados por huecos crecientes. Los ≈ 10 días de la v1 eran el camino recomendado, no un mínimo; el mínimo (6 días para el experto) depende de `MASTERY_RULES` y se calibrará con la validación.

### 6.5 Fallo ocasional frente a repetido (ejemplos)

- **Dominado (caja 4), un despiste:** baja a «Dominado · para repasar», vence mañana. Si mañana acierta, vuelve a Dominado limpio. **No pierde nivel por un error aislado.**
- **Dominado (caja 4), falla hoy y mañana:** caja 2 → **Sabido** · para repasar.
- **Sabido (caja 2), falla dos días seguidos:** caja 1 → **Aprendiendo**.
- **Falla, acierta, falla:** el segundo fallo es ocasional otra vez (el anterior contado fue `first`): no baja.

### 6.6 Las partidas libres cuentan

Cada pregunta de una partida libre (o del diario) es una respuesta más: primera del día → contada con su fuerza. El experto que solo juega en libre rellena el atlas al ritmo de los huecos mínimos.

### 6.7 El tiempo no baja el nivel (D3)

Solo el fallo baja el nivel. El tiempo activa el marcador «para repasar». Degradar por ausencia sería adivinar y castigar no abrir la app (P5).

### 6.8 Conocimiento, retención y actividad

| Medida       | Qué es                                                                                    | Dónde                                        |
| ------------ | ----------------------------------------------------------------------------------------- | -------------------------------------------- |
| Conocimiento | elementos por nivel y habilidad                                                           | Atlas, resúmenes, Perfil (corte 2)           |
| Retención    | % de respuestas **contadas** a elementos **vencidos** que fueron `first`, últimos 30 días | Perfil (corte 2) y análisis de la validación |
| Actividad    | preguntas respondidas, días jugados en el mes                                             | Perfil, en pequeño; nunca como logro         |

No existe ningún número que suba solo por jugar.

### 6.9 Confusiones

Cada pregunta registra las respuestas erróneas (`wrongAnswers` ya existe en la sesión). Corte 1: una línea en el resumen («Lo confundiste con Bélgica»). Después: «Tus confusiones» y repasos por pares.

---

## 7. Sesión guiada frente a partida libre

|                           | Sesión guiada (`guided` / `review`)                                   | Partida libre (`free`)                                  |
| ------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------- |
| Contenido                 | elegido por el sistema                                                | elegido por el usuario                                  |
| Introduce contenido nuevo | sí (`guided`), con presentación                                       | no, pero un acierto en algo nuevo cuenta                |
| Ayudas                    | `guided`: restringido al grupo, sin tiempo. `review`: reglas normales | reglas normales                                         |
| Longitud                  | 3–6                                                                   | 10 (Clásico)                                            |
| Puntos y récord           | no se muestran                                                        | sí (récord en corte 2)                                  |
| Resumen                   | **de aprendizaje**: qué subió, qué vuelve, confusiones                | **de juego** (el actual) + **una línea de aprendizaje** |
| Compartible               | no                                                                    | sí (enlace con semilla, como ahora)                     |
| Cuenta para el dominio    | `guided`: débil · `review`: según modo                                | según modo                                              |

Mismo motor y mismas pantallas de partida, con una lista explícita de preguntas.

### 7.1 Orden de habilidades en la ruta guiada (D6)

Primero `location`. Cuando todos los países de un grupo están en Sabido en ubicación, Hoy podrá proponer la capa de capitales o banderas del grupo (**corte 2**). `shape` queda como reto libre. La partida libre nunca se bloquea.

### 7.2 La presentación no es una lección

Un momento de juego por país, al ritmo del usuario: encuadre, resalte y nombre. Sin texto explicativo. La ficha del país (corte 2) podrá contar más.

### 7.3 Grupos didácticos de Europa (aprobados provisionalmente)

| #   | Grupo                                    | Países                       |
| --- | ---------------------------------------- | ---------------------------- |
| 1   | Anclas                                   | ESP, FRA, ITA, DEU, GBR      |
| 2   | Atlántico                                | PRT, IRL, BEL, NLD, LUX      |
| 3   | Centro                                   | POL, CZE, SVK, AUT, CHE, HUN |
| 4   | Nórdicos                                 | NOR, SWE, FIN, DNK, ISL      |
| 5   | Este                                     | RUS, UKR, BLR, ROU, MDA      |
| 6   | Bálticos                                 | EST, LVA, LTU                |
| 7   | Balcanes occidentales                    | SVN, HRV, BIH, SRB, MNE      |
| 8   | Balcanes del sur y Mediterráneo oriental | ALB, MKD, XKX, GRC, BGR, CYP |
| 9   | Microestados                             | AND, MCO, SMR, VAT, LIE, MLT |

**Verificación (2026-11-06, script sobre `src/data/gameSets.ts`):** 46 entradas, 0 duplicados, 0 omisiones, 0 sobrantes respecto a `europe-extended`. En el corte 1 esta verificación pasa a ser un **test** (partición exacta del GameSet asociado), y los grupos se documentan en `docs/geo/grupos-didacticos.md`. Cada lista de grupos declara a qué GameSet corresponde; otros continentes añadirán sus propias listas.

---

## 8. Atlas

### 8.1 Corte 1 (mínimo)

El explorador actual con el mapa coloreado por el nivel de **ubicación** de cada país y una leyenda con los totales por nivel, calculados a partir de `skillPool` (p. ej. «Ubicación: 4 sabidos · 6 aprendiendo · 36 nuevos» de 46). Marcador «para repasar» con contorno discontinuo además de color (no depender solo del color). Seleccionar un país sigue mostrando su nombre como hoy.

### 8.2 Corte 2

Selector de habilidad (ubicación, banderas, capitales, forma), ficha de país con las cuatro habilidades y su estado («Bandera: Sabido · se comprobará el 12 nov»; «Forma: no disponible para este país»), lista de regiones con «Practicar»/«Empezar», hitos de región.

---

## 9. Desafío diario (D8, corte 2; definición cerrada ahora)

| Aspecto               | Regla                                                                                                                                                                                            |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Identificador         | `dailyId` = fecha local del dispositivo `YYYY-MM-DD`                                                                                                                                             |
| Número visible        | `#N` = días desde la fecha de lanzamiento (`DAILY_EPOCH`) + 1                                                                                                                                    |
| Modo                  | rotación por **día de la semana** de la fecha: lun Locate · mar Banderas · mié Capitales · jue Place · vie Locate · sáb Banderas · dom Capitales                                                 |
| Set                   | `europe-extended` (fijado en `DAILY_RULES`, no el set por defecto del momento)                                                                                                                   |
| Semilla               | `fnv1a32("geo-daily                                                                                                                                                                              | " + DAILY_RULES.version + " | " + dailyId)`, función pura de `core` |
| Preguntas             | generador del modo con la semilla y `questionsPerGame = 5`; dirección `mix` en Banderas/Capitales                                                                                                |
| Versión de contenido  | `contentVersion` = huella de: ids del set + versión de la fuente de geometrías + versiones de los datos de banderas y capitales + versión de reglas del modo                                     |
| Resultado oficial     | el **primer recorrido completo** (5 respuestas). Un recorrido abandonado no es oficial ni bloquea empezar de nuevo                                                                               |
| Prácticas             | después del oficial, se puede repetir; se registra como `daily-practice` y no modifica el oficial                                                                                                |
| Registro del oficial  | `{ dailyId, dailyVersion, contentVersion, mode, seed, questions (ids y, en opción múltiple, tipo y opciones), results, completedAt }`: se puede **revisar** igual aunque el juego cambie después |
| Dominio               | las respuestas cuentan como partida libre (primera del día)                                                                                                                                      |
| Compartir             | texto con casillas sin respuestas + enlace `?daily=YYYY-MM-DD`                                                                                                                                   |
| Enlace de otro día    | abre el diario de hoy con aviso (no hay archivo)                                                                                                                                                 |
| Evolución             | cambiar el generador, el set o las reglas obliga a subir `DAILY_RULES.version`; la tabla de versiones se documenta en `docs/`                                                                    |
| Antitrampas / ranking | no                                                                                                                                                                                               |

---

## 10. Pantallas y navegación

### 10.1 Corte 1

```
Primera apertura (sin progreso, sin enlace)
  Bienvenida ─┬─ Empezar ──────────► Presentación → Práctica → Resumen de aprendizaje ─► Hoy
              └─ Ya sé geografía ──► Partida Locate (libre) → Resultados ─────────────► Hoy

Hoy (pantalla de inicio cuando hay progreso)
  ├─ Recomendación ─► (Presentación) → Partida → Resumen de aprendizaje → Hoy
  ├─ Mi atlas ─► Atlas mínimo
  ├─ Jugar libre ─► Jugar (pantalla de inicio actual) ─► Configuración ─► Partida ─► Resultados (+ línea de aprendizaje)
  └─ Copia de seguridad ─► Datos (exportar / importar / estado del guardado)
```

Los enlaces `?mode=…&set=…&seed=…` siguen abriendo su partida directamente. Sin barra de pestañas (corte 2).

### 10.2 Corte 2

Pestañas Hoy · Atlas · Jugar (abajo en móvil, ≥ 44 px), Perfil local, desafío diario, récords, Atlas completo.

---

## 11. Persistencia

### 11.1 Comportamiento de las plataformas

| Contexto                        | Comportamiento                                                                                                                                                                                                      | Fuente                                                                                |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Safari (pestaña), iOS/macOS     | Borra **todo** el almacenamiento escribible por script de un sitio (localStorage, IndexedDB, SessionStorage, Service Worker) **tras 7 días de uso de Safari sin interacción** con él (Safari 13.1 / iOS 13.4, 2020) | [V] WebKit, _Full Third-Party Cookie Blocking and More_                               |
| Web en pantalla de inicio (iOS) | «No forma parte de Safari»: contador propio de días de uso; WebKit no espera que se borren sus datos y lo considera un bug si ocurre                                                                                | [V] mismo artículo                                                                    |
| Safari ↔ web instalada          | **No comparten almacenamiento**                                                                                                                                                                                     | [V parcial] varias fuentes comunitarias coincidentes; sin documento oficial reciente  |
| Cuotas (Safari 17+)             | por origen hasta 60 % del disco (navegadores y webs instaladas), 15 % otras apps                                                                                                                                    | [V] WebKit, _Updates to Storage Policy_ (2023)                                        |
| Desalojo                        | por cuota, presión de almacenamiento o inactividad (ITP); LRU por origen; los orígenes persistentes «pueden» excluirse                                                                                              | [V] ídem                                                                              |
| `navigator.storage.persist()`   | Safari 17+; concedido por heurísticas («p. ej. si se abre como web de pantalla de inicio»)                                                                                                                          | [V] ídem                                                                              |
| Capacitor (WKWebView)           | el sistema puede borrar `localStorage`; recomiendan Preferences o SQLite                                                                                                                                            | [V] documentación de Capacitor                                                        |
| Límite propio de `localStorage` | en torno a 5 MB por origen en los navegadores principales; la unidad (caracteres o bytes UTF-16) varía                                                                                                              | [I] no reverificado; se trata como desconocido y se presupuesta prudentemente (§11.4) |

### 11.2 Consecuencias

- El principiante que usa Safari sin instalar y no abre la app en una semana de uso de Safari **puede perder su atlas**.
- Quien instala la web empieza vacío salvo que importe su copia.
- Incluso con `persist()` concedido, WebKit solo dice que el origen _puede_ quedar excluido del desalojo: **no hay garantía**.

### 11.3 Propuesta para el MVP web (D10)

1. Documento de progreso versionado en `localStorage` a través de un adaptador en `src/platform/` (corte 1).
2. Exportar a archivo `.json` e importar con **fusión** (corte 1). Pantalla «Datos» con el estado: «Tu progreso se guarda en este navegador. Los navegadores pueden borrarlo; haz una copia de vez en cuando».
3. Fallos de escritura (cuota llena, almacenamiento bloqueado, navegación privada): la app sigue funcionando con el progreso en memoria y muestra un aviso persistente «El progreso no se está guardando» con acceso a exportar (corte 1).
4. `persist()` tras la primera sesión completada, sin cambiar el texto del aviso aunque devuelva `true` (corte 2). La interfaz **nunca** dice «guardado para siempre» ni «protegido».
5. Avisos proporcionados (corte 2): Safari sin instalar + ≥ 10 elementos Sabidos → un aviso único sugiriendo instalar o exportar; web instalada con progreso vacío → «¿Tienes progreso en Safari? Impórtalo».

### 11.4 Registro de respuestas (D9)

**Documento de progreso v1:**

```
{
  schema: 1,
  sessions: [SessionRecord, ...]
}

SessionRecord = {
  i: "3kq9z0d1x7a2mf",              // 14 caracteres base36 de 2 × 32 bits aleatorios (crypto): único sin contador compartido
  t: 1762444800123,                 // inicio (ms UTC)
  z: -60,                           // getTimezoneOffset() al empezar: fija el día local
  m: "flags",                       // modo
  g: "europe-extended",             // GameSet (o "group:<id>" en `guided`)
  s: "a1b2c3d",                     // semilla (base36)
  v: 1,                             // versión de reglas del modo
  x: "free",                        // contexto: guided | review | free | daily | daily-practice
  o: "play",                        // origen: welcome | today | play | link (análisis de la validación)
  a: [ ["DEU", 0, 0, 1], ["POL", 1, ["BEL"], 0], ... ]
}
// respuesta = [entidad, resultado 0 first | 1 later | 2 revealed, erróneas o 0, dirección 0|1 si aplica]
```

- **Identificadores (corrección A):** cada sesión recibe un id aleatorio de ~64 bits generado al **empezar** la partida (en el manejador del evento, nunca durante el render). No hay contador compartido ni `deviceId`: dos pestañas que parten del mismo documento no generan el mismo id salvo una colisión aleatoria despreciable. Una copia de conflicto (§11.5) lleva el sufijo `-c<huella>`.
- **Idempotencia (corrección C):** una respuesta es única por `(i, índice)`. Registrar es **sustituir la lista de respuestas de la sesión por la más larga compatible** (`upsertSession`): repetir la misma llamada no cambia nada; una llamada tardía con menos respuestas (prefijo) se ignora; una sesión se crea solo con su primera respuesta (abrir y cerrar una partida sin responder no deja rastro). Renders repetidos, callbacks duplicados o el modo estricto de React no pueden duplicar respuestas. **Reiniciar** una partida crea una sesión nueva con id nuevo; **no hay reanudación**: una partida abandonada conserva lo respondido.
- **Orden determinista:** sesiones por `(t, i)`; respuestas por índice. El día local de todas las respuestas de una sesión es el de su inicio (`t`, `z`): una sesión que cruza medianoche cuenta en el día en que empezó.
- **Validación y límites (corrección D):** comprobación estructural con funciones de tipo propias (sin dependencias):

  | Límite                              | Valor                                                                |
  | ----------------------------------- | -------------------------------------------------------------------- |
  | Texto total (antes de `JSON.parse`) | ≤ 5 000 000 caracteres                                               |
  | Sesiones                            | ≤ 100 000                                                            |
  | Respuestas por sesión               | ≤ 500                                                                |
  | Respuestas erróneas por respuesta   | ≤ 10                                                                 |
  | `i`                                 | `^[0-9a-z]{6,32}(-c[0-9a-z]{1,8})?$`                                 |
  | Entidad                             | `^[A-Z]{3}$` (país) o `^[a-z]{2,16}:[A-Za-z0-9_-]{1,40}$`            |
  | Respuesta errónea                   | ≤ 64 caracteres, `^[A-Za-z0-9:_-]+$`                                 |
  | `t`                                 | entero entre 2017-01-01 y 2100-01-01                                 |
  | `z`                                 | entero entre −840 y 840                                              |
  | `s` · `v` · `g`                     | `^[0-9a-z]{1,7}$` · entero 1–1000 · ≤ 64 caracteres `^[a-z0-9:_-]+$` |
  | `m`, `x`, `o`; claves               | sus uniones de literales; claves desconocidas → inválido             |

  Un documento que no cumple **no se carga ni se fusiona** y el progreso existente no se toca. Un documento ilegible en el propio almacén **no se sobrescribe**: se conserva bajo otra clave.

- **Migraciones:** `schema` entero. Un `schema` mayor que el que entiende la app → solo lectura (no se escribe) y la importación se rechaza. La primera migración real (`v1 → v2`, función pura en `core`) se escribirá cuando exista el esquema 2; no se crea una cadena vacía por anticipado.

**Tamaño medido** (2026-11-06, simulación con identificadores y proporciones de fallos realistas):

| Formato                                     | Tamaño                                                                                      |
| ------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Un objeto JSON por respuesta, claves largas | 105–110 caracteres/respuesta (+ 135 por sesión) → 2,25 M caracteres/año a 50 respuestas/día |
| **Anidado compacto (propuesto)**            | sesión de 10 respuestas ≈ 270 caracteres → **≈ 27 caracteres/respuesta**                    |

| Uso                | 1 año       | 3 años | 5 años |
| ------------------ | ----------- | ------ | ------ |
| 20 respuestas/día  | 0,20 M car. | 0,59 M | 0,99 M |
| 50 respuestas/día  | 0,50 M      | 1,49 M | 2,48 M |
| 100 respuestas/día | 0,99 M      | 2,97 M | 4,95 M |

Presupuesto prudente: **2,5 M caracteres** (por si el límite de ~5 MB se mide en bytes UTF-16). Un usuario muy intenso (100/día) lo alcanzaría en ~2,5 años; uno habitual (20–50/día), en 5–12 años. Corte 1: medir el tamaño en cada escritura y avisar al pasar del 70 %. Más adelante: compactación. El test de Task 2 mide el tamaño real con el formato implementado.

### 11.5 Fusión: garantías y conflictos (corrección B)

`mergeProgress(a, b)` une las sesiones por `i`. Para cada `i` presente en ambos lados:

| Caso                                                             | Resultado                                                                                                                                                         |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Idénticas                                                        | una                                                                                                                                                               |
| Mismos metadatos y una lista de respuestas es prefijo de la otra | la más larga                                                                                                                                                      |
| **Conflicto real** (metadatos distintos o listas que divergen)   | **se conservan las dos**: la de serialización canónica menor mantiene `i`; la otra pasa a `i + "-c" + fnv1a32(serialización)` en base36. Se informa en el resumen |

**Garantías** (todas con tests): ninguna respuesta de `a` o de `b` desaparece del resultado; idempotente (`merge(merge(a, b), b) = merge(a, b)`); conmutativa y asociativa sobre el conjunto de sesiones, también con conflictos (quién conserva `i` depende solo del contenido); determinista (salida ordenada por `(t, i)`).

**Lo que no garantiza:**

- Una copia de conflicto puede **duplicar respuestas**: la derivación cuenta solo la primera respuesta del día por elemento (efecto mínimo en el nivel), pero las estadísticas de actividad pueden contar de más. Los conflictos solo aparecen por corrupción o edición manual; los ids aleatorios evitan los accidentales.
- **Cambios retroactivos:** si dos dispositivos respondieron al mismo elemento el mismo día, tras fusionar cuenta el más temprano por `(t, i)`; una subida puede desaparecer. Determinista y aceptado; la importación muestra el antes y el después.
- **Relojes desajustados:** el orden por `t` puede no reflejar la realidad.

| Otros casos                               | Regla                                                                                                                              |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Versiones de esquema                      | el importado de versión superior se rechaza                                                                                        |
| Resultados oficiales del diario (corte 2) | gana el `completedAt` más temprano                                                                                                 |
| Récords (corte 2)                         | máximo                                                                                                                             |
| Borrar progreso                           | **no existe en el MVP**: un borrado se «resucitaría» al importar una copia antigua; requerirá un identificador de época del perfil |

### 11.5.2 Fechas futuras y relojes incorrectos (publicación de prueba)

- **Política:** las respuestas guardadas nunca se modifican. Al derivar el dominio, una sesión cuyo día local es posterior a hoy **no cuenta hasta que llega ese día**; entonces cuenta en su día real (recuperación automática). Así una fecha que aún no ha llegado (reloj adelantado, archivo editado a mano) no puede sacar un país de sus repasos ni borrar fallos reales. (Contarla «como de hoy», la primera versión, desplazaba el bloqueo y anulaba cada noche los fallos reales: descartado tras la revisión independiente.) Coste: las respuestas dadas con el reloj adelantado no cuentan hasta su fecha.
- **Importación:** el mensaje indica cuántas partidas del archivo tienen fecha futura. Las fechas fuera de 2017–2100 siguen rechazando el archivo entero.
- **Confirmación:** la importación dice por separado que el archivo es válido, que los datos se han fusionado y si el progreso se ha **guardado**. Si el guardado falla, lo guardado no cambia y los datos fusionados se quedan en la pestaña (son un superconjunto: no se pierde nada).

### 11.5.1 Varias pestañas (corrección A)

`localStorage` no ofrece transacciones: la secuencia leer → fusionar → escribir **no es atómica** entre pestañas y este diseño **no afirma** evitar todas las pérdidas.

Solución mínima del MVP:

1. **Guardar** en un único bloque síncrono (sin `await`): leer la clave, fusionar lo guardado con el documento en memoria y escribir. La ventana de carrera queda reducida a ese bloque.
2. **Escuchar** el evento `storage` de otras pestañas: fusionar el documento externo en memoria y, si en memoria hay sesiones que faltan en lo guardado (la otra pestaña las pisó en una carrera), **volver a guardar** (reparación).
3. **Avisar** al detectar otra pestaña escribiendo: «La app está abierta en otra pestaña; el progreso se combina».

**Limitación:** si dos pestañas escriben dentro de la misma ventana y la pestaña cuyo trabajo quedó pisado **se cierra antes** de recibir el evento o de volver a guardar, sus últimas respuestas se pierden. Tests: escritura intercalada simulada, reparación por evento y conservación de ambas sesiones. **Web Locks** (`navigator.locks`, Safari ≥ 15.4) haría atómica la secuencia; se descarta en el corte 1 para mantener el guardado síncrono y queda como mejora si la validación muestra uso con varias pestañas.

### 11.6 Futuro

| Fase            | Mecanismo                                                                                    | Backend                          |
| --------------- | -------------------------------------------------------------------------------------------- | -------------------------------- |
| MVP web         | `localStorage` + exportar/importar                                                           | no                               |
| App iOS         | almacenamiento nativo (Preferences/archivo/SQLite) + exportar/importar                       | no                               |
| iOS, después    | iCloud clave-valor (≤ 1 MB) [I, verificar]                                                   | no propio (plugin = dependencia) |
| Multiplataforma | código de recuperación anónimo; servidor guarda el registro; luego inicio de sesión opcional | sí, mínimo                       |

La fusión de §11.5 es la base de cualquier sincronización: los problemas listados no desaparecen con un servidor.

---

## 12. MVP vertical

### 12.1 Corte 1: alcance definitivo

**Recorrido:** jugar → aprender → guardar → volver → repasar.

Dentro:

1. Documento de progreso v1, validación, migraciones, fusión (`core`) + adaptador `localStorage` (`platform`) + exportar/importar + pantalla Datos + manejo de fallos de escritura y aviso de tamaño.
2. Registro de todas las respuestas de **los cuatro modos** (libres) y de las sesiones guiadas y de repaso, con contexto y origen.
3. `MASTERY_RULES` y derivación del estado y del nivel por elemento (§6), con `skillPool` como única fuente de totales.
4. Grupos didácticos de Europa (datos + test de partición + `docs/geo/grupos-didacticos.md`).
5. `TODAY_RULES` y generadores puros: recomendación de Hoy (reglas 1, 2, 3, 5), repaso de 5, grupo nuevo.
6. Partidas con **lista explícita de preguntas** en los cuatro modos (sin cambiar las partidas por semilla existentes) y Locate restringido al grupo.
7. Presentación de grupo (al ritmo del usuario, saltable).
8. Resumen de aprendizaje (sesiones guiadas y de repaso) y línea de aprendizaje en los resultados de partidas libres.
9. Bienvenida (Empezar / Ya sé geografía), Hoy, Atlas mínimo (ubicación).

Fuera (corte 2 o después): desafío diario, récords, Perfil, pestañas, Atlas completo y ficha, capas guiadas de capitales/banderas, `persist()` y avisos de instalación, hitos, formatos arcade, sesiones mixtas, repetición dentro de la sesión, retos con puntuación, compactación del registro.

### 12.2 Criterios de aceptación del corte 1

| #   | Criterio                                                                                                                                                                                                                                                        | Cómo se verifica                      |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| A1  | Primera apertura sin progreso ni enlace → Bienvenida; con enlace de partida → la partida, sin Bienvenida                                                                                                                                                        | navegador                             |
| A2  | «Empezar» → presentación de Anclas, que avanza solo por acción del usuario (Siguiente, tocar el país, Enter) y se puede saltar; después 5 preguntas de Locate en las que tocar fuera del grupo no cuenta                                                        | navegador + script `browser:`         |
| A3  | Resumen de aprendizaje con los niveles resultantes y la confusión si la hubo; los países teñidos en el mapa                                                                                                                                                     | navegador                             |
| A4  | Recargar la página conserva el progreso; cada pregunta respondida de cualquier modo y contexto aparece una vez en el registro con resultado y respuestas erróneas                                                                                               | test de integración + navegador       |
| A5  | Abandonar una partida a mitad conserva las respuestas dadas                                                                                                                                                                                                     | test + navegador                      |
| A6  | Con un reloj simulado al día siguiente, Hoy recomienda el repaso según §5.1–5.2, y los efectos coinciden con las tablas de §6.3                                                                                                                                 | tests de `core` con fechas fijas      |
| A7  | «Ya sé geografía» → Locate libre de 10; los aciertos al primer intento de elementos nuevos quedan en Sabido                                                                                                                                                     | test + navegador                      |
| A8  | Las reglas de §6.3 están en un único `MASTERY_RULES` versionado; cambiar un intervalo o un hueco cambia la derivación sin migrar datos                                                                                                                          | test                                  |
| A9  | Tests de las trayectorias de §6.4, los ejemplos de §4.2 y §6.5, la regla de primera respuesta del día y la de hueco mínimo                                                                                                                                      | tests                                 |
| A10 | Totales por habilidad de `europe-extended`: 46 / 42 / 46 / 46, obtenidos de `skillPool`; ninguna pantalla los fija a mano                                                                                                                                       | test + revisión                       |
| A11 | Los grupos didácticos forman una partición exacta de `europe-extended`                                                                                                                                                                                          | test                                  |
| A12 | Exportar → importar en un almacén vacío reproduce el mismo estado derivado; importar dos veces no cambia nada; A+B = B+A; ninguna respuesta se pierde en conflictos; una importación inválida, de esquema superior o que excede los límites no toca el progreso | tests                                 |
| A13 | Almacenamiento no disponible o lleno: la app sigue jugable y avisa de que no guarda; un documento ilegible no se sobrescribe                                                                                                                                    | tests del adaptador + navegador       |
| A14 | Las partidas por semilla existentes producen exactamente las mismas preguntas que antes (enlaces compartidos intactos)                                                                                                                                          | tests de regresión con semillas fijas |
| A15 | `npm run check` pasa; los `browser:*` existentes siguen pasando                                                                                                                                                                                                 | comandos                              |

### 12.3 Validación del corte 1 (D13)

**Participantes:** 5–6 (3 principiantes, 2–3 con conocimientos). **Duración:** una semana.

| Eje                    | Pregunta                                           | Datos                                                                                                                                                                                                                    | Señal                                                                                                                                            |
| ---------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. Empezar             | ¿Empiezan y completan la primera sesión sin ayuda? | Sesión 1 moderada (presencial o llamada), pensando en voz alta                                                                                                                                                           | completa sin ayuda (sí/no), tiempo hasta la primera respuesta y hasta el resumen, puntos de confusión, si el experto encuentra «Ya sé geografía» |
| 2. Aprender            | ¿Recuerdan días después lo que vieron?             | Registro exportado: % `first` en la **primera re-pregunta** de cada elemento en un día posterior; **mini-test fijo** al final (10 países de sus grupos, Locate, guiado por el moderador, independiente del planificador) | comparación descriptiva por persona                                                                                                              |
| 3. Divertirse y volver | ¿Vuelven sin que se lo pidamos?                    | Registro: días con sesiones, sesiones de origen `play` (por iniciativa propia) frente a `today`; entrevista final                                                                                                        | días de vuelta espontánea, partidas libres no recomendadas, valoración 1–5 y comentarios                                                         |

Reglas del análisis: los tres ejes se informan **por separado**; actividad (días, preguntas) nunca se presenta como aprendizaje; con 6 personas los resultados son **cualitativos** y no prueban retención a escala. Sin recordatorios por nuestra parte durante la semana. Los participantes exportan su archivo al final; la recogida es manual y sin analítica de terceros.

---

## 13. Decisiones PD1–PD5 (aprobadas el 2026-11-06)

Todas aprobadas con la propuesta de la tabla. PD2 de forma provisional, a validar con usuarios reales. PD4: los aciertos al 2.º/3.er intento siguen puntuando normalmente en el juego. PD5: la tarea 13 se incluye en el corte 1.

| #       | Decisión                                                                                                                                                                                                        | Propuesta                                                                                                                                                |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **PD1** | Opción múltiple y «Sabido» el primer día (tensión 7): un acierto nuevo en Banderas/Capitales vale caja 1 (Aprendiendo). ¿Se acepta que el experto no vea banderas/capitales en «Sabido» hasta el día siguiente? | Sí: el azar acierta el 25 %. Alternativa: caja 2 si acierta ambas direcciones del mismo país en la misma sesión (requiere excepción a «primera del día») |
| **PD2** | Valores por defecto de `MASTERY_RULES` (§6.3): intervalos 1/3/7/16/35 y huecos 1/2/4/8 → Dominado como mínimo al 6.º día (experto) u 8.º (principiante)                                                         | Aprobar como punto de partida                                                                                                                            |
| **PD3** | Fallo repetido = caja − 2 (Dominado → Sabido; Sabido → Aprendiendo); fallo ocasional = sin bajar, «por comprobar»                                                                                               | Aprobar                                                                                                                                                  |
| **PD4** | `later` (acierto en 2.º/3.er intento) cuenta como fallo a efectos de dominio                                                                                                                                    | Sí (una opción entre pocas tras un error no demuestra recuerdo); alternativa: tratarlo como «sin cambio»                                                 |
| **PD5** | Herramienta de análisis para la validación: un script de desarrollo (`scripts/validation/`) que resume un archivo exportado (ejes 2 y 3). No es una función de la app                                           | Incluirla en el corte 1 (última tarea, opcional)                                                                                                         |
