# S6 — «Rutas»: diseño técnico del primer corte

> Estado: **aprobado** (2026-11-10) con los ajustes de §13, que prevalecen sobre el resto del documento.
> Parte de: `2026-11-10-s6-rutas-propuesta-producto.md` (v2; «propuesta §N»). Plan: `docs/superpowers/plans/2026-11-10-s6-rutas-corte-1.md`.
> Rama de trabajo: `feat/s6-rutas`, creada desde `feat/s6-atlas`. `main` no se toca.

Marcas: **[A]** aprobado por el usuario · **[C]** criterio mío, pendiente de tu visto bueno al leer.

## 1. Alcance

**Dentro:** Sección 1 de Europa (Anclas, Atlántico, Centro: 16 países), lecciones mixtas, desafío de unidad, examen de sección, prácticas por habilidad, registro en esquema 2, política de dominio v2, pestañas Aprender / Arcade / Perfil.

**Fuera:** secciones 2–4, otros continentes, nodos transversales de sección, XP, Social, récords con tiempo, desafío diario, coordenadas de capitales, emparejamiento triple, escritura de nombres, formatos «bandera → mapa» y «capital → mapa» [C: no están en tu lista de prioridades].

## 2. Decisiones aprobadas (2026-11-10)

| #   | Decisión [A]                                                                                           |
| --- | ------------------------------------------------------------------------------------------------------ |
| T1  | Ruta por continente, por regiones, con habilidades combinadas                                          |
| T2  | Cuatro prácticas: Ubicación, Banderas, Capitales, Formas; sin puntuación; el registro elige            |
| T3  | Arcade independiente; partidas libres y enlaces intactos                                               |
| T4  | Progreso único por país y habilidad                                                                    |
| T5  | Un intento por ejercicio; los fallos se repiten al final de la lección                                 |
| T6  | Arquitectura incremental                                                                               |
| T7  | Esquema 2 con migración desde el 1; se conservan los datos                                             |
| T8  | Examen de sección en el primer corte; nodos transversales después                                      |
| T9  | XP pospuesto                                                                                           |
| T10 | Política de dominio por «primera respuesta independiente del día» (§4)                                 |
| T11 | Ejercicios: localizar, opción múltiple (país, bandera, capital), emparejar sencillo, colocar con Place |
| T12 | La ruta es protagonista; accesos a habilidades compactos; continentes sin datos = «Próximamente»       |
| T13 | Cuatro fases (A–D), con revisión independiente al final de cada una                                    |

## 3. Arquitectura

```
src/core/learning/   (existe)  + formats.ts, evidence.ts, practice.ts; cambios en progress, merge, mastery
src/core/lesson/     (nuevo)   exercise.ts, lesson.ts, options.ts, templates.ts, path.ts
src/data/paths.ts    (nuevo)   ruta de Europa (datos)
src/features/lesson/ (nuevo)   reproductor de lección y paneles de ejercicio
src/features/path/   (nuevo)   pantalla de ruta, fichas de habilidad, cierres
src/features/practice/ (nuevo) página de práctica
src/features/shell/  (nuevo)   pestañas
src/features/profile/ (nuevo)  perfil mínimo
src/platform/sound.ts (nuevo)  efectos generados con Web Audio
```

Cambios en código existente, y solo estos:

1. `core/learning/progress.ts`, `merge.ts`, `mastery.ts`, `today.ts`, `validation.ts`, `answers.ts`: esquema 2 y evidencia por respuesta.
2. `platform/progressStore.ts`: copia de seguridad del documento del esquema 1.
3. `features/choice/ChoiceGame.tsx`: se extrae `ChoiceQuestionView` (solo presentación).
4. `features/place/PlaceGame.tsx`: propiedad `embedded`.
5. `App.tsx`: pestañas y pantallas nuevas; se retira Hoy.

