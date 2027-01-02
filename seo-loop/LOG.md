# Registro del bucle SEO

## 2026-12-15 — puesta en marcha
- Despliegue movido a GitHub Actions (`deploy.yml`): solo se publican los ficheros del sitio (README, `.github` y `seo-loop` ya no se sirven).
- `seo-loop/site_tool.py`: enlaza páginas nuevas (pie, portada, sitemap) y traducciones (hreflang recíproco).
- Backlog sembrado con 20 temas y volumen de EE. UU. (fat quarter size 9.900, how to bind a quilt 4.400, throw quilt size 2.400...).

## 2026-12-16 — guía nueva
- Tarea: guía `fat-quarter-size` (keyword «fat quarter size», 9.900/mes EE. UU.).
- URL: https://quiltoapp.com/fat-quarter-size/
- Search Console: sí (solo por página; el sitio tiene 0 clics y pocas impresiones; sin consultas con 20+ impresiones sin página). Ningún item nuevo en el backlog.
- Cifras comprobadas a mano: 5″→3×4=12; 10″→1×2=2; 4½″→4×4=16; 2½″→7×8=56; 54×72 con cuadrados de 4½″ acabados = 12×16=192 → 16 fat quarters; 4 FQ = 1.512 sq in = 1 yarda.
- Enlaces contextuales desde precut-calculator y fabric-yardage-calculator.
- Problemas: ninguno.

## 2026-12-17 — guía nueva
- Tarea: guía `how-to-bind-a-quilt` (keyword «how to bind a quilt», 4.400/mes EE. UU.). Se saltó `quilt-design-software` (comparativa) porque el entorno no puede abrir las webs de PreQuilt/Electric Quilt y no se pueden verificar sus datos.
- URL: https://quiltoapp.com/how-to-bind-a-quilt/
- Search Console: sí. Ninguna página con 100+ impresiones, ninguna consulta nueva con 20+ impresiones; ningún item nuevo.
- Cifras comprobadas a mano: 60×72 → 264+20=284 → 7,1 → 8 tiras, 20″ → 5/8 yd; 50×65 → 250 → 7 tiras, 1/2 yd; 90×108 → 416 → 11 tiras, 7/8 yd; la tabla coincide con la de la calculadora de binding.
- Enlaces contextuales desde quilt-binding-calculator y queen-quilt-size.
- Necesita humano: permitir en la red del entorno las webs de las herramientas de diseño (electricquilt.com, prequilt.com…) para poder hacer `quilt-design-software`.

## 2026-12-18 — mejora
- Tarea: mejora de `lap-quilt-size` para «throw quilt size» (2.400/mes EE. UU.); el item `throw-quilt-size` pasa a `skip` porque esa página ya cubría throw. `quilt-design-software` sigue sin poder hacerse (sin verificación de webs de competidores).
- URL: https://quiltoapp.com/lap-quilt-size/
- Cambios: title/H1/meta con «throw quilt size», nueva sección «Throw quilt size vs lap quilt size» con tabla en pulgadas y cm, 2 FAQ nuevas (HTML y JSON-LD), `lastmod` en sitemap.
- Search Console: sí. El sitio sigue con 0 clics; ninguna página con 100+ impresiones ni candidata a mejora (200+); ninguna consulta nueva con 20+ impresiones. Sin items nuevos. «throw quilt size chart» ya llega a lap-quilt-size (pos. 48).
- Cifras comprobadas: 60×2,54=152,4; 72×2,54=182,9; 50+8=58 y 65+8=73 → paquete twin 72×90 sirve, 60×60 no.
- Problemas: ninguno.

## 2026-12-19 — guía nueva
- Tarea: guía `how-to-make-a-rag-quilt` (keyword «how to make a rag quilt», 2.400/mes EE. UU.). Se saltaron `quilt-design-software` y `best-quilting-apps` (comparativas): el entorno sigue sin poder abrir las webs de competidores (electricquilt.com devuelve 403 del proxy).
- URL: https://quiltoapp.com/how-to-make-a-rag-quilt/
- Search Console: sí. Ninguna página con 100+ impresiones (máx. 93 la portada), ninguna candidata a mejora (200+), ninguna consulta nueva con 20+ impresiones. Sin items nuevos. 0 clics en el sitio.
- Cifras comprobadas con node: ancho = n×(C−1)+1; 6″: 10×12 → 51×61 (120 bloques), 14×18 → 71×91, 18×21 → 91×106; 8″: 7×9 → 50×64, 10×13 → 71×92, 13×15 → 92×106; 36 cuadrados/yd (6″) y 20/yd (8″) con 40″ útiles; 120/36=3,33 → 3 3/8 yd por cara.
- Enlaces contextuales desde fabric-yardage-calculator y how-to-bind-a-quilt.
- Necesita humano: permitir en la red del entorno las webs de las herramientas de diseño (electricquilt.com, prequilt.com…) para las comparativas.

