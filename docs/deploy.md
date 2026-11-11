# Despliegue de prueba en Cloudflare Workers

Versión de prueba para abrir la app desde Safari en el iPhone sin depender de la red local. El código sigue en el repositorio privado; solo se sube el build (`dist/`).

- **Destino:** el Worker **existente** `geo-app` (Workers con static assets). `wrangler.jsonc` usa ese mismo nombre, así que `wrangler deploy` actualiza ese Worker y no crea otro.
- **Configuración:** `wrangler.jsonc` (sin script de Worker: solo sirve `dist/`). Vite mantiene `base: '/'`: la app se sirve en la raíz del dominio del Worker.
- **Workflow:** `.github/workflows/deploy-cloudflare.yml`. Único disparador: `workflow_dispatch` (manual). Pasos: `npm ci` → `npm run check` → `npm run build` → `cloudflare/wrangler-action@v4` con `wrangler deploy` (Wrangler fijado a 4.150.0). Si falla cualquier comprobación, no se despliega.
- **Credenciales:** solo en los secretos de GitHub Actions `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID`. Nunca en el código.

## Requisitos previos

1. El token de API de Cloudflare necesita permiso **Workers Scripts: Edit** sobre la cuenta (la plantilla "Edit Cloudflare Workers" lo incluye).
2. GitHub solo muestra el botón **Run workflow** de un workflow que existe en la **rama por defecto** del repositorio (hoy `main`, que no contiene este workflow; ver Settings → General → Default branch). La ejecución puede lanzarse después sobre cualquier rama que también contenga el workflow.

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

## Beta S6 Rutas (Worker aparte `geo-app-rutas`)

Beta privada de S6 Rutas en un Worker **independiente**: `geo-app` (versión de prueba anterior) no se toca. Primer despliegue: 2026-11-11, desde `feat/s6-rutas` (`c61da95`), versión `bf9c433e`.

- **URL:** https://geo-app-rutas.jontoledo2000.workers.dev (pública aunque no se anuncie; para restringirla, Cloudflare Access).
- **Configuración:** `wrangler.rutas.jsonc`: nombre fijo `geo-app-rutas`, solo `workers.dev`, sin rutas, dominios propios, triggers ni bindings, sin URLs de vista previa por versión. El workflow de GitHub Actions y `wrangler.jsonc` siguen apuntando solo a `geo-app`.
- **Progreso:** cada URL es un origen distinto, con su propio progreso en el navegador. Para llevar el progreso de la versión anterior a la beta: Copia de seguridad → Exportar en la versión anterior e Importar en la beta (la beta lee el esquema 1). No al revés: la versión anterior no lee el esquema 2.

Repetir el despliegue (a mano, desde la máquina de desarrollo):

```sh
git status                      # rama feat/s6-rutas (u otra a probar), árbol limpio
npm run check && npm run build
npx wrangler@4.150.0 whoami     # si no hay sesión: npx wrangler@4.150.0 login
npx wrangler@4.150.0 deploy --config wrangler.rutas.jsonc --dry-run   # nombre geo-app-rutas, sin bindings
npx wrangler@4.150.0 deploy --config wrangler.rutas.jsonc
npx wrangler@4.150.0 deployments list --name geo-app                  # geo-app no ha cambiado
```

Comprobación posterior: `node scripts/browser/path.mjs scripts/browser/out https://geo-app-rutas.jontoledo2000.workers.dev/`. Volver atrás: `npx wrangler@4.150.0 rollback --config wrangler.rutas.jsonc` (solo afecta a la beta).