**No se modifican:** `core/game/session.ts`, `locate.ts`, `place.ts`, `placement.ts`, `gameSet.ts`, `choice.ts`, `flags.ts`, `capitals.ts`, `data/gameSets.ts`, `flagSimilarity.ts`, `capitalConfusions.ts`, `features/game/launch.ts`, `share.ts`. De ellos dependen las semillas y los enlaces.

El motor de lecciones es **una unión cerrada de cinco tipos de ejercicio** y una cola. No hay registro de tipos, ni plugins, ni configuración declarativa de plantillas: las plantillas son funciones.

## 4. Política de dominio v2

### 4.1 Definiciones

Cada respuesta registrada tiene: día local, elemento (país + habilidad), resultado, formato y marca de repetición.

- **Fallo:** resultado distinto de «acierto a la primera» (intento posterior o revelada).
- **Asistida:** el formato da ayuda (candidatos resaltados, dos opciones, emparejar) **o** es una repetición tras ver la respuesta. En el registro actual, lo es Localizar en contexto `guided`.
- **Independiente:** cualquier otra.

### 4.2 Reglas

Para cada elemento y día local, recorriendo sus respuestas en orden:

| #   | Regla                                                                                                                                                                                                    |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | **Como mucho una respuesta cuenta por día.** Es la primera respuesta **independiente** del día.                                                                                                          |
| R2  | Si esa respuesta es un fallo, cuenta como fallo (ocasional o repetido, igual que hoy).                                                                                                                   |
| R3  | Si es un acierto, cuenta como acierto **solo si ese día no hubo antes ningún fallo de ese elemento, asistido o no**. Si lo hubo, no cuenta nada y la oportunidad sigue abierta únicamente para un fallo. |
| R4  | Las respuestas asistidas nunca cuentan ni gastan la oportunidad del día. Sí crean el elemento si no existía (caja 1, «Aprendiendo»), exactamente como hoy.                                               |
| R5  | Todo lo posterior a la respuesta contada solo suma a las estadísticas.                                                                                                                                   |
| R6  | Lo demás no cambia: cajas, intervalos, hueco mínimo entre subidas, fallo ocasional frente a repetido, variedad para «Dominado», el tiempo no baja el nivel.                                              |

R3 es el único punto donde me aparto de tu redacción literal («primer acierto independiente si no hubo ningún fallo **independiente** previo»). Con la lectura literal, fallar un ejercicio con ayuda, ver la respuesta y acertar después sin ayuda sube de caja (caso E3). Lo creo contrario a tu propia condición «repetir después de ver la respuesta no puede generar dominio». **Necesita tu confirmación** (§12, P1).

### 4.3 Fuerza por formato

| Formato                 | Ejercicio                                  | Habilidad | Dirección | Asistida | Fuerza |
| ----------------------- | ------------------------------------------ | --------- | --------- | -------- | ------ |
| `th`                    | Tocar entre países resaltados              | ubicación | —         | sí       | débil  |
| `tf`                    | Localizar sin ayudas                       | ubicación | —         | no       | fuerte |
| `mn`                    | País resaltado → elegir nombre (4)         | ubicación | —         | no       | media  |
| `mn2`                   | Igual, 2 opciones                          | ubicación | —         | sí       | débil  |
| `fc`                    | Bandera → país (4)                         | bandera   | 0         | no       | media  |
| `cf`                    | País → bandera (4)                         | bandera   | 1         | no       | media  |
| `kc`                    | Capital → país (4)                         | capital   | 0         | no       | media  |
| `ck`                    | País → capital (4)                         | capital   | 1         | no       | media  |
| `fc2` `cf2` `kc2` `ck2` | Las anteriores con 2 opciones              | igual     | igual     | sí       | débil  |
| `mf`                    | Emparejar banderas y países                | bandera   | —         | sí       | débil  |
| `mk`                    | Emparejar capitales y países               | capital   | —         | sí       | débil  |
| `pl`                    | Colocar la silueta (dentro de una lección) | forma     | —         | no       | media  |

