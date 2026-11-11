# S6 Rutas — Propuesta de identidad (visual, sonora e interacción)

**Estado:** propuesta, pendiente de que el usuario elija dirección. No implica cambios en el motor de juego, el registro ni las reglas de dominio. Versión visual con maquetas y sonido: https://claude.ai/artifact/8B2gpwJkURkurvWnjDkyjt (privada).

## 1. Personalidad y posicionamiento

Para adolescentes y adultos que quieren saber dónde está cada cosa sin sentirse en el colegio. La app es una compañera de viaje con criterio: te lleva, celebra lo que descubres y te dice la verdad sobre lo que aún no sabes.

- **Pilares:** aventura (el mapa se mueve hacia lo nuevo), descubrimiento (cada país nuevo se presenta con un detalle reconocible), diversión (ritmo, respuestas físicas, celebraciones cortas), progreso real (sellos y dorado = dominio medido, nunca actividad).
- **Voz:** directa y cálida («Eso es Bélgica. Luxemburgo está justo al sur»); celebra hechos concretos; sin infantilizar ni culpar.
- **No es:** una ficha escolar, un panel de empresa ni un casino (sin cofres aleatorios, ruletas ni presión por rachas).

## 2. Referentes

| Referente                  | Adaptar                                                                                                     | Error copiar                                              |
| -------------------------- | ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Duolingo                   | Sistema de formas con reglas estrictas; botones que se hunden; ruta como protagonista; celebraciones breves | Verde lima, la lechuza y su tono, el estilo de personajes |
| Brilliant                  | Progreso visible dentro del nodo; animación que explica                                                     | Sobriedad casi académica                                  |
| GeoGuessr                  | Geografía como reto adulto («vibrante» y «perspicaz»)                                                       | Lenguaje visual de Google Maps; estética de esports       |
| Monument Valley · Alto     | Pocos colores con significado; sonido, movimiento y color como una pieza                                    | Ritmo contemplativo                                       |
| Pokémon GO · Apple Fitness | Colección que se completa; gesto de cierre propio                                                           | Medallas por todo                                         |
| Supercell                  | Peso físico al pulsar y recibir; jerarquía de recompensas                                                   | Cofres, monedas, presión de compra                        |
| Mini Metro · atlas         | Calidad cartográfica: costas finas, halos, retícula                                                         | Marco y marca de National Geographic                      |
| Wordle                     | Cierres resumibles en una frase o imagen                                                                    | Minimalismo extremo                                       |

## 3. La app actual

- **Reutilizar:** mapa SVG preproyectado y costas de Colocar, halos de etiqueta; tokens de `global.css` con claro/oscuro; significado fijo de estados (seleccionado, acierto, fallo, revelado); sonido sintetizado sin archivos, silencio persistente, respeto a «reducir movimiento»; objetivos ≥ 44 px.
- **Evolucionar:** fuente del sistema (sin voz tipográfica); iconos Unicode (✓ ★ ✪ ↻ ✕) que cambian por dispositivo; paleta de papel y ámbar genérica, verde/rojo de semáforo; nodos planos; sello de borde doble; sonidos senoidales sin motivo común.
- **Restricciones:** el contorno de los resaltados ya limita el raster (`docs/perf/2026-11-11-s6-lecciones.md`): sin efectos nuevos sobre el mapa en movimiento, solo `transform`/`opacity`. Sin dependencias nuevas sin justificar. Safari iOS es objetivo.

## 4. Tres direcciones

|            | A · Explorador moderno                                                                           | B · Atlas contemporáneo                                                                             | C · Geo Arcade                                                                            |
| ---------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Idea       | Cuaderno de viaje actual: mares profundos, ámbar de brújula, sellos de tinta, coordenadas        | Atlas de gran formato hecho app: serifa, blancos, color escaso                                      | Videojuego: noche índigo, neones cálidos, botones gruesos con relieve                     |
| Paleta     | Océano #0B3C5D · Brújula #F2A541 · Selva #2F8F5B · Coral #E8604C · Bruma #EEF3F1 · Tinta #12232E | Tinta #1A1A1A · Mar de atlas #DFE6EA · Ocre #C7932F · Oliva #6B7F3A · Óxido #A4432F · Papel #FAFAF7 | Noche #1B1446 · Eléctrico #2D7BFF · Menta #2EE6A6 · Sol #FFD23F · Chicle #FF4D8D · Blanco |
| Tipografía | Bricolage Grotesque · Figtree · DM Mono                                                          | Instrument Serif · Instrument Sans · IBM Plex Mono                                                  | Bungee · Rubik                                                                            |
| Iconos     | Trazo 2 px, remates redondos, objetos de viaje                                                   | Línea 1,25 px geométrica                                                                            | Relleno sólido con contorno grueso                                                        |
| Mapa       | Retícula suave, tierra crema, costa verde mar                                                    | Gris azulado, costas finísimas, escala gráfica                                                      | Tierra violeta que «se enciende»                                                          |
| Sello      | Tampón circular con coordenadas reales, girado                                                   | Sello grabado de línea (ex libris)                                                                  | Insignia con estallido                                                                    |
| Sonido     | Marimba y tampón                                                                                 | Piano de fieltro                                                                                    | Onda cuadrada de 8 bits                                                                   |

