# Despliegue de prueba en Cloudflare Workers

Versión de prueba para abrir la app desde Safari en el iPhone sin depender de la red local. El código sigue en el repositorio privado; solo se sube el build (`dist/`).

- **Destino:** el Worker **existente** `geo-app` (Workers con static assets). `wrangler.jsonc` usa ese mismo nombre, así que `wrangler deploy` actualiza ese Worker y no crea otro.
- **Configuración:** `wrangler.jsonc` (sin script de Worker: solo sirve `dist/`). Vite mantiene `base: '/'`: la app se sirve en la raíz del dominio del Worker.
- **Workflow:** `.github/workflows/deploy-cloudflare.yml`. Único disparador: `workflow_dispatch` (manual). Pasos: `npm ci` → `npm run check` → `npm run build` → `cloudflare/wrangler-action@v4` con `wrangler deploy` (Wrangler fijado a 4.150.0). Si falla cualquier comprobación, no se despliega.
- **Credenciales:** solo en los secretos de GitHub Actions `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID`. Nunca en el código.

## Requisitos previos

1. El token de API de Cloudflare necesita permiso **Workers Scripts: Edit** sobre la cuenta (la plantilla "Edit Cloudflare Workers" lo incluye).
2. GitHub solo muestra el botón **Run workflow** de un workflow que existe en la **rama por defecto** del repositorio (hoy `feat/s1-geo-pipeline`; ver Settings → General → Default branch). La ejecución puede lanzarse después sobre cualquier rama que también contenga el workflow.

## Lanzar un despliegue

1. GitHub → repositorio → pestaña **Actions**.
2. En la lista de la izquierda, **Deploy to Cloudflare (manual)**.
3. **Run workflow** → elegir la rama → **Run workflow**.
4. Al terminar, el resumen de la ejecución muestra la URL (`https://geo-app.<subdominio>.workers.dev`, o el dominio configurado en el Worker).

Equivalente con GitHub CLI: `gh workflow run deploy-cloudflare.yml --ref <rama>`.

## Comprobación local (sin desplegar)

```sh
npm run build
npx wrangler@4.150.0 deploy --dry-run   # valida wrangler.jsonc y lee dist/, sin conectar con Cloudflare
```

## Notas

- La URL `workers.dev` es pública (aunque no se anuncia). Para restringirla: Cloudflare Access (Zero Trust) sobre el Worker.
- `wrangler deploy` aplica la configuración de `wrangler.jsonc`; cambios hechos a mano en el panel de Cloudflare sobre el mismo Worker (p. ej. variables) pueden sobrescribirse. Wrangler avisa si detecta diferencias.