- Emparejar es asistido [C]: la última pareja sale por descarte.
- `pl` es «media» dentro de las lecciones [C], aunque Place en Arcade sea «fuerte»: así nada enseñado hoy queda «Sabido» el primer día. Un experto que salta con el desafío no pasa por `pl`.
- Las sesiones de los cuatro modos conservan su fuerza actual; el contexto nuevo `practice` vale lo mismo que `free`.

### 4.4 Casos límite simulados

Con `foldAnswer` y `MASTERY_RULES` reales. A = regla actual; N0 = tu redacción literal; N1 = con R3.

| Caso                                                             | A                           | N0                                  | N1                          |
| ---------------------------------------------------------------- | --------------------------- | ----------------------------------- | --------------------------- |
| E1 Nuevo: asistido bien, luego independiente bien                | Aprendiendo                 | Aprendiendo                         | Aprendiendo                 |
| E2 Nuevo: asistido **mal**, repetición bien, independiente bien  | Aprendiendo, error reciente | Aprendiendo, **sin** marca de error | Aprendiendo, error reciente |
| E3 Sabido pendiente: asistido **mal**, luego independiente bien  | Por comprobar               | **Sube de caja**                    | Sin cambio; sigue pendiente |
| E4 Sabido pendiente: independiente bien, luego independiente mal | Sube                        | Sube                                | Sube                        |
| E5 Sabido: independiente mal, repetición bien, tres aciertos más | Por comprobar               | Por comprobar                       | Por comprobar               |
| E6 Primera respuesta de siempre, fuerte y bien (experto, Arcade) | Sabido                      | Sabido                              | Sabido                      |
| E7 Primera respuesta de siempre, media y bien                    | Aprendiendo                 | Aprendiendo                         | Aprendiendo                 |
| E8 Por comprobar: asistido bien, luego independiente bien        | Sigue por comprobar         | Marca retirada                      | Marca retirada              |
| E10 Sabido: solo repeticiones acertadas                          | Sin cambio                  | Sin cambio                          | Sin cambio                  |
| E11 Sabido: asistido bien, luego independiente mal               | **No registra el fallo**    | Por comprobar                       | Por comprobar               |
| E12 Sabido sin hueco cumplido: cinco aciertos independientes     | Sin cambio                  | Sin cambio                          | Sin cambio                  |
| E13 Nuevo: falla en Arcade, reinicia y acierta tres veces        | Aprendiendo, error reciente | igual                               | igual                       |
| E14 Nuevo: acierta al segundo intento y luego bien               | Aprendiendo, error reciente | igual                               | igual                       |

Propiedades comprobadas con 20.000 historiales aleatorios cada una (N1):

| Propiedad                                                                       | Resultado |
| ------------------------------------------------------------------------------- | --------- |
| I1 Como mucho una subida de caja por elemento y día                             | Se cumple |
| I2 Ninguna subida en un día con un fallo previo del elemento                    | Se cumple |
| I3 Añadir aciertos después de la respuesta contada no sube la caja              | Se cumple |
| I4 Sin respuestas asistidas, el resultado es **idéntico** al de la regla actual | Se cumple |

### 4.5 Compatibilidad con el dominio existente

- En el registro actual solo son asistidas las respuestas de Localizar en sesiones guiadas. **Un historial sin ellas deriva exactamente igual** (I4).
- Con ellas, un nivel puede variar en ambos sentidos: sube si un acierto independiente siguió el mismo día a un ejercicio guiado (E8), y aparece «por comprobar» si lo que siguió fue un fallo que antes se ignoraba (E11). Los datos guardados no cambian; solo su lectura.
- `MASTERY_RULES.version` pasa a 2.
- Una corrección incluida: hoy un acierto con ayuda borra la marca de «error reciente» de un elemento pendiente de comprobar. Con R4 deja de hacerlo.

## 5. Registro: esquema 2

### 5.1 Forma

Las sesiones de los cuatro modos **no cambian ni un carácter**. Se añade la sesión de lección:

