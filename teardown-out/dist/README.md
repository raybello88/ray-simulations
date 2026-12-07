# Simulaciones Teardown

Páginas HTML generadas con el skill **teardown**. Cada archivo es autónomo y funciona sin conexión: ábrelo en el navegador.

- `*-live.html`: página interactiva que manejas tú.
- `*-film.html`: recorrido grabado (tour animado).

## Máquinas

| Archivo | Máquina |
|---|---|
| `n200-live.html` | Caja Chevrolet N200 SC63B (5 vel + R) con motor WEG W01 1 HP: banco didáctico |
| `caja-live.html` | Caja de cambios genérica de 4 velocidades |
| `v8-live.html` | Motor V8 |
| `v6-live.html` | Motor V6 |
| `cylinder-live.html` | Cilindro |
| `horno-live.html`, `horno-film.html` | Horno |
| `sewing-live.html`, `sewing-film.html` | Máquina de coser |
| `espresso-live.html` | Cafetera espresso |
| `crispetas-live.html` | Máquina de crispetas |
| `helado-live.html` | Máquina de helado suave: cilindro congelador, batidor y ciclo de frío (valores típicos) |
| `cohete-live.html` | Cohete |
| `cessna-live.html` | Avioneta Cessna |
| `strandbeest-live.html` | Strandbeest |

## Regenerar

Se construyen desde el código fuente del skill (`../../sims/`):

```
node "C:\Users\ELITEBOOK\.claude\skills\teardown\sims\build.mjs" n200-live
```

La salida queda en `teardown-out/dist/` de la carpeta desde donde se ejecuta el comando.
