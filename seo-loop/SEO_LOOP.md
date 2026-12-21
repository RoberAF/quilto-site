# Bucle SEO diario — quiltoapp.com

Lo ejecuta cada mañana una tarea programada en la nube de Claude Code. **Una ejecución = como mucho UNA página nueva, UNA traducción o UNA mejora.** La web es HTML estático sin paso de compilación, así que cada página se escribe a mano a partir de una página hermana.

## El método

El método junta lo que comparten tres creadores de apps con tráfico orgánico:

- **Rasty Turek (Vaultaire):**
  - Una página al día, sacada de Search Console: consultas con impresiones y pocos clics.
  - Herramientas web gratis, cada una con su página explicativa.
  - Enlazado desde páginas que ya posicionan.
  - Todo traducido.
- **Ivan Terekhin (Math Zen):**
  - Constancia diaria.
  - Familias fijas de páginas.
  - 11 idiomas.
  - Envío a Bing en cada publicación.
- **Viksva:**
  - Calculadoras que llevan a la app.
  - Guías de 800 a 2.000 palabras con tablas y FAQ.
  - Páginas de comparativa.
  - Localización masiva con hreflang completo.

## Paso 0 — Contexto

- `HOY=$(TZ=America/New_York date +%F)` y `DIA=$(TZ=America/New_York date +%u)`, donde 1 es lunes y 7 es domingo.
- Lee:
  - `seo-loop/backlog.json`
  - Las últimas 10 entradas de `seo-loop/LOG.md`
  - El `index.html` raíz, que tiene la lista de calculadoras

## Paso 1 — Search Console, si está disponible

Si tienes la herramienta `get_search_console_performance` de OpenSEO, haz dos llamadas con `projectId: "73db610a-2e73-41ea-8adc-d6f55be45f60"` y `dateRange: "last_28_days"`:

- `dimensions: ["query","page"]`, `rowLimit: 500`
- `dimensions: ["page"]`

Si no está, sigue sin ella y apúntalo en el log.

- **Consultas sin página propia.** Si una consulta tiene 20 impresiones o más, posición media por encima de 10 y ninguna página que la responda, añádela al principio del backlog con `"source": "gsc"`. Antes, mira si es mejor mejorar una página existente (`kind: "improve"`) que crear otra URL.
- **Páginas para traducir.** Una página inglesa con 100 impresiones o más en 28 días, y que aún no esté traducida, genera items `kind: "translation"`, uno por idioma de `translation_order`, con `"en_slug"`.
- **Candidatas a mejora.** Una página es candidata si tiene 200 impresiones o más, posición 12 o mejor y CTR por debajo del 1,5 %.

## Paso 2 — Elige la tarea de hoy

| Día | Tarea |
|---|---|
| Martes y jueves | La primera `translation` pendiente. Si no hay ninguna, el siguiente item. |
| Domingo | La mejor candidata a mejora o el primer `improve`. Si no hay ninguno, el siguiente item. |
| Resto | El primer item `todo` que no sea `translation` |


**Si el item elegido es una comparación** (`format` `listicle` o `vs`) y no se puede verificar, **no te pares**: pasa al siguiente item normal del mismo tipo. Ver «Bloqueos».

### Bloqueos

- Si una fuente no se puede abrir (error de red, `ENOTFOUND`, 404 o bloqueo), **no la sustituyas por memoria** y **no te pares**.
- Marca el item en `seo-loop/backlog.json` como `"status": "blocked"` con `"blocked_reason": "<fuente y error>"`.
- Luego haz el siguiente item del mismo tipo que sí se pueda verificar, y regístralo todo en `LOG.md`.
- Un item `blocked` no vuelve a salir hasta que una persona lo ponga en `todo`.

### A. Guía, tamaño o calculadora nueva

1. **Plantilla.**
   - Para `guide` y `size`, copia la estructura de `queen-quilt-size/index.html`.
   - Para `calculator`, usa `quilt-binding-calculator/index.html`.
   - Conserva siempre cabecera, migas de pan, el bloque `aside.cta` de la app, «Related calculators», el pie, el smart banner y los mismos tipos de JSON-LD que la hermana: FAQPage, BreadcrumbList y el de la app.
2. **Contenido.** En inglés de EE. UU.
   - La respuesta directa va en el primer párrafo (`p.lead`), con la cifra en negrita.
   - Una tabla cuando haya medidas.
   - Matemáticas mostradas paso a paso.
   - De 3 a 5 FAQ que sean preguntas reales de la gente.
   - De 800 a 1.800 palabras.
   - Pulgadas y cm.
   - Las cifras tienen que ser correctas: hazlas tú y compruébalas dos veces.
   - Prohibido:
     - inventar estadísticas o testimonios
     - nombres de patrones con copyright
3. **SEO de la página.**
   - `title`, H1 y meta description con la keyword del backlog.
   - `title` de 65 caracteres como mucho, terminado en « | Quilto».
   - Canonical `https://quiltoapp.com/<slug>/`.
   - Las `og:` coherentes con lo anterior.
4. **Calculadoras.**
   - JS sin dependencias, dentro de la página, como las hermanas.
   - Prueba la lógica con `node -e` y al menos tres casos calculados a mano. Apunta los casos en el log.