| Campo | Sesión clásica                                                             | Sesión de lección                                          |
| ----- | -------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `m`   | `locate` · `place` · `flags` · `capitals`                                  | `mixed`                                                    |
| `x`   | `guided` · `review` · `free` · `daily` · `daily-practice` · **`practice`** | **`lesson`** · **`challenge`** · **`fix`**                 |
| `o`   | `welcome` · `today` · `play` · `link` · **`skill`**                        | **`path`** · `welcome`                                     |
| `g`   | id de conjunto                                                             | id de conjunto del continente                              |
| `v`   | versión de reglas del modo                                                 | `LESSON_RULES.version`                                     |
| `n`   | ausente                                                                    | id de nodo: `^[a-z0-9.-]{1,40}$`                           |
| `q`   | ausente                                                                    | respuestas planificadas, entero 1–500                      |
| `a`   | `[país, resultado, erróneas o 0, dirección?]`                              | `[país, resultado, erróneas o 0, formato, repetición 0/1]` |

- Orden fijo de claves: `i t z m g s v x o n q a`.
- Un formato desconocido invalida el documento (lista cerrada por versión de esquema).
- Cabecera: `{ "schema": 2, "sessions": [...] }`.

### 5.2 Migración y conservación de datos

| Situación                                                       | Comportamiento                                                                                    |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Leer un documento del esquema 1                                 | Válido. En memoria pasa a ser esquema 2 con las mismas sesiones                                   |
| Un documento del esquema 1 con sesiones o valores del esquema 2 | Inválido                                                                                          |
| Primer guardado sobre un documento del esquema 1                | Antes se copia el texto original a `geo-app:progress:v1-backup`. Si la copia falla, no se escribe |
| Importar un archivo del esquema 1                               | Igual que hoy; se combina                                                                         |
| Esquema 3 o superior                                            | Solo lectura, sin importar (sin cambios)                                                          |
| Versión antigua de la app abierta en otra pestaña               | Ve esquema 2 y pasa a solo lectura (comportamiento ya diseñado)                                   |

### 5.3 Fusión

- `canonical()` produce **la misma cadena que hoy** para las sesiones clásicas; para las de lección añade `n` y `q`. Así los identificadores de copias de conflicto ya guardados no cambian.
- `sameMeta` compara también `n` y `q`.
- Dos dispositivos que completan el mismo nodo generan dos sesiones distintas: no hay conflicto y cualquiera de las dos lo completa.

### 5.4 Estado de la ruta, derivado

No hay segundo documento. Con `cierra(respuesta)` = resultado 0, o formato `mf`/`mk`/`pl`, o contexto `challenge`:

| Estado                    | Condición                                                                                                              |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Lección hecha             | Existe una sesión `lesson` de ese nodo con respuestas que cierran ≥ `q`                                                |
| Desafío o examen superado | Existe una sesión `challenge` de ese nodo con `q` respuestas y aciertos a la primera ≥ ⌈0,8 · `q`⌉                     |
| Unidad completada         | Su desafío superado, o el examen de su sección superado                                                                |
| Unidad dorada             | Completada y todos sus elementos elegibles en «Dominado»                                                               |
| Nodo disponible           | Es el primero de su unidad, o el anterior está hecho; el desafío y el examen están siempre disponibles («Ya me lo sé») |
| Unidad abierta            | Es la primera, o la anterior está completada                                                                           |

Abandonar una lección conserva las respuestas dadas (como hoy) pero no la completa; al volver se empieza de nuevo [C].

## 6. Motor de lecciones

### 6.1 Ejercicios

| Tipo      | Contenido                                             | Respuestas que registra |
| --------- | ----------------------------------------------------- | ----------------------- |
| `present` | Países y qué se enseña (ubicación, bandera o capital) | 0                       |
| `tap`     | País y candidatos resaltados, o ninguno               | 1 (`th` / `tf`)         |
| `choice`  | País, formato, opciones y la correcta                 | 1                       |
| `match`   | 3–5 países y si se emparejan banderas o capitales     | 1 por país              |
| `place`   | Países a colocar                                      | 1 por país              |