Valoración: A cubre aventura y progreso creíble y escala bien a otros continentes; B tiene la mejor calidad cartográfica y el menor coste, pero poca diversión; C da la máxima energía, pero arriesga parecer casual o infantil, compite con el mapa y es la más cara en rendimiento.

## 5. Mascota

Sin mascota en este corte: la protagonista ya es el mapa, un personaje pide su propio sistema de animación y es la vía más rápida a parecer infantil o una imitación de la lechuza. Propuesta: **Rosa, una brújula** como objeto compañero no antropomorfo (aguja que señala la respuesta al revelar, giro al cerrar lección, firme en el sello). SVG con 3–4 estados en CSS, sin Rive ni Lottie. Reconsiderar si la validación pide calidez.

## 6. Animación

- La cámara viaja hacia lo nuevo (ya existe); un único momento protagonista por pantalla; nada bloquea la entrada (toda celebración se salta); solo `transform`/`opacity`; «reducir movimiento» sustituye cada animación por un cambio de estado claro.
- Duraciones: pulsación 80 ms + 120 ms; feedback 180–240 ms; transición entre ejercicios 250–320 ms; sello 600 ms con rebote; dorado ≤ 1,2 s.
- Clave: el acierto rellena el país desde el punto tocado y la barra rebota; el fallo ilumina la respuesta sin sacudir; el nodo actual flota y se cierra con un anillo; el sello cae, se estampa y deja la tinta corrida.

## 7. Sistema sonoro «Rumbo»

Un motivo ascendente de tres notas (sol–re–sol), acortado, transpuesto o completado según el nivel.

| Nivel         | Eventos                                   | Sonido                                                        | Duración   | Prioridad                 | iPhone (Capacitor)       |
| ------------- | ----------------------------------------- | ------------------------------------------------------------- | ---------- | ------------------------- | ------------------------ |
| 0 · Ambiente  | —                                         | Sin música                                                    | —          | —                         | —                        |
| 1 · Interfaz  | Botones, pestañas, fichas                 | Clic de madera muy bajo o solo vibración                      | ≤ 40 ms    | Se descarta si suena otro | Vibración ligera         |
| 2 · Respuesta | Acierto, fallo, «Otra vez», pareja        | Acierto: dos notas del motivo; fallo: dos notas graves suaves | 150–250 ms | Interrumpe el 1           | Éxito/advertencia suaves |
| 3 · Progreso  | Fin de lección, práctica, subida de nivel | Motivo completo                                               | 400–600 ms | Espera al 2               | Éxito                    |
| 4 · Hito      | Sello, examen, dorado                     | Tampón + motivo con brillo; dorado añade la octava            | 0,8–1,2 s  | Exclusivo                 | Éxito largo              |

Se mantiene la síntesis en `platform/sound.ts` (sin archivos ni dependencias).

## 8. Aplicación por pantalla (dirección recomendada)

- **Ruta:** sendero punteado; nodos blancos con relieve; el actual flota en ámbar, los hechos se cierran en verde; viñeta del mapa por unidad.
- **Lección:** el mapa domina con calidad de atlas; feedback físico (relleno, rebote de la barra) y motivo de nivel 2.
- **Fin de unidad:** sello de tampón con coordenadas reales del grupo, tres cifras (países, aciertos a la primera, días) y hueco en el pasaporte.

## 9. Recomendación: «Expedición»

Explorador moderno como estructura, energía de Geo Arcade solo cuando el usuario consigue algo, mapa con el cuidado del Atlas. Paleta: Océano #0B3C5D · Brújula #FFB627 · Acierto #1FA463 · Coral #F05A47 · Bruma #F1F5F3 · Tinta #10222D. Tipografía: Bricolage Grotesque (titulares y cifras), Figtree (texto), DM Mono (coordenadas y datos). Regla: una sola cosa protagonista por pantalla; la energía se gana. Ámbar = «tu posición»; verde = «lo has hecho».

## 10. Implementación y validación

Cada fase mantiene `npm run check` y las comprobaciones de navegador en verde y mide `browser:perf` antes y después.

1. **I0 · Fundamentos:** tokens (claro/oscuro), fuentes autoalojadas con subconjunto latino (OFL), iconos SVG propios. Validar contraste AA, tamaño del bundle, capturas.
2. **I1 · Ruta:** nodos, sendero, viñetas, dorado. Validar con test de 5 segundos (5 personas).
3. **I2 · Lección:** microinteracciones y niveles sonoros 1–3. Validar `browser:perf` en lección sin empeorar; iPhone para sonido y vibración.
4. **I3 · Cierres:** sello, pasaporte, nivel 4, brújula. Validar deseabilidad (5 de 20 palabras) frente a la beta actual.
5. **Después:** ayuda contextual y feedback educativo entre preguntas; decidir si la brújula necesita personalidad.