## 2026-12-20 — mejora
- Tarea: mejora de `half-square-triangle-calculator` (item `half-square-triangle-chart`). Domingo sin candidatas (ninguna página con 200+ impresiones; máx. 109 la portada), se toma el primer `improve`.
- URL: https://quiltoapp.com/half-square-triangle-calculator/
- Cambios: title/meta/og con «HST size chart», nuevas secciones «How many squares for your HSTs» (parejas para 4–100 unidades) y «HST size chart in centimeters», 2 FAQ nuevas (HTML y JSON-LD), `lastmod` en sitemap. La tabla de tamaños en pulgadas ya existía.
- Search Console: sí. 0 clics; sin consultas nuevas con 20+ impresiones (solo «quilto» y «quilt backing calculator» en la portada). Sin items nuevos ni traducciones (ninguna página EN con 100+ impresiones salvo la portada).
- Cifras comprobadas con node: ceil(n/2), ceil(n/4), ceil(n/8) para 4…100; cm: f+2,2225 y f+1,27 redondeado al mm superior (10 cm → 12,3 / 11,3, coincide con el texto existente).
- Problemas: ninguno. Comparativas siguen bloqueadas por red.

## 2026-12-21 — guía nueva
- Tarea: guía `quilt-as-you-go` (keyword «quilt as you go», 1.900/mes EE. UU.). Se siguen saltando las comparativas (sin acceso a webs de competidores).
- URL: https://quiltoapp.com/quilt-as-you-go/
- Search Console: sí (solo por página). 0 clics salvo 1 en la portada; máx. 120 impresiones (portada), ninguna candidata a mejora (200+). Páginas EN con 100+ impresiones: queen-quilt-size (108), fabric-conversion-calculator (107); no se crearon items de traducción en esta ejecución.
- Cifras comprobadas con node: bloques 12″: recortado 12 1/2″, batting/backing 14″; 40÷14=2 por fila; 12→6 filas→84″→2 3/8 yd; 20→10→140″→4 yd; 48→24→336″→9 3/8 yd; 72→36→504″→14 yd. Tiras de unión 1 1/2″: 3×4=204″→6 tiras→1/4 yd; 4×5=372″→10→1/2 yd; 6×8=984″→25→1 1/8 yd; 8×9=1524″→39→1 5/8 yd.
- Enlaces contextuales desde how-to-bind-a-quilt y quilt-batting-calculator.
- Necesita humano: permitir en la red las webs de las herramientas de diseño para las comparativas.

## 2026-12-22 — traducción
- Tarea: traducción al alemán de `queen-quilt-size` → `de/queen-quilt-groesse/` (no había items `translation`; se crearon desde Search Console: queen-quilt-size 116 impresiones, crib-quilt-size 108, fabric-conversion-calculator 113).
- URL: https://quiltoapp.com/de/queen-quilt-groesse/
- Search Console: sí. 1 clic en el sitio; ninguna consulta nueva con 20+ impresiones sin página (solo «quilt backing calculator» en la portada, pos. 8,9); ninguna candidata a mejora (200+).
- Elegida una página sin calculadora porque `assets/calc.js` tiene los textos de resultado en inglés y no se puede tocar. Se crearon items de traducción solo para queen y crib (fr, es, pt-BR, ja; crib también de).
- Cifras comprobadas: 90×2,54=228,6; 108×2,54=274,3; 60×80→152,4×203,2; 84×92→213,4×233,7; 84×102→213,4×259,1; 8 1/4 yd×0,9144=7,54 m; 3 1/4 yd=2,97 m; 7/8 yd=0,80 m.
- Enlace desde la lista «Rechner» nueva en `de/index.html`. Hreflang recíproco con site_tool.
- Necesita humano: `calc.js` no tiene i18n, así que `fabric-conversion-calculator` (113 impresiones) y el resto de calculadoras no se pueden traducir de verdad; hace falta soporte de textos por idioma en el JS.

