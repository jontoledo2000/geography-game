# S6 Rutas, corte 1 — Protocolos de validación

**Estado:** pendiente. Este documento lo redacta el agente; las pruebas las ejecuta el usuario. Nada de lo que sigue está verificado todavía.

Relación con el diseño técnico (`2026-11-10-s6-rutas-diseno-tecnico.md`): la parte A cubre el criterio **C11** (Safari en iPhone real); la parte B es la tarea D2 del plan y responde a las preguntas de la propuesta §12.1.

---

## A. Safari en iPhone (C11)

Sobre el despliegue de prueba o `npm run preview -- --host` en la red local. Anotar modelo, versión de iOS y, para cada punto, ✅ / ❌ + qué pasó (con captura si falla).

| #   | Qué hacer                                                                                                    | Qué debe pasar                                                                                   |
| --- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| A1  | Abrir en una pestaña privada                                                                                 | Bienvenida con las pestañas Aprender / Arcade / Perfil abajo                                     |
| A2  | «Empezar» y completar las 4 lecciones y el desafío de «Anclas»                                               | Sin bloqueos; sello al final; la ruta marca Anclas como completada                               |
| A3  | Primer toque en el mapa de la lección 1                                                                      | Suena el acierto o el fallo (el sonido se desbloquea con ese toque). Si no suena nunca, anotarlo |
| A4  | Perfil → Sonido: Silenciado; volver a una lección                                                            | No suena; tras recargar sigue silenciado                                                         |
| A5  | Lección 4 («Todo junto»): arrastrar las piezas de Colocar con el dedo                                        | La pieza sigue al dedo; pinch y desplazamiento del mapa funcionan; el bloque ocupa la pantalla   |
| A6  | Lección 2 o 3: emparejar con el dedo                                                                         | Cada toque selecciona; las parejas correctas quedan marcadas                                     |
| A7  | Girar el móvil a mitad de una lección (vertical ↔ horizontal)                                                | La lección sigue en el mismo ejercicio; el mapa se reencuadra; nada desborda                     |
| A8  | Salir con ✕ a mitad de una lección con respuestas; «Sí»                                                      | Vuelve a la ruta; el nodo no aparece hecho; al reabrir empieza de nuevo                          |
| A9  | Cambiar a otra app y volver                                                                                  | La lección sigue donde estaba                                                                    |
| A10 | Aprender: fila de las cuatro fichas de habilidad                                                             | Caben en una fila sin desplazamiento lateral; cada ficha abre su práctica                        |
| A11 | Perfil → Copia de seguridad → Exportar; abrir el archivo en otro navegador (o la web instalada) e importarlo | El otro navegador muestra el mismo progreso; importarlo dos veces no añade nada                  |
| A12 | Arcade: una partida de cada modo                                                                             | Igual que antes de S6 Rutas                                                                      |

---

## B. Validación con 5–6 personas (tarea D2)

**Participantes:** 5–6, al menos 2 principiantes y 2 que ya sepan geografía. Navegador propio de cada uno (móvil preferente). Tres días de uso.

### Día 1 — observado (15–20 min)

1. Entregar el enlace sin explicar nada. Pedir que piensen en voz alta.
2. Observar desde la primera apertura hasta terminar «Anclas» (o hasta 20 min). Anotar:
   - dónde dudan o se atascan, y en qué ejercicio;
   - si entienden qué significa «completada» al ver el sello;
   - si encuentran las fichas de habilidad sin ayuda, y qué creen que hacen;
   - si intentan ir a Arcade y por qué.
3. No intervenir salvo bloqueo total (anotarlo como bloqueo).

### Días 2 y 3 — por su cuenta

- Sin recordatorios por parte del observador más allá de un mensaje neutro el día 2 («si te apetece, sigue usándolo»).
- Al final del día 3, cada participante exporta su progreso (Perfil → Copia de seguridad → Exportar progreso) y lo envía.

### Entrevista final (5–10 min)

1. ¿Qué harías ahora si abrieras la app?
2. ¿Qué diferencia hay entre Prácticas y Arcade?
3. ¿Qué significa una unidad dorada?
4. ¿Qué echaste en falta al acertar?
5. ¿Volverías mañana? ¿A qué?

### Análisis

```sh
node scripts/validation/summarize.ts participante-1.json participante-2.json …
```

Los archivos de los participantes no se guardan en el repositorio.

### Informe (lo redacta el agente con los resultados)

- Respuesta a las cinco preguntas de la propuesta §12.1: ¿la lección sobre el mapa engancha y enseña?, ¿se entiende «completada» frente a «dorada»?, ¿se distinguen Ruta, Prácticas y Arcade?, ¿qué recompensa echan en falta?, ¿vuelven al día siguiente?
- Recomendación sobre: XP, tope de repasos y marca «para repasar», tamaño de las lecciones, umbral del desafío (12 de 15) y si seguir con las secciones 2–4.
