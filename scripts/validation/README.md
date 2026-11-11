# Resumen de la validación del corte 1

Herramienta de desarrollo (no es una función de la app) para la prueba con 5–6 personas de S6 (spec §12.3). Lee los archivos que los participantes exportan desde **Perfil → Copia de seguridad → Exportar progreso** (en el corte 1, desde Hoy) y muestra, por archivo, los tres ejes **por separado**:

1. **Empezar:** la primera sesión (contexto, origen, respuestas y si se completó).
2. **Aprender:** de los elementos vueltos a preguntar otro día, cuántos se acertaron al primer intento la primera vez. Descriptivo: con tan pocas personas no prueba retención a escala.
3. **Volver:** días distintos con sesiones, respuestas y sesiones por origen (`path`: desde la ruta; `skill`: desde una ficha de habilidad; `play`: Arcade por iniciativa propia; `link`: enlace compartido; `welcome`: primera sesión; `today`: Hoy, solo en archivos del corte 1). Es actividad, no aprendizaje.
4. **Ruta (S6 Rutas):** nodos completados por primera vez en cada día con lecciones, lecciones sin terminar y sesiones en Aprender, Prácticas y Arcade.

En el eje 2 las lecciones solo cuentan respuestas sin ayuda: una respuesta asistida no es recuerdo.

```sh
node scripts/validation/summarize.ts participante-1.json participante-2.json
```

El cálculo vive en `src/core/learning/validation.ts` (con tests). Los archivos de los participantes no se guardan en el repositorio.
