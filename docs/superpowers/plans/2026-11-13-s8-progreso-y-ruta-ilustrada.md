# S8 · Progreso simple y Ruta ilustrada: plan técnico por cortes

**Estado:** arquitectura aprobada el 2026-11-13. Autorizado solo el corte 1.
**Rama:** `feat/s8-progreso`, desde la punta de `feat/s7-identidad` (`eb35260`). Commits locales por corte; ni push, ni merge, ni despliegue sin autorización.
**Fuente:** decisiones de producto del 2026-11-12 sobre [Expedición 2](https://claude.ai/artifact/4D3xa3urHWWhrQq3X9XziZ).

## Decisiones definitivas (2026-11-13)

- **Compatibilidad hacia atrás:** se acepta la diferencia de 2.3.
  - S8 es la versión de referencia del progreso y las betas S6 y S7 quedan congeladas.
  - Leer una copia en una versión anterior no garantiza interpretar todos los sellos igual.
  - Prioridad absoluta al actualizar a S8: ningún sello legítimo de S6 o S7 se pierde y ninguno aparece por recalificar sesiones históricas.
- **Pasaporte:** el sello es idéntico sea cual sea el camino. No se muestra «por recorrido» ni «por examen», ni ninguna otra distinción.
- **Repetición:** inmediata tras suspender, sin esperas, vidas ni penalizaciones.
  - Acción principal: practicar las habilidades y los países fallados. Repetir la prueba es secundario.
  - Cada intento es una sesión independiente. Varía el orden y los formatos equivalentes, pero nunca la dificultad ni el criterio.
- **Prueba:**
  - `UnitTestPolicy` versionado;
  - una pregunta por país y habilidad, como mucho un fallo por habilidad;
  - sin ayudas, y solo cuentan los aciertos al primer intento;
  - la prueba debe terminarse entera;
  - el resultado muestra cada habilidad y los países fallados;
  - «Ya me lo sé» y el desafío final son exactamente la misma prueba.

## Decisiones de partida

- **Estados visibles:** pendiente, en curso y superada. Superada es permanente.
- **Fuera de la interfaz:** Aprendiendo, Sabido, Dominado y el sello dorado.
- **Repeticiones espaciadas:** siguen por dentro; solo alimentan «Para repasar».
- **Una prueba por unidad:** el desafío y «Ya me lo sé» son la misma, con el mismo sello. Las lecciones preparan.
- **Configuración inicial de la prueba,** para unidades de 5 o 6 países: una pregunta por país y habilidad (ubicación, bandera y capital), sin ayudas, con como mucho un fallo por habilidad. Es una configuración ajustable, no una constante.
- **Examen de sección:**
  - deja de exigirse para progresar;
  - la arquitectura admite desafíos globales voluntarios, sin bloquear nada y sin un segundo sello.
- **Esquema 2:** se mantiene si es viable, con verificación rigurosa de las pruebas históricas.
  - Ningún sello legítimo de S6 o S7 se pierde.
  - No aparece ninguno que no se ganara.
- **Dirección artística A,** Expedición ilustrada, con la energía de B en botones, feedback, animación y recompensas.

## Global constraints

- `src/core` sin React ni DOM; la lógica de negocio fuera de los componentes; TDD en `core`.
- Sin dependencias nuevas. Safari iOS es plataforma objetivo. Respetar «reducir movimiento» y el silencio guardado.
- Sin cambios en las cajas, los intervalos ni la variedad de `core/learning/mastery.ts`. El nivel interno se mantiene.
- Semillas reproducibles de Arcade (enlaces compartidos) intactas.
- Las semillas de las lecciones son aleatorias por sesión, así que cambiar el contenido de la prueba no rompe ningún enlace.
- `npm run check` y todas las comprobaciones de navegador antes de cerrar cada corte, de una en una y vigilando la memoria.

---

## 1. Diseño de la prueba de unidad

### 1.1 Política configurable

Una política describe qué pregunta la prueba y cómo se aprueba. Es un dato versionado en `core/lesson`, no código suelto:

```ts
/** What a unit test asks and how it passes. Frozen per rules version: a past session is always
 *  judged by the policy of its own version. */
interface UnitTestPolicy {
  /** Skills asked, in order of appearance in the result. */
  readonly skills: readonly ('location' | 'flag' | 'capital')[];
  /** Countries asked per skill: every country of the unit, or a sample of this size. */
  readonly perSkill: 'all' | { readonly sample: number };
  /** Misses allowed per skill, by how many questions that skill had. First row whose
   *  `upTo` covers the count wins. */
  readonly misses: readonly { readonly upTo: number; readonly allowed: number }[];
  /** Unaided formats per skill (the plainest first). */
  readonly formats: Readonly<Record<'location' | 'flag' | 'capital', readonly Format[]>>;
}
```

- **Política v2,** la única al empezar:
  - `skills: ['location', 'flag', 'capital']`;
  - `perSkill: 'all'`;
  - `misses: [{ upTo: 6, allowed: 1 }, { upTo: 10, allowed: 2 }]`;
  - formatos sin ayuda: ubicación `tf`; bandera `fc` y `cf`, alternos; capital `kc` y `ck`, alternos.
- **Ajustes por unidad:** una unidad podrá declarar su propia política en `data/paths.ts` (p. ej. una de 12 países: `perSkill: { sample: 8 }`). Sin declararla, usa la de su versión.
- **Cambios futuros:** cualquier cambio de política crea una versión nueva (`v3`…). Nunca se edita una política publicada.
- **Habilidad sin dato** (un país sin capital en los datos): no se pregunta. El número de preguntas y el de fallos permitidos se cuentan sobre lo realmente preguntado.
- **Sale de la prueba:** las 3 preguntas de unidades anteriores del desafío actual, que pasan al repaso.

### 1.2 Calificación

Función pura en `core/lesson`:

```ts
gradeUnitTest(answers, plan, policy): {
  passed: boolean;
  bySkill: { skill; asked; right; allowed; passed; missed: entity[] }[];
}
```

- **Cuenta un acierto** si es a la primera (`outcome === 0`).
- **Respuestas que repiten un ejercicio:** no existen en una prueba, porque nada vuelve. Si apareciera una con `retry === 1`, cuenta como fallo.
- **Prueba sin terminar:** no aprueba nunca. Todas las preguntas planificadas (`q`) deben estar respondidas.
- **Aprobado:** todas las habilidades lo están.

### 1.3 Resultado

La pantalla de resultado explica por habilidad:

- «Ubicación 5/5 ✓», «Banderas 4/5 ✓», «Capitales 2/5: para repasar»;
- y debajo, los países fallados de cada habilidad suspendida.

**Si aprueba:** celebración de la unidad (corte 2: sin dorado), con ese mismo desglose como resumen.

**Si suspende:** sin obligar a repetir la unidad.

- **Acción principal:** «Practicar capitales de Anclas». Es una práctica corta de lo fallado en las habilidades suspendidas, con ayuda; reutiliza `buildFix`, limitado a esas habilidades.
- **Secundarias:**
  - «Lección: sus capitales», el nodo de esa habilidad, aunque esté hecho;
  - «Repetir la prueba», que pregunta todo otra vez porque la prueba certifica la unidad entera;
  - «Volver a la ruta».

### 1.4 Acceso y orden

- **«Ya me lo sé»:** disponible en toda unidad no superada, también en las bloqueadas para el recorrido. Abre la misma prueba que el último nodo del recorrido.
- **Desbloqueo del recorrido:** cada unidad se abre al superar la anterior, como hoy.
- **«Continuar»:** lleva al siguiente nodo de la primera unidad sin superar.
- **Superar una unidad posterior** (Centro antes que Anclas) la deja superada y no supera las anteriores.
- **«Ya sé geografía»** (bienvenida): encadena las pruebas de las unidades de la sección en orden.
  - Cada prueba es una sesión independiente, con `x: 'challenge'`, `n` igual al nodo de prueba de la unidad y `o: 'welcome'`.
  - Entre pruebas, una pantalla breve de resultado con «Siguiente: Atlántico» y «Parar aquí».
  - Lo aprobado queda aprobado.

### 1.5 Desafíos globales voluntarios (sin implementar)

- `PathNode.kind` conserva `'exam'` y `pathNodes` deja de incluirlo en la Ruta.
- Si un día se publica un desafío global, será un nodo `grants: 'none'`: se registra, puntúa y alimenta el repaso, pero ni bloquea ni sella.
- Solo se documenta y se deja un test que fija que un examen v2 no supera unidades.

---

## 2. Compatibilidad histórica

### 2.1 Qué hay en los registros de S6 y S7

Todas las sesiones de la ruta tienen:

- `m: 'mixed'`, `v: 1`, el nodo `n` y el plan `q`;
- `x` igual a `lesson`, `challenge`, `fix` o `practice`;
- respuestas `[entidad, resultado, errores, formato, repetición]`.

Una unidad está completada en S6 y S7 si:

- existe una sesión `x: 'challenge'` de su nodo `.c` con `challengeScore(a, q).passed`, que exige todas las respuestas y ≥ 80 % a la primera; o
- existe una sesión `x: 'challenge'` del examen `.x` de su sección, aprobada con la misma regla.

Una unidad dorada en S7 es una unidad completada con todo dominado. No hay sellos dorados sin completar.

**Hecho verificado en el código:** `challengeScore` usa hoy `LESSON_RULES.passRatio` sin mirar `s.v`. Las sesiones ya guardan `v`, así que la evaluación por versión es posible sin cambiar el formato.

### 2.2 Regla de interpretación

| Sesión en el registro                              | Cómo se evalúa en S8                                                                                                | Efecto                                                   |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `.c`, `x: 'challenge'`, `v: 1`                     | Regla v1: todas las respuestas y ≥ 80 % a la primera, sobre `q`, que incluye las 3 preguntas de unidades anteriores | Supera la unidad si la superaba en S6 y S7               |
| `.x` (examen de sección), `x: 'challenge'`, `v: 1` | Regla v1                                                                                                            | Supera todas las unidades de su sección, como en S6 y S7 |
| `.c`, `x: 'challenge'`, `v: 2`                     | Política v2 por habilidad                                                                                           | Supera la unidad                                         |
| `.x`, `v ≥ 2`                                      | Nunca supera nada (desafío global)                                                                                  | Ninguno                                                  |
| `x: 'lesson'`, `fix` o `practice`                  | No supera unidades, como hoy                                                                                        | Solo «en curso» y repaso                                 |
| `v` desconocida (> 2, de una versión futura)       | No supera nada y se conserva en el registro                                                                         | Prudente: nunca un sello no ganado                       |

- **Consecuencia:** el conjunto de unidades superadas en S8 es exactamente el de completadas o doradas en S7 para cualquier registro de S6 o S7.
- **Lo que no se hace:** recalificar sesiones v1 con la política nueva. Retiraría sellos con menos de 4 de 5 en una habilidad y daría sellos a desafíos v1 sin terminar.

### 2.3 Copias de seguridad entre versiones

- **Formato:** esquema 2 y las mismas claves.
- **Sesiones nuevas:** solo cambian `v: 2` y la ausencia de preguntas de unidades anteriores.

| Dirección                              | Qué pasa                                                                                                      | Cómo se verifica                                                  |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| S6 o S7 → S8                           | Todo se lee; los sellos coinciden (2.2)                                                                       | Test de oro con registros reales (2.4) e importación en navegador |
| S8 → S7 (beta `geo-app-identidad`)     | Lo lee: acepta `v` de 1 a 1000 (verificado en `isValidSession`) y evalúa las pruebas v2 con su regla del 80 % | Importación real en un build de `eb35260`                         |
| S8 → S6 (beta `geo-app-rutas`)         | Igual que S7                                                                                                  | Importación real en un build de `c61da95`                         |
| S8 → versión anterior a S6 (`geo-app`) | No lee el esquema 2, como ya ocurre hoy con S6 y S7                                                           | Sin cambios                                                       |

**Diferencia conocida hacia atrás.** Una prueba v2 que pase el 80 % global pero suspenda una habilidad (p. ej. 5/5, 5/5, 2/5 = 80 %) aparece superada si esa copia se abre en S6 o S7.

- No afecta a S8, que es la versión vigente; las betas anteriores quedan congeladas.
- Alternativa, si se prefiere ser estricto también hacia atrás: grabar las pruebas v2 en un nodo nuevo (`.t`). Las betas antiguas lo rechazarían al validar (`NODE`), así que no contarían esas pruebas: perderían sellos en vez de ganarlos.
- Recomiendo la primera opción y documentarla. Lo decides tú.

### 2.4 Verificación antes de afirmar compatibilidad

1. **Registros de prueba.** Capturo registros reales de las betas S6 y S7:
   - Salen de `browser:path`, `celebration` y `achievements` ejecutados contra builds locales de `c61da95` y `eb35260` en worktrees, uno cada vez y con su propio preview tras parar el actual.
   - Cubren: unidad por recorrido, por «Ya me lo sé» y por examen de sección; desafío suspendido; desafío abandonado; dorado; repasos de fallos; prácticas; Arcade.
   - Se versionan como datos de test, sin datos personales.
   - Añado registros sintéticos para los bordes: un desafío v1 con exactamente el 80 %, otro con el 79 %, otro sin terminar, y un examen aprobado pero sin terminar.
2. **Test de oro en `core`.** Para cada registro, el conjunto de unidades superadas en S8 es igual al de `completed ∪ gold` calculado por el `pathProgress` de S7, que se conserva copiado en el test como referencia congelada. Debe fallar si alguien recalifica v1 con la política v2.
3. **Test de propiedad:** ningún registro v1 aleatorio gana ni pierde unidades al pasar de S7 a S8.
4. **Importación y exportación reales en navegador,** con una suite nueva `browser:compat`, una versión cada vez:
   - exportar en S8 e importar en builds de S7 y S6: se leen, los sellos esperados aparecen y la diferencia conocida de 2.3 se comprueba explícitamente;
   - exportar en S7 y S6 e importar en S8: mismos sellos, y nada se celebra al importar (ya existe).
5. **Registro de logros celebrados:** un `gold` guardado cuenta como conseguido y no provoca ninguna celebración al actualizar.

---

## 3. Cortes

### Corte 1. Modelo visible de progreso y prueba única

**Objetivo:** la Ruta funciona con pendiente, en curso y superada, y con la prueba única. La interfaz visual se mantiene.

**Cambios:**

- **`core/lesson/path.ts`:**
  - `UnitState = 'pending' | 'inProgress' | 'passed'`;
  - evaluación por versión (2.2);
  - el examen sale de `pathNodes`, con su compatibilidad v1;
  - `next` apunta a la primera unidad sin superar.
  - Se elimina `isGold` del estado visible; los datos de dominio quedan como están.
- **`core/lesson/unitTest.ts` (nuevo):** `UnitTestPolicy`, `UNIT_TEST_POLICIES` por versión y `gradeUnitTest`. `LESSON_RULES.version = 2` en las sesiones nuevas.
- **`core/lesson/templates.ts`:** la prueba se construye desde la política, sin preguntas de unidades anteriores.
- **`features/path`:**
  - `flow.ts`: el resultado por habilidad; la práctica de lo fallado limitada a esas habilidades.
  - Pantalla de resultado de la prueba.
  - «Ya me lo sé» en toda unidad no superada.
  - «Ya sé geografía» encadenado.
- **`stamps` y pasaporte:** un solo estado (`earned`), idéntico sea cual sea el camino.
- **Compatibilidad:** los puntos 1 a 3 de 2.4.

**Pruebas:**

- TDD de `gradeUnitTest`: 5 y 6 países; país sin capital; 1 y 2 fallos por habilidad; sin terminar; respuesta con `retry`.
- La política se elige por versión.
- El test de oro y el de propiedad.
- En navegador: Anclas por recorrido, por «Ya me lo sé» y bloqueada; suspenso con práctica por habilidad; «Ya sé geografía» encadenado, con parada a mitad.

**Criterio de cierre:**

- el test de oro pasa con todos los registros reales;
- ningún sello cambia en ellos;
- `npm run check` y las suites `path`, `route`, `lesson`, `celebration` y `achievements` pasan, actualizadas solo donde cambia la regla.

### Corte 2. Limpieza de estados y celebraciones antiguas

**Objetivo:** que no quede rastro visible de los niveles ni del dorado.

**Fuera:**

- leyenda de niveles y mapa por niveles en Perfil;
- lista de cambios de nivel al terminar una lección (`LessonEnd`);
- contadores «vistos / dominados» de los chips y de Prácticas;
- «N suben de nivel» en los resultados de Arcade;
- tinte por nivel del explorador;
- celebración dorada, octava y emblema dorado;
- logros dorados (en Arcade y Prácticas ya no hay nada que celebrar).

**Dentro:**

- **«Para repasar»:** derivado de `needsReview` y del último fallo, en Ruta, Prácticas, resultados de Arcade y Perfil.
- **Mapa de Perfil:** «visto» y «para repasar».
- **El aviso de logros pendientes** se conserva solo para sellos de unidad y de sección.
- **El registro de logros celebrados** se mantiene y asimila `gold` a `earned` (2.4, punto 5).

**Pruebas:**

- unitarias de «Para repasar»;
- se actualizan las suites que leían niveles (`atlas`, `path`, `celebration`, `achievements`): se sustituyen sus comprobaciones por las equivalentes del modelo nuevo, sin rebajarlas;
- la suite `compat` (2.4, punto 4).

**Beta:** opcional, en un Worker aparte, para probar el modelo antes del arte.

### Corte 3. Anclas ilustrada (prueba piloto)

**Objetivo:** la Ruta de Anclas como paisaje con sendero, en la app real, con rendimiento medido.

**Escena:**

- `features/path/scene/` con capas SVG estáticas por región: cielo, relieve, agua y pueblo, y el motivo geográfico de cada una.
- Un sendero calculado desde posiciones de nodo declaradas por región, no a mano en cada pantalla.
- La escena es un componente por región; el resto de la Ruta sigue con la presentación actual hasta el corte 4.

**Energía de B:**

- nodos con relieve y pulsación;
- el nodo actual respira;
- al superar la prueba, el sello se estampa sobre el lugar del paisaje y la cámara sube al siguiente;
- botones gruesos con hundimiento;
- todo con `transform` y `opacity`, y nada animado continuamente salvo el nodo actual.

**Accesibilidad:**

- el paisaje es decorativo;
- los nodos son botones con nombre y estado;
- con «reducir movimiento», ningún movimiento continuo;
- contraste AA de todas las etiquetas sobre el paisaje (placas sólidas, no texto sobre la ilustración).

**Rendimiento:**

- presupuesto de 60 fps de desplazamiento en iPhone SE de 2.ª generación (perfil `browser:perf` en modo ruta);
- peso añadido ≤ 40 KB gzip por región;
- ninguna capa por encima del mapa del juego.

**Validación:**

- test de cinco segundos con cinco personas, comparando la Ruta actual con Anclas ilustrada;
- capturas en iPhone SE, iPhone estándar y modo oscuro. La escena tiene paleta propia y para el oscuro se decide una variante crepuscular.

### Corte 4. Validación y extensión

- **Ajustes del piloto:** según el test de cinco segundos.
- **Regiones:** Atlántico (costa y faro) y Centro (Alpes y Danubio), con el mismo sistema.
- **Resto de pantallas:**
  - la celebración, con el sello estampado sobre el paisaje de la región;
  - el pasaporte, con las páginas ilustradas;
  - la lección: solo los acentos (botones, feedback y transiciones), para que el mapa siga siendo el protagonista.
- **iPhone real:** VoiceOver, el sonido Rumbo en Safari y el arrastre de Colocar, pendientes desde S7.
- **Beta:** nueva beta independiente, con la suite completa contra la URL desplegada.

---

## 4. Riesgos y decisiones abiertas

| Tema                                                      | Propuesta                                                                             | Decisión                             |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------ |
| Diferencia hacia atrás de las pruebas v2 en S6 y S7 (2.3) | Aceptada y documentada                                                                | Decidido                             |
| «Por recorrido» o «por examen» en el pasaporte            | No se muestra                                                                         | Decidido                             |
| Repetir la prueba tras suspender                          | Inmediato, en otro orden y con formatos equivalentes                                  | Decidido                             |
| Política para unidades futuras de más de 6 países         | Tabla de fallos por número de preguntas; muestra por habilidad si la unidad es grande | Se fija con la primera unidad grande |
| Modo oscuro de la escena ilustrada                        | Variante crepuscular de la misma paleta                                               | Corte 3                              |
| Coste de ilustrar cada región                             | Validar con Anclas antes de producir el resto                                         | Corte 3                              |
