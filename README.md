# SaaZ · Worker de ingesta WhatsApp

Bot **solo-lectura** que escucha el grupo de operaciones y manda cada mensaje al webhook
de SaaZ, que lo convierte en un **borrador** revisable en la pantalla **Ingesta**.

> ⚠️ Usa una librería no oficial (Baileys) para leer un grupo de WhatsApp. Va contra los
> términos de WhatsApp y el número **puede ser baneado**. Por eso: **número dedicado**
> (no personal), **solo lectura** (nunca postea) y **bajo volumen**.

👉 **Guía completa paso a paso (sin terminal): ver [SETUP.md](SETUP.md).**

## Qué necesitás
1. Un **número de teléfono dedicado** con WhatsApp instalado (un chip barato o un número
   virtual), **dentro del grupo** "EFE- OPERACIONES CERRADAS".
2. Un lugar **siempre prendido** para correrlo (Render, recomendado). No sirve Vercel:
   necesita una conexión persistente.
3. El **token** del webhook: está en SaaZ → **Ingesta → Configuración** (hay que habilitar
   la ingesta primero).

## Deploy en Render (recomendado, todo con clics)
Este repo ya tiene todo lo necesario (`Dockerfile` + `render.yaml`) en la raíz.

1. Entrá a <https://render.com> y **Sign in with GitHub**.
2. **New +** → **Blueprint** → elegí este repo. Render lee `render.yaml` y crea un
   **Background Worker** con el Dockerfile y un **disco** en `/app/auth` (persiste la sesión
   de WhatsApp, así no re-escaneás el QR en cada deploy). Tocá **Apply** → plan **Starter**.
3. En el servicio → **Environment**, cargá el secreto:
   - `SAAZ_INGESTA_TOKEN` → el token de SaaZ (Ingesta → Configuración).
   - `WA_GROUP_ID` → dejalo vacío al principio.
   (`SAAZ_WEBHOOK_URL` y `WA_AUTH_DIR` ya vienen del blueprint.)
4. **Logs** → la primera vez aparece un **QR**: escanealo con el WhatsApp del número dedicado
   (Dispositivos vinculados → Vincular un dispositivo). Debe decir *"conectado"*.
5. Mandá un mensaje al grupo → en los **Logs** aparece el id del grupo (`...@g.us`). Cargalo
   en `WA_GROUP_ID` (Environment) y el servicio reinicia solo, ignorando los demás grupos.

> El Background Worker con disco necesita plan pago (Starter, ~US$7/mes). 1 GB de disco sobra.

### Alternativa: Railway / Fly / VPS
Mismo esquema: Dockerfile + volumen en `/app/auth` + las mismas variables de entorno.

## Variables de entorno
| Variable | Qué es |
|---|---|
| `SAAZ_WEBHOOK_URL` | `https://www.saaz.business/api/ingesta/whatsapp` (ya viene en el blueprint). |
| `SAAZ_INGESTA_TOKEN` | Token de la organización (SaaZ → Ingesta → Configuración). **Secreto.** |
| `WA_GROUP_ID` | Id del grupo a escuchar (`...@g.us`). Vacío = escucha todos y loguea el id. |
| `WA_AUTH_DIR` | Carpeta donde se guarda la sesión de WhatsApp (en Render: `/app/auth`). |

## Probar local (opcional, para desarrollo)
Con Node instalado: `npm install` y, con un archivo `.env` armado desde `.env.example`
(completando `SAAZ_INGESTA_TOKEN`), `npm start`. Imprime el QR en la consola; la sesión queda
en `./auth`.

## Seguridad
- El `.env` y la carpeta `auth/` **nunca** van al repo (ya están en `.gitignore`).
- Si el token se filtra, regeneralo en SaaZ (Ingesta → Configuración) y actualizá la variable.
- El bot **solo lee**: nunca escribe ni postea en el grupo.
