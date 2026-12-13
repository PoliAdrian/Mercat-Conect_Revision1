# Mercat-Conect

Plataforma pública para reducir el desperdicio alimentario en los mercados municipales de València (Ruzafa, Colón, etc.).

Los puestos publican lo que les sobra cada día a precio reducido, los vecinos reciben un aviso y lo reservan para recogerlo antes del cierre. Lo que no se vende se ofrece a entidades sociales.

> **DEMO · datos inventados.** Los nombres de mercados son reales; puestos, productos, personas y ventas son ficticios.

## Demo

### Mercados Municipales (sector público)
[![Demo de Mercat-Conect — Mercados Municipales](docs/assets/demo-mercados-poster.jpg)](docs/assets/demo-mercados.mp4)

*Clic en la imagen para ver el vídeo (43 s, 1080p @ 60 fps) · [`docs/assets/demo-mercados.mp4`](docs/assets/demo-mercados.mp4).*

### Empresas de alimentación (sector privado)
[![Demo de Mercat-Conect — Empresas de alimentación](docs/assets/demo-empresas-poster.jpg)](docs/assets/demo-empresas.mp4)

*Clic en la imagen para ver el vídeo (32 s, 1080p @ 60 fps) · [`docs/assets/demo-empresas.mp4`](docs/assets/demo-empresas.mp4).*

### Resúmenes ejecutivos (1 página A4)
- **Mercados Municipales (sector público):** [`docs/mercat-conect-linea-a-mercados.pdf`](docs/mercat-conect-linea-a-mercados.pdf) (fuente: [`docs/mercat-conect-linea-a-mercados.html`](docs/mercat-conect-linea-a-mercados.html)).
- **Empresas de alimentación (sector privado):** [`docs/mercat-conect-linea-b-empresas.pdf`](docs/mercat-conect-linea-b-empresas.pdf) (fuente: [`docs/mercat-conect-linea-b-empresas.html`](docs/mercat-conect-linea-b-empresas.html)).
- **Resumen combinado:** [`docs/mercat-conect-pitch.pdf`](docs/mercat-conect-pitch.pdf) (fuente: [`docs/mercat-conect-pitch.html`](docs/mercat-conect-pitch.html)).

## Arranque

```bash
cp .env.example .env && make demo    # con Docker: levanta todo, migra y carga datos
make demo-local                      # sin Docker: PostgreSQL embebido (uv + npm)
# Abre http://localhost:5173
```

Sin Docker, `make demo-local` usa PostgreSQL en `127.0.0.1:5433` (datos en `.demo/pgdata`) y deja los logs en `.demo/`. Para parar: `make down-local`. Con Docker: `make down`.

Otros comandos: `make help`. Destacados: `make reset` (vuelve al estado inicial), `make seed SEED=43` (otro conjunto de datos), `make test`, `make e2e`.

Analítica opcional con Metabase: `docker compose --profile analytics up -d metabase` (puerto 3000).

## Documentación

- Arquitectura y decisiones: [ARQUITECTURA.md](ARQUITECTURA.md) (fuente de verdad; mapa de secciones en `docs/ARQ-MAPA.md`).
- Demo y guion: sección 17 de `ARQUITECTURA.md`.

## Estado

En fase de diseño y construcción de la demo.