## 2026-12-23 — guía nueva
- Tarea: guía `log-cabin-quilt-block` (keyword «log cabin quilt block», 1.600/mes EE. UU.). Comparativas siguen bloqueadas (sin acceso a webs de competidores).
- URL: https://quiltoapp.com/log-cabin-quilt-block/
- Search Console: sí. 1 clic en el sitio; sin consultas nuevas con 20+ impresiones sin página (solo «quilt backing calculator» y «quilto» en la portada). Páginas EN con 100+ impresiones: crib-quilt-size (112), fabric-conversion-calculator (119), king-quilt-size (108), queen-quilt-size (121), fabric-yardage-calculator (103); king-quilt-size aún sin items de traducción. Ninguna candidata a mejora (200+).
- Cifras comprobadas con Python (Fractions) y a mano: finished = 2w(rondas+1); tronco de ronda r = 2r·w, (2r+1)·w, (2r+1)·w, (2r+2)·w; tira por bloque = w(4n²+8n)+2n → 12″/1″/5 rondas = 150″ (luz 70″, oscuro 80″), 6″/1″/2 = 36″, 8″/1″/3 = 66″, 10″/1″/4 = 104″, 12″/1½″/3 = 96″, 12″/2″/2 = 68″. Ejemplo de 20 bloques: 35 tiras claras mín. (39 con 10 % → 1 5/8 yd), 40 oscuras (44 → 1 7/8 yd).
- Enlaces contextuales desde quilt-block-calculator y precut-calculator.
- Problemas: ninguno.

## 2026-12-24 — traducción
- Tarea: traducción al japonés de `crib-quilt-size` → `ja/crib-quilt-saizu/` (primera `translation` pendiente; jueves).
- URL: https://quiltoapp.com/ja/crib-quilt-saizu/
- Search Console: sí (solo por página). 1 clic en el sitio; crib-quilt-size 119 impresiones, queen 130, fabric-conversion 127, king 113, fabric-yardage 108. Ninguna candidata a mejora (200+). No se pidió consulta query+page.
- Conversiones comprobadas: 36×2,54=91,4; 52×2,54=132,1; 28→71,1; 45×60→114,3×152,4; 2 1/2 yd=2,29 m; 1 1/4 yd=1,14 m; 3/8 yd=0,34 m; 32″=81 cm.
- Enlace desde nueva lista «計算ツール» en `ja/index.html`. Hreflang recíproco con site_tool.
- Problemas: ninguno. Comparativas siguen bloqueadas por red.

## 2026-12-25 — guía nueva
- Tarea: guía `star-quilt-block` (keyword «star quilt block», 1.900/mes EE. UU.; viernes, primer `todo` no traducción). Comparativas siguen bloqueadas (sin acceso a webs de competidores).
- URL: https://quiltoapp.com/star-quilt-block/
- Search Console: sí (solo por página). 1 clic en el sitio; páginas EN con 100+ impresiones: crib (127), fabric-conversion (134), fabric-yardage (119), king (116), queen (136). Ninguna candidata a mejora (200+). No se pidió query+page; sin items nuevos (king-quilt-size aún sin items de traducción).
- Cifras comprobadas con Python (Fractions): unidad u = bloque/4; esquina u+½, centro 2u+½, cuadrado grande 2u+1¼, pequeños u+⅞; 12″ → 3½/6½/7¼/3⅞; 6″ → 2/3½/4¼/2⅜; 8″ → 2½/4½/5¼/2⅞; 10″ → 3/5½/6¼/3⅜; 14″ → 4/7½/8¼/4⅜; 16″ → 4½/8½/9¼/4⅞. Ejemplo 20 bloques de 12″: centros 4 tiras = 26″, grandes 4 tiras = 29″ (estrella 55″ ≈ 1 5/8 yd); esquinas 8 tiras = 28″, pequeños 8 tiras = 31″ (fondo 59″ → 1 3/4 yd).
- Enlaces contextuales desde flying-geese-calculator y half-square-triangle-calculator (lastmod actualizado).
- Problemas: ninguno.

## 2026-12-26 — guía nueva
- Tarea: guía `table-runner-size` (keyword «table runner size», 1.300/mes EE. UU.; sábado, primer `todo` no traducción). Comparativas siguen bloqueadas (sin acceso a webs de competidores).
- URL: https://quiltoapp.com/table-runner-size/
- Search Console: sí (solo por página). 1 clic en el sitio; ninguna página con 200+ impresiones salvo la portada (199, pos. 21,8); queen 142, fabric-conversion 142, crib 130, king 120, fabric-yardage 123, quilt-size-chart 126. Sin candidatas a mejora ni items nuevos.
- Cifras comprobadas con Python: largo = mesa + 2×caída (48→60/66/72; 60→72/78/84; 72→84/90/96; 84→96/102/108; 96→108/114/120); ancho ≈ mesa÷3. Ejemplo 14″×72″: tapa 14 1/2×72 1/2 (72,5÷36=2,01 → 2 1/8 yd); trasera/guata 16×74 (2,06 → 2 1/8 yd); binding 2×(14+72)+10=182″ ÷40=4,55 → 5 tiras×2 1/2″=12 1/2″ → 3/8 yd.
- Enlaces contextuales desde quilt-size-chart, quilt-binding-calculator y lap-quilt-size (lastmod actualizado). La portada enlaza tamaños desde quilt-size-chart (hecho a mano).
- Problemas: ninguno.