### 6.2 Estado de una lección

- Cola de ejercicios; el reproductor muestra el primero.
- `tap` y `choice`: un intento. Si falla, se muestra la respuesta, se registra el fallo y el ejercicio se reencola al final marcado como repetición.
- `match`: el usuario empareja hasta acabar; cada país se registra con resultado 0 si se emparejó a la primera y 2 si no. No se reencola.
- `place`: bloque incrustado con las reglas de Place (tres intentos). Resultado 0, 1 o 2 por pieza. No se reencola.
- En contexto `challenge` nada se reencola.
- `q` = total de respuestas planificadas, fijado al crear la sesión.

### 6.3 Generación de opciones

Las preguntas de opción múltiple se construyen **llamando** a `createFlagsGameFor`, `createCapitalsGameFor` y `createChoiceGameFor` con un solo país, un conjunto reducido a los países ya vistos y unas reglas con 2 o 4 opciones. No se toca `choice.ts`: el orden de sorteos de las partidas libres queda igual.

### 6.4 Plantillas

Funciones puras: unidad + registro + semilla → lista de ejercicios.

| Nodo                             | Contenido                                                                    |
| -------------------------------- | ---------------------------------------------------------------------------- |
| `1` Dónde están                  | Calentamiento · presentar en dos tandas · `th` · `mn2` · `tf` de cada país   |
| `2` Sus banderas                 | Calentamiento · presentar con contraste · `fc2`/`cf2` · `fc`, `cf` · `mf`    |
| `3` Sus capitales                | Calentamiento · presentar · `kc2` · `ck`, `kc` · `mk`                        |
| `4` Todo junto                   | `place` · mezcla de `tf`, `mn`, `fc`, `cf`, `kc`, `ck` con países anteriores |
| `r` Repaso (desde la 2.ª unidad) | 6–8 ejercicios independientes sobre unidades anteriores                      |
| `c` Desafío                      | Por país: `tf`, una de bandera, una de capital; más 3 de unidades anteriores |
| `x` Examen de sección            | 24 preguntas independientes, 8 por habilidad, repartidas entre los 16 países |
| `fix` Practicar fallos           | 4–6 ejercicios sobre lo fallado en un desafío                                |

Invariantes que los tests fijan:

- Los formatos asistidos solo se usan con países de la unidad que el usuario aún no tiene en «Sabido» para esa habilidad.
- Calentamientos e intercalados son siempre independientes y eligen por este orden: errores recientes, pendientes, más débiles.
- Lo que el registro ya da por «Sabido» no se presenta: la lección se acorta.
- Misma entrada y misma semilla → misma lección.
- Solo se pregunta lo elegible (`skillPool`).

## 7. Prácticas por habilidad

- Una página por habilidad y continente: cabecera con cifras, mapa teñido por nivel y botón **Practicar**.
- **Practicar** lanza el modo clásico correspondiente con una lista de 10 preguntas, sin puntuación y con contexto `practice`.
- Selección: errores recientes → pendientes → más débiles → **nuevos** (máximo 3 por sesión, en el orden de los grupos didácticos).
- Los nuevos se preguntan **sin presentación** [C]: un acierto es recuerdo real y un fallo revela la respuesta y deja el elemento en «Aprendiendo». Evita un segundo sistema de presentaciones en este corte.
- Ámbito del primer corte: toda Europa. El selector por sección o región queda para después [C].
- «Jugar por puntos» abre el modo en Arcade.

## 8. Navegación e interfaz

