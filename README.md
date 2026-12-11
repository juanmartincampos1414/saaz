# SaaZ · Worker de ingesta WhatsApp

Bot **solo-lectura** que escucha el grupo de operaciones y manda cada mensaje al webhook
de SaaZ, que lo convierte en un **borrador** revisable en la pantalla **Ingesta**.

> ⚠️ Usa una librería no oficial (Baileys) para leer un grupo de WhatsApp. Va contra los
> términos de WhatsApp y el número **puede ser baneado**. Por eso: **número dedicado**
> (no personal), **solo lectura** (nunca postea) y **bajo volumen**.

## Qué necesitás
1. Un **número de teléfono dedicado** con WhatsApp instalado (un chip barato o un número
   virtual). Ese número tiene que estar **dentro del grupo** "EFE- OPERACIONES CERRADAS".
2. Un lugar **siempre prendido** para correrlo (Railway / Render / Fly / un VPS). No sirve
   Vercel: necesita una conexión persistente.
3. El **token** y la **URL** del webhook: están en SaaZ → **Ingesta → Configuración**
   (hay que habilitar la ingesta primero).

## Puesta en marcha (local, para probar)
```bash
cd worker
cp .env.example .env     # completá SAAZ_INGESTA_TOKEN (y opcional WA_GROUP_ID)
npm install
npm start
```
La primera vez imprime un **QR**: abrí WhatsApp en el número dedicado →
**Dispositivos vinculados → Vincular un dispositivo** → escaneá. Queda logueado y la sesión
se guarda en `./auth` (no re-escaneás salvo que cierres sesión).

### Encontrar el id del grupo
Si dejás `WA_GROUP_ID` vacío, al llegar un mensaje el worker loguea el id del grupo
(`...@g.us`). Copiá el del grupo correcto y poné `WA_GROUP_ID=...@g.us` en el `.env` para
que ignore los demás grupos. Reiniciá.

## Deploy en Render (con Docker)

Render deploya desde un repo de Git. Como el repo principal de SaaZ no está en GitHub, lo
más limpio es publicar **sólo esta carpeta** como un repo chico aparte:

```bash
cd worker
git init && git add -A && git commit -m "worker ingesta"
# creá un repo nuevo en GitHub (privado) y:
git remote add origin git@github.com:TU_USUARIO/saaz-ingesta-worker.git
git push -u origin main
```

En Render:
1. **New → Blueprint** → conectá ese repo. Render lee `render.yaml` y crea el **Background
   Worker** con el Dockerfile y un **disco** montado en `/app/auth` (persiste la sesión, no
   re-escaneás el QR en cada deploy).
2. En el servicio → **Environment**, cargá los secretos (`sync: false`):
   - `SAAZ_INGESTA_TOKEN` → el token de SaaZ (Ingesta → Configuración).
   - `WA_GROUP_ID` → dejalo vacío al principio.
   (`SAAZ_WEBHOOK_URL` y `WA_AUTH_DIR` ya vienen del blueprint.)
3. **Logs** → la primera vez aparece el **QR**: escanealo con el WhatsApp del número dedicado
   (Dispositivos vinculados → Vincular un dispositivo).
4. Cuando llegue un mensaje, el log muestra el id del grupo (`...@g.us`). Cargá ese id en
   `WA_GROUP_ID` y el servicio reinicia solo.

> El Background Worker con disco necesita plan pago (Starter). 1 GB de disco sobra.

### Alternativa: Railway / Fly / VPS
Mismo esquema: Dockerfile + volumen en `/app/auth` + las mismas variables.

## Seguridad
- El `.env` y la carpeta `auth/` **nunca** van al repo (ya están en `.gitignore`).
- Si el token se filtra, regeneralo en SaaZ (Ingesta → Configuración) y actualizá el `.env`.
