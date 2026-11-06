# Resumen de la validación del corte 1

Herramienta de desarrollo (no es una función de la app) para la prueba con 5–6 personas de S6 (spec §12.3). Lee los archivos que los participantes exportan desde **Hoy → Copia de seguridad → Exportar progreso** y muestra, por archivo, los tres ejes **por separado**:

1. **Empezar:** la primera sesión (contexto, origen, respuestas y si se completó).
2. **Aprender:** de los elementos vueltos a preguntar otro día, cuántos se acertaron al primer intento la primera vez. Descriptivo: con tan pocas personas no prueba retención a escala.
3. **Volver:** días distintos con sesiones, respuestas y sesiones por origen (`today`: desde Hoy; `play`: por iniciativa propia; `link`: enlace compartido; `welcome`: primera sesión). Es actividad, no aprendizaje.

```sh
node scripts/validation/summarize.ts participante-1.json participante-2.json
```

El cálculo vive en `src/core/learning/validation.ts` (con tests). Los archivos de los participantes no se guardan en el repositorio.