- **Pestañas:** Aprender, Arcade, Perfil. Barra inferior en móvil, lateral en escritorio.
- **Aprender:** selector de continente (Europa; el resto, «Próximamente», sin candado); fila compacta de cuatro fichas (una línea en móvil, ≥ 44 px de alto, icono + fracción); debajo, la ruta, que ocupa el resto de la pantalla. Las secciones 2–4 se muestran como «Próximamente».
- **Arcade:** la portada actual de modos, con su configuración y enlaces.
- **Perfil:** pasaporte de sellos, mapa de dominio con las cuatro lentes, y Datos (la pantalla actual).
- **Inicio:** un enlace de partida abre su configuración (como hoy); sin progreso, la bienvenida («Empezar» → primera lección; «Ya sé algo» → examen de sección); con progreso, Aprender.
- **Hoy** se retira, junto con `recommend()`.
- **Lección:** cabecera con barra de progreso y salir (con confirmación si hay respuestas); un único mapa que persiste entre ejercicios de mapa; franja de respuesta; acierto avanza solo, fallo espera a «Continuar».
- **Cierres:** de lección (países iluminados, cambios de nivel) y de unidad (sello, mapa del continente, confusión más repetida).
- **Sonido:** tonos generados con Web Audio, activados tras el primer gesto, con ajuste para silenciar guardado en `geo-app:settings` [C].
- Pointer Events, objetivos ≥ 44 px, nada exclusivo de Chromium, `prefers-reduced-motion` respetado.

## 9. Riesgos

| Riesgo                                                          | Mitigación                                                                                                                           |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Una semilla o enlace existente cambia de partida                | Archivos de §3 intocables; el test de huellas de semillas debe pasar sin tocarse en todas las tareas                                 |
| Pérdida de progreso al migrar                                   | Copia de seguridad antes del primer guardado; tests con documentos reales del esquema 1; ensayo con archivos exportados en la fase D |
| Identificadores de copias de conflicto distintos tras el cambio | Huella de `canonical()` fijada antes de tocar `merge.ts`                                                                             |
| Niveles que cambian con los mismos datos                        | Huella de `deriveItems` sobre documentos sin respuestas asistidas, fijada antes del cambio (I4)                                      |
| Regresión en Banderas y Capitales al extraer la vista           | Cambio solo de presentación; `browser:choice` debe pasar igual                                                                       |
| Regresión en Place al incrustarlo                               | Una propiedad; `browser:place` debe pasar igual                                                                                      |
| Saltos o parpadeos del mapa entre ejercicios                    | Un solo `MapView` persistente; se mide en la fase D con `browser:perf`                                                               |
| El generador de lecciones crece hacia un framework              | Unión cerrada de cinco tipos; plantillas como funciones; revisión de fase con ese foco                                               |
| Sonido bloqueado en Safari iOS                                  | Contexto de audio creado en el primer gesto; la app funciona igual en silencio                                                       |
| `App.tsx` inmanejable                                           | Las pantallas nuevas viven en sus carpetas; `App.tsx` solo enruta                                                                    |
| La versión de prueba publicada no lee archivos nuevos           | Aceptado (§12, P2); se documenta                                                                                                     |

## 10. Dependencias

- Sin dependencias nuevas de npm.
- Sin cambios en el pipeline de datos.
- Orden obligado: esquema 2 → evidencia y dominio → motor → plantillas → interfaz.
- La fase D necesita personas para la prueba y un iPhone con Safari.

## 11. Criterios de aceptación del corte