5. **Enlazar.** Ejecuta:

   ```bash
   python3 seo-loop/site_tool.py add <slug> --label "<etiqueta>" --kind <guide|calculator|size> --blurb "<una línea>" --date $HOY
   ```

   Esto mete la página en el pie de todas las páginas, en la portada y en `sitemap.xml`.

   Después añade a mano un enlace contextual, dentro del texto, desde 2 o 3 páginas relacionadas que ya existan. Para una guía de binding, por ejemplo, desde `quilt-binding-calculator`.

### Páginas de comparación (items con `"format": "listicle"` o `"vs"`)

Es el formato de Vaultaire («7 best photo vault apps», «Vaultaire vs Keepsafe») y de Bookmode («Goodreads alternative»), pero en versión honesta. Se hacen como una guía A, con la plantilla `queen-quilt-size`, y con estas reglas añadidas:

- **Estructura:**
  - respuesta rápida;
  - «How we picked», con criterios concretos (plataformas, precio, si diseña, si calcula tela, si funciona sin conexión…);
  - tabla comparativa;
  - un `<h2>` por herramienta;
  - FAQ.
- **Número de herramientas:** entre 5 y 8.
- **Quilto** sale en la lista con una frase que diga que es nuestra app y con sus limitaciones reales.
- **Datos de las otras herramientas:** precio, plataformas y funciones se sacan solo de su web oficial o de su página del App Store, abiertas en esta ejecución, con «as of <Month YYYY>». Lo que no puedas comprobar no se escribe.
- **NUNCA:**
  - valoraciones con estrellas ni número de reseñas, de ninguna app;
  - citas de usuarios;
  - schema `AggregateRating`.

  `seo-loop/forbidden.txt` lo bloquea.
- **Páginas «Quilto vs X»:**
  - empiezan diciendo para quién es mejor X;
  - no traen ningún ataque;
  - incluyen un apartado de «how to switch» solo si de verdad se puede importar o exportar.
- **Schema:** se puede usar `ItemList`.

### B. Mejora (`improve` o candidata de Search Console)

- **Edita la página existente** según las `notes` o las consultas reales que tenga: title, meta, una H2 nueva, una tabla, FAQ en el HTML y en el JSON-LD.
- **No cambies la URL.**
- Actualiza `lastmod` en `sitemap.xml`.

### C. Traducción (`translation`)

1. **Ruta.** `<lang>/<slug-traducido>/index.html`.
   - El slug va en el idioma, por ejemplo `de/quilt-binding-rechner/`.
   - En `ja`, usa una transliteración en ASCII.
2. **Qué traducir.** Copia la página inglesa y traduce todo:
   - `lang` del `<html>`
   - title, meta, H1 y textos
   - los textos del JS (etiquetas y resultados)
   - las FAQ del HTML y del JSON-LD
   - el `inLanguage` del JSON-LD

   Unidades: en `de`, `fr`, `es`, `pt-BR` y `ja`, primero cm y luego pulgadas. Los nombres de bloques y precortados van como los usa cada país (en alemán, «Fat Quarter» se queda igual). Registro informal, como las páginas de soporte de cada idioma.
3. **Rutas.** La página está un nivel más profunda, así que todos los `href` y `src` relativos llevan un `../` más.
   - Los enlaces a calculadoras que aún no están traducidas apuntan a la versión inglesa.
4. **Canonical.** `https://quiltoapp.com/<lang>/<slug-traducido>/`.
5. **Enlazar.** Ejecuta:

   ```bash
   python3 seo-loop/site_tool.py translation <en_slug> <lang> <lang>/<slug-traducido> --date $HOY
   ```

   Esto pone el hreflang recíproco y añade la URL al sitemap.

   Después enlaza la página desde la portada de ese idioma (`<lang>/index.html`). Si no tiene sección de calculadoras, crea una lista sencilla «Rechner» / «Calculatrices» / «Calculadoras» / «Calculadoras» / «計算ツール» antes del pie.

## Paso 3 — Validar

Tiene que salir sin errores; los avisos se pueden revisar.

```bash
python3 .github/scripts/seo_check.py --root . --site https://quiltoapp.com --sitemap sitemap.xml --forbid seo-loop/forbidden.txt <ruta>/index.html index.html
```

## Paso 4 — Publicar

```bash
git checkout -b claude/seo-$HOY
git add -A
git commit -m "feat(seo): <slug> — <keyword>"
git push -u origin claude/seo-$HOY
```

- **Nunca hagas push a `main`.** El workflow `seo-loop.yml` vuelve a validar, fusiona, despliega con `deploy.yml` y avisa a IndexNow.
- Marca el item como `"status": "done", "date": HOY` y añade una entrada a `seo-loop/LOG.md`, en el mismo commit. La entrada lleva:
  - fecha
  - tarea
  - URL
  - keyword y volumen
  - si se usó Search Console
  - casos probados en las calculadoras
  - problemas

## Reglas duras

- **Solo puedes tocar** páginas HTML del sitio, `sitemap.xml`, `seo-loop/backlog.json` y `seo-loop/LOG.md`.
  - Nada de `assets/site.css`, workflows ni scripts.
  - Si hace falta cambiar CSS o una herramienta, escríbelo en el log como «Necesita humano».
- **Si la validación falla dos veces,** no publiques la página. Sube solo el `LOG.md` con el motivo por una rama `claude/seo-`.
- **Una tarea por ejecución.** No reescribas páginas que ya posicionan en el top 5 salvo para añadir.
- **Comparativas (`quilt-design-apps`).** Solo hechos sacados de las páginas públicas de cada producto, con la fecha. Nada de precios ni funciones inventadas, y nada de desprestigiar a nadie.