## 2026-12-27 — mejora
- Tarea: mejora de `king-quilt-size` para «california king quilt size» (590/mes EE. UU.; domingo, primer `improve`). Sin candidatas de Search Console (200+ impresiones y pos. ≤12).
- URL: https://quiltoapp.com/king-quilt-size/
- Cambios: title/H1/migas/JSON-LD con «King and California King Quilt Size»; nueva sección «King vs California king» con tabla; nueva FAQ «Is a California king quilt the same as a king?» en HTML y JSON-LD; lastmod y dateModified actualizados. URL sin cambios.
- Search Console: sí (solo por página). 1 clic en el sitio; portada 212 impresiones pos. 22; king 139 (pos. 49), queen 153, crib 154, fabric-conversion 152. No se pidió query+page.
- Cifras comprobadas: king 76×80 + 24 = 100 ancho, 80+12 = 92 largo; Cal king 72×84 → 96×96; 76×2,54=193,0; 80×2,54=203,2; 100→254,0; 92→233,7; 72→182,9; 84→213,4; 96→243,8.
- Problemas: ninguno. Comparativas siguen bloqueadas por red.

## 2026-12-28 — guía nueva
- Tarea: guía `hexagon-quilt` (keyword «hexagon quilt», 1.600/mes EE. UU.; lunes, primer `todo` no traducción). Comparativas siguen bloqueadas.
- URL: https://quiltoapp.com/hexagon-quilt/
- Search Console: sí (query+page, 20+ impresiones): solo «quilt backing calculator» en la portada (46 imp., pos. 9,3, ya con página). Sin candidatas ni items nuevos.
- Cifras comprobadas con Python: lado s → entre caras s·√3, entre puntas 2s, área 2,598·s² (2″ → 3,46/4/10,39; 1″ → 1,73/2/2,60). Cobertura (columnas=ceil((W−0,5s)/1,5s), filas=ceil(H/(1,732s)−½)): throw 50×65 → 1″ 1.254, 2″ 323 (17×19; 52×67,5″), 3″ 143; baby 720/180/80; twin 2.444/598/272; queen 3.720/930/420. Yardas: tira 4″, 8 hex por tira de 40″, 41 tiras = 164″ ≈ 4 5/8 yd (cota superior).
- Enlaces contextuales desde quilt-size-chart y quilt-block-calculator (lastmod actualizado).
- Problemas: ninguno.

## 2026-12-29 — traducción
- Tarea: traducción al portugués (pt-BR) de `crib-quilt-size` → `pt-BR/tamanho-colcha-berco/` (primera `translation` pendiente; martes).
- URL: https://quiltoapp.com/pt-BR/tamanho-colcha-berco/
- Search Console: sí (page + query/page). Portada 233 imp. (pos. 21,7, 1 clic); crib 192, queen 202 (pos. 57,9), quilt-size-chart 338 (pos. 79,9), fabric-conversion 176, king 172. Candidatas a mejora (pos. ≤12): ninguna. Consultas: «quilt backing calculator» (46, pos. 9,3, ya con página) y «quilto» (marca).
- Conversiones reutilizadas y revisadas (cm primero): 36→91,4; 52→132,1; 28→71,1; 45×60→114,3×152,4; 2 1/2 yd=2,29 m; 1 1/4 yd=1,14 m; 3/8 yd=0,34 m; 32″=81 cm. Hreflang recíproco (en, ja, pt-BR) con site_tool; enlace desde `pt-BR/index.html` (nueva lista «Calculadoras»).
- Problemas: ninguno. Comparativas siguen bloqueadas por red.