| #   | Criterio                                                                                                                                                      |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | Un usuario nuevo completa «Anclas» (4 lecciones y desafío) sin salir de Aprender, en escritorio y en móvil                                                    |
| C2  | Tras completarla el mismo día: unidad completada con sello, 15 elementos en «Aprendiendo» y ninguno en «Sabido»                                               |
| C3  | Al día siguiente, acertar sin ayuda pasa esos elementos a «Sabido»; con aciertos en días distintos la unidad llega a dorada                                   |
| C4  | Fallar un ejercicio lo trae de vuelta al final; la lección no termina hasta acertarlo; el fallo queda en el registro y la repetición no sube nivel            |
| C5  | «Ya me lo sé» completa una unidad superando su desafío; el examen de sección completa las tres                                                                |
| C6  | Las cuatro fichas abren su práctica sin haber hecho la ruta; lo practicado se refleja en la ruta y viceversa                                                  |
| C7  | Arcade: los cuatro modos, su configuración, resultados y enlaces se comportan igual; las huellas de semillas no cambian                                       |
| C8  | Un progreso del esquema 1 se carga sin pérdida, se guarda como esquema 2 y deja copia de seguridad; exportar e importar funcionan en ambos sentidos admitidos |
| C9  | Sin respuestas asistidas, los niveles derivados son idénticos a los de antes                                                                                  |
| C10 | `npm run check`, `npm run build` y todas las comprobaciones de navegador pasan; sin errores de consola                                                        |
| C11 | Verificado a mano en Safari de iPhone: lección completa, sonido, arrastre de Place incrustado, exportar e importar                                            |
| C12 | Continentes y secciones sin contenido aparecen como «Próximamente»                                                                                            |

## 12. Decisiones que necesitan tu aprobación

| #   | Decisión                                                                         | Recomendación |
| --- | -------------------------------------------------------------------------------- | ------------- |
| P1  | R3: ¿un fallo **asistido** impide que un acierto posterior del mismo día cuente? | Sí            |
| P2  | La versión de prueba ya publicada no podrá importar archivos del esquema 2       | Aceptar       |
| P3  | Commits locales, uno por tarea, en `feat/s6-rutas` (sin push)                    | Autorizar     |
| P4  | Retirar la pantalla Hoy y `recommend()`                                          | Sí            |
| P5  | «Bandera → mapa» y «capital → mapa» fuera del primer corte                       | Sí            |

## 13. Resolución (2026-11-10)

| #   | Resolución del usuario                                                                                                                                    |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1  | **Aprobada.** Cualquier fallo previo del día, asistido o no, impide que un acierto posterior suba el dominio. El fallo asistido no penaliza por sí mismo. |
| P2  | **Aprobada.** La versión nueva lee el esquema 1 y guarda copia del original antes del primer guardado. Sin pérdidas silenciosas.                          |
| P3  | **Autorizado.** Rama `feat/s6-rutas`, commits locales por tarea. Sin push, merge ni despliegue.                                                           |
| P4  | **Aprobado.** Se retira Hoy; se conserva la selección de repasos útil para las prácticas.                                                                 |
| P5  | **Modificado: dentro.** Dos formatos más, acotados: `fm` (bandera → tocar el país en el mapa) y `km` (capital → tocar el país en el mapa).                |

Ajustes derivados:

- **Formatos `fm` y `km`:** habilidad principal **bandera** y **capital** respectivamente, dirección 0, independientes, fuerza **media**. No aportan evidencia de ubicación: una respuesta, una habilidad. Las plantillas solo los usan con países cuya ubicación ya se ha preguntado, para que un fallo no se deba a no saber situar el país. Usan el ejercicio `tap` (un campo `prompt` indica qué se muestra); no hay tipo de ejercicio nuevo.
- **Emparejar** es asistido (aprobado). **Colocar** en lección es evidencia media (aprobado provisionalmente).
- **Prácticas:** los contenidos nuevos se presentan brevemente antes de preguntarse, reutilizando la presentación de las lecciones. Sustituye a «sin presentación» de §7. Para no inflar el dominio, la primera pregunta de un país recién presentado en una práctica cuenta como asistida.
- **Reanudar una lección interrumpida:** se evalúa en la fase B; si el coste es desproporcionado se mantiene el reinicio y se documenta.
- **Sonido** generado por código, con silencio y respetando las preferencias de accesibilidad. **Perfil** sin nombre ni avatar.
- **Ejecución:** un único responsable de implementación; revisiones independientes del esquema y la migración, del modelo de dominio, al terminar las fases B y C, y de la rama completa. Todo defecto confirmado se corrige con test de regresión.
- **Validación:** las pruebas en Safari real y con usuarios quedan **pendientes** hasta que el usuario aporte resultados.
