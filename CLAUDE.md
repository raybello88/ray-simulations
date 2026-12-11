# Deployment Rules

Este repositorio tiene despliegue automático.

Repositorio Git:
https://github.com/raybello88/ray-simulations

Despliegue:
Netlify conectado al repositorio anterior.

URL base de Netlify (sitio de producción): https://ray-simulations-guix.netlify.app
`netlify.toml` publica `teardown-out/dist` sin build: cada simulación queda en `https://ray-simulations-guix.netlify.app/<nombre>.html` y la portada `index.html` las lista todas. Al crear una simulación nueva, agrégala a `teardown-out/dist/index.html`.

Reglas obligatorias:

1. Toda simulación final debe guardarse en:
   teardown-out/dist/

2. Nunca borrar HTML existentes de:
   teardown-out/dist/

3. Cuando una simulación quede validada:
   - git add .
   - git commit
   - git push origin main

4. Después del push:
   - asumir que Netlify realizará el despliegue.

5. Entregar al usuario la URL pública, que es SIEMPRE la URL de Netlify.

6. No preguntar si se desea conservar simulaciones antiguas.
   Siempre conservarlas.

7. No utilizar Remove-Item sobre archivos HTML de dist.

## Por defecto: toda consulta se vuelve simulación

Toda consulta sobre cómo funciona una máquina, equipo, proceso industrial o sistema se responde, por defecto,
con una simulación interactiva de la skill Teardown (`<nombre>-live.html`), publicada en Netlify con el flujo
de abajo. Se aplican igual la verificación previa: si la publicación en Netlify no se puede verificar, detenerse
y pedir la intervención del usuario.

## Publicación: solo Netlify

La única infraestructura de publicación es este repositorio Git con Netlify. Está prohibido usar:

- Claude Artifacts
- URLs de Claude (claude.ai)
- GitHub Pages
- Sistemas alternativos de despliegue
- Soluciones temporales de vista previa

No se generan ni se proponen enlaces de Claude Artifacts ni de GitHub Pages, y no se crean sistemas
alternativos de alojamiento.

Cuando el usuario pida publicar una simulación, el flujo es siempre:

Generar HTML → Guardar en teardown-out/dist → Commit → Push a origin main → Esperar despliegue de Netlify → Entregar URL de Netlify

Tampoco se dejan simulaciones solamente locales: un enlace `file:///` no es una entrega.

### Antes de crear cualquier simulación nueva, verificar

1. Existe `netlify.toml` en la raíz del repositorio.
2. El remoto es raybello88/ray-simulations: `git remote -v` → `https://github.com/raybello88/ray-simulations.git`.
3. La carpeta de publicación es `teardown-out/dist`: `netlify.toml` dice `publish = "teardown-out/dist"`.
4. Estado del repositorio: `git status -sb` en `main`, sin cambios ajenos pendientes, al día con `origin/main`.
5. La publicación en Netlify se puede verificar: la URL base de arriba está anotada y responde 200.
   Si no se puede verificar, detenerse y pedir la intervención del usuario antes de seguir.
6. Nunca se generan enlaces de Claude Artifacts, bajo ninguna circunstancia.

### Después de generar la simulación

1. El archivo principal se llama `<nombre>-live.html` y queda en `teardown-out/dist/`.
2. Agregarlo a la portada `teardown-out/dist/index.html`, que lista todas las simulaciones disponibles.
3. `git add .` → `git commit` → `git push origin main`.
4. Verificar que GitHub recibió el archivo: `git ls-tree origin/main teardown-out/dist/<nombre>-live.html`
   y la URL raw de GitHub devuelve 200 con el tamaño correcto.
5. Comprobar que `https://ray-simulations-guix.netlify.app/<nombre>-live.html` devuelve 200 y entregar únicamente esa URL.
   Siempre el mismo sitio de Netlify, el asociado a raybello88/ray-simulations.
6. Si Netlify no está conectado (la página da 404 después del push), detenerse e indicar
   exactamente qué configuración falta: importar el repositorio en app.netlify.com (Add new project → Import an
   existing project → GitHub → raybello88/ray-simulations, rama `main`, base directory vacío, build command vacío,
   publish directory `teardown-out/dist`) y anotar aquí la URL del sitio.

8. Todas las simulaciones generadas con la skill Teardown deben usar la plantilla responsive para móvil y escritorio:
   - Meta viewport: `<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">` (la pone `sims/build.mjs`).
   - `html, body` sin margen ni padding, al 100 % y sin scroll (`sims/kit/style.css` y `sims/kit/responsive.js`).
   - Cada página en vivo crea `createResponsive({app, W, H, ui})` de `sims/kit/responsive.js` justo después de la consola,
     su `fit()` usa `scale = rs.fit()` antes de `st.resize(...)`, y se recalcula en cada `resize` de la ventana.
   - Cada slider de la consola se registra también con `rs.slider({name, set, get, text})` y el chip del tour con `rs.tour(tourChip)`.
   - Móvil y tableta (ancho < 768 px, o pantalla táctil de menos de 1400 px de ancho): la consola cabe a lo ancho y debajo (o a la derecha
     en horizontal) aparece un panel táctil con todos los botones a 44 px o más, sliders grandes, texto legible y sin scroll horizontal.
   - Escritorio: la apariencia actual no cambia.

## Responsive Design Rules

Todas las simulaciones deben:

- funcionar en Desktop, Tablet y Mobile
- incluir meta viewport
- evitar scroll horizontal
- tener controles táctiles utilizables
- mantener proporciones del escenario sin deformar la geometría
- escalar el escenario completo en lugar de estirar individualmente el canvas

Verificar cada simulación nueva o modificada en: móvil vertical 390×844, móvil horizontal 844×390,
tableta vertical 768×1024, tableta horizontal 1180×820 (táctil) y escritorio 1440×900.
