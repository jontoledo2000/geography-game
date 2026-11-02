# Banderas (modo Banderas)

Decisiones aprobadas el 2026-11-02 (spec S5, D7, D8 y Q1). Archivos: `public/flags/<hash>.svg` y `public/flags/COPYING`; metadatos en `src/data/flags.json` (`id → archivo, hash, proporción`). El nombre de cada archivo son los 16 primeros dígitos hexadecimales de su SHA-256: **nunca el país**, para que la URL de la imagen no revele la respuesta. Se generan con `npm run data:flags` (`data-pipeline/flags.ts`). Los tests de `src/data/flags.test.ts` fijan lo que se describe aquí.

## Procedencia y licencia

- **Fuente:** [`fonttools/region-flags`](https://github.com/fonttools/region-flags), commit **`c7f54514b5094f124e53c5e58c776c857f757a04`** (2024-05-02). Cada archivo se descarga de `raw.githubusercontent.com/.../<commit>/svg/<alfa-2>.svg`: la URL incluye el commit, así que el contenido es inmutable.
- **Licencia:** las banderas proceden de Wikipedia/Wikimedia Commons y los mantenedores de region-flags las verificaron como **dominio público o exentas de derechos de autor**. Su `COPYING` se conserva íntegro en `public/flags/COPYING` (viaja con la app).
- **Casos particulares** (según ese `COPYING`): no están marcadas explícitamente como dominio público, sino exentas por la ley de su país (p. ej. `{{PD-AM-exempt}}`), las de **Armenia (AM), Azerbaiyán (AZ), Kazajistán (KZ), Moldavia (MD) y Serbia (RS)**. Son símbolos oficiales del Estado exentos de derechos en su origen; compatible con el criterio de CLAUDE.md (dominio público, sin share-alike).
- Alfa-2 de cada país: el mismo mapeo que los nombres (`ISO_A2_EH` de Natural Earth; `XKX → XK`).

## Qué se incluye

- Solo las **51 banderas** de los países de los GameSets, más `COPYING`. Ningún otro archivo del repositorio de origen entra en la app (comprobado por test y en `dist/flags/`).
- Bielorrusia: bandera oficial vigente (roja y verde). Kosovo: bandera oficial. Chipre: bandera de la República de Chipre.

## Fidelidad

- Los SVG se copian **byte a byte**, sin optimizar ni redibujar.
- **Proporciones oficiales** (no normalizadas): Suiza 1:1, Alemania 3:5, Reino Unido 1:2, Bélgica 13:15, Dinamarca 28:37… `flags.json` guarda `ratio = ancho / alto` de cada una. En pantalla se muestran con esa proporción, sin deformar ni recortar (`object-fit: contain`).
- Ninguna bandera es idéntica a otra (hash distinto). Las parecidas (Luxemburgo/Países Bajos, Rumanía/Moldavia/Andorra…) se mantienen: distinguirlas es parte del aprendizaje (D8).
- Limitación: region-flags no se actualiza desde 2024-05. Ninguna bandera de los 51 países ha cambiado desde entonces (revisado a 2026-11); si alguna cambiara, habría que regenerar desde un commit más reciente o documentar la diferencia.

## Limitaciones conocidas

- Diez SVG de la fuente (BLR, DEU, GEO, MKD, NOR, SRB, SVK, TUR, VAT, XKX) incluyen metadatos con el nombre de la bandera (`<title>Flag of …</title>`, `dc:title`, `docname`). No se ven en la partida (las banderas se muestran como `<img>`, sin título ni texto accesible), pero aparecen si alguien abre la imagen directamente. Se mantienen porque los archivos se copian sin modificar (D7).
- Las comprobaciones de seguridad son defensa en profundidad, no un saneador: la garantía principal es mostrar los SVG como `<img>`, donde el navegador no ejecuta scripts ni carga recursos externos.

## Seguridad

Cada SVG se valida al generar y en los tests: raíz `<svg>`; sin `<script>`, `<foreignObject>`, `<image>`, atributos de evento (`on…=`), `href`/`xlink:href` externos ni `url()` externas; hash SHA-256 igual al registrado. Además se muestran con `<img>`, donde el navegador nunca ejecuta contenido activo de un SVG. Una prueba de mutación (añadir un `<script>`, alterar un byte, añadir un archivo) hace fallar los tests.

## Peso y carga

| Total 51 banderas | Sin comprimir | gzip   |
| ----------------- | ------------- | ------ |
|                   | 1 168 KB      | 398 KB |

34 banderas pesan menos de 2 KB. Las más pesadas (sin comprimir / gzip): Malta 310 / 96 KB, Serbia 153 / 38 KB, Andorra 135 / 43 KB, San Marino 132 / 52 KB, Montenegro 77 / 32 KB, Moldavia 71 / 25 KB, Croacia 68 / 29 KB.

**Optimización evaluada y descartada:** el peso está en los datos de los trazados (escudos detallados). Quitar espacios, comentarios y metadatos de Inkscape ahorraría como mucho un 7 % (Malta: 21 KB de espacios en 310 KB) y no cambiaría lo que se transfiere de forma apreciable con gzip; reducir decimales sí alteraría el dibujo. Un optimizador como SVGO además sería una dependencia nueva. Cloudflare sirve SVG comprimido, así que Malta viaja como ~96 KB.

**Carga:** las banderas no entran en el bundle de JavaScript ni se descargan al iniciar. Cada pregunta carga solo las que muestra (`<img>`), y se precargan las de la pregunta siguiente.

## Banderas similares

Grupos de similitud curados a mano (sin detección automática), en `src/data/flagSimilarity.ts`. Se usan como cubo «similar» de la estrategia de distractores Balanced: una bandera del mismo grupo suele aparecer entre las opciones. Las banderas parecidas pueden coincidir (D8); solo se evita mostrar dos imágenes idénticas.

| Grupo                  | Países                                           | Rasgo común                                        |
| ---------------------- | ------------------------------------------------ | -------------------------------------------------- |
| Cruz nórdica           | DNK, NOR, ISL, SWE, FIN                          | Cruz escandinava                                   |
| Tricolor vertical      | FRA, ITA, IRL, BEL, ROU, MDA, AND                | Tres franjas verticales                            |
| Tricolor paneslava     | RUS, SVK, SVN, SRB, HRV                          | Blanco, azul y rojo horizontales; escudos pequeños |
| Franjas horizontales   | NLD, LUX, DEU, AUT, LVA, HUN, BGR, LTU, EST, ARM | Dos o tres franjas horizontales                    |
| Bicolor horizontal     | POL, MCO, UKR                                    | Dos franjas (o colores invertidos)                 |
| Fondo rojo con emblema | ALB, MNE, MKD, TUR, GEO                          | Rojo dominante con emblema                         |
| Emblema central        | CYP, XKX, KAZ, AZE, BIH                          | Silueta, mapa o emblema central                    |