## 2026-12-30 — guía nueva
- Tarea: guía `nine-patch-quilt` (keyword «nine patch quilt», 720/mes EE. UU.; miércoles, primer `todo` no traducción). Comparativas siguen bloqueadas (sin acceso a webs de competidores).
- URL: https://quiltoapp.com/nine-patch-quilt/
- Search Console: sí (query+page y page). Portada 247 imp. (pos. 22,3); quilt-size-chart 482 (pos. 80), queen 241, crib 205, fabric-conversion 191, king 185. Sin candidatas a mejora (ninguna con pos. ≤12). No se añadieron items de traducción nuevos (king, twin, quilt-size-chart, fabric-conversion con 100+ imp. aún sin items; pendiente para otra ejecución).
- Cifras comprobadas con Python (Fractions): corte = bloque÷3 + ½″ (3″→1½, 4½″→2, 6″→2½, 7½″→3, 9″→3½, 12″→4½); segmentos por tira de 40″: 26/20/16/13/11/8. Ejemplo 20 bloques de 12″: 5 sets A + 3 sets B; oscuro 13 tiras×4½=58½″=1 5/8 yd; claro 11 tiras=49½″=1 3/8 yd. Tabla 12/20/48/64 bloques calculada igual.
- Enlaces contextuales desde star-quilt-block y quilt-block-calculator (lastmod actualizado).
- Problemas: ninguno.

## 2026-12-31 — traducción
- Tarea: traducción al español (es) de `crib-quilt-size` → `es/tamano-colcha-cuna/` (primera `translation` pendiente; jueves).
- URL: https://quiltoapp.com/es/tamano-colcha-cuna/
- Search Console: sí (query+page y page). crib-quilt-size 216 imp. (pos. 47,9); portada 262 (pos. 22,6); quilt-size-chart 568, queen 268, fabric-conversion 205, king 201. Sin candidatas a mejora (ninguna con pos. ≤12) ni consultas nuevas sin página.
- Conversiones reutilizadas de la versión pt-BR (cm primero): 36→91,4; 52→132,1; 28→71,1; 45×60→114,3×152,4; 2 1/2 yd=2,29 m; 1 1/4 yd=1,14 m; 3/8 yd=0,34 m; 32″=81 cm. Hreflang recíproco (en, es, ja, pt-BR) con site_tool; enlace desde `es/index.html` (nueva lista «Calculadoras»).
- Problemas: ninguno. Comparativas siguen bloqueadas por red.

## 2027-01-01 — guía nueva
- Tarea: guía `fat-eighth-size` (keyword «fat eighth size», 590/mes EE. UU.; viernes, primer `todo` no traducción). Comparativas siguen bloqueadas.
- URL: https://quiltoapp.com/fat-eighth-size/
- Search Console: sí (query+page y page). Solo «quilt backing calculator» (48 imp., pos. 9,3, ya con página) y «quilto» (marca). Candidatas a mejora (pos. ≤12): ninguna. Pendiente: crear items de traducción para king, twin, quilt-size-chart y fabric-conversion (100+ imp.).
- Cifras comprobadas: 9×21=189 sq in ×8 = 1.512; cm 22,9×53,3; long eighth 4½×42 = 189. Cortes: 5″→1×4=4; 4½″→2×4=8; 3½″→2×6=12; 2½″→3×8=24; 2″→4×10=40. Ejemplo 56×72 con cuadrados de 4½″ (acabados 4″) = 14×18=252 → 32 fat eighths = 4 yd.
- Enlaces contextuales desde fat-quarter-size (fila de la tabla) y precut-calculator (lastmod actualizado). Además, en fat-quarter-size el pie enlazaba «Queen» a fat-quarter-size; corregido a queen-quilt-size (el resto de páginas ya estaba bien).
- Problemas: ninguno.

## 2027-01-02 — guía nueva
- Tarea: guía `how-to-square-up-a-quilt` (keyword «how to square up a quilt», 320/mes EE. UU.; sábado, primer `todo` no traducción). Comparativas siguen bloqueadas.
- URL: https://quiltoapp.com/how-to-square-up-a-quilt/
- Search Console: sí (query+page y page). Sin candidatas a mejora (ninguna con 200+ imp. y pos. ≤12) ni consultas nuevas sin página. Pendiente: items de traducción para king, twin, quilt-size-chart y fabric-conversion (100+ imp.).
- Cifras comprobadas con Python: recorte = acabado + ½″ (6→6½/16,5 cm … 18→18½/47,0 cm); marca central = mitad. Ejemplo 13″ → 12½″: ¼″ por lado. Medias 60,5/61/60,75 → 60¾″; 48,25/48,75/48,5 → 48½″. Diagonal 48×60 = √5.904 = 76,84″; 36×48 → 60″.
- Enlaces contextuales desde quilt-block-calculator y half-square-triangle-calculator (lastmod actualizado). Además, en nine-patch-quilt el pie llevaba la etiqueta «Star quilt block» apuntando a nine-patch-quilt; corregido.
- Problemas: ninguno.
