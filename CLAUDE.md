# Deployment Rules

Este repositorio tiene despliegue automático.

Repositorio Git:
https://github.com/raybello88/ray-simulations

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

5. Entregar al usuario la URL pública.

6. No preguntar si se desea conservar simulaciones antiguas.
   Siempre conservarlas.

7. No utilizar Remove-Item sobre archivos HTML de dist.
