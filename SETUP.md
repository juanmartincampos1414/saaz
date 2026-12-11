# Ingesta WhatsApp — Guía paso a paso (lo que tenés que hacer vos)

Esta guía es para **una financiera** (modelo A: un número + un worker por financiera).
Para sumar otra financiera después, repetís lo mismo con otro número y otro token (ver el final).

Tiempo estimado la primera vez: ~30–45 min.

---

## Resumen (las 5 etapas)
1. Conseguir un número de WhatsApp dedicado y meterlo al grupo.
2. Habilitar la ingesta en SaaZ y copiar el **token**.
3. Subir la carpeta `worker/` a un repo de GitHub.
4. Deployar el worker en Render y escanear el QR.
5. Fijar el grupo y probar.

> La key de IA en Vercel ya la cargaste ✅ — eso no hay que volver a tocarlo.

---

## Etapa 1 — Número de WhatsApp dedicado

**Por qué dedicado:** el bot se loguea como un dispositivo de ese número. No uses el personal
de nadie (hay riesgo de que WhatsApp banee el número por usar un cliente no oficial).

1. Conseguí un **chip nuevo** (uno prepago barato sirve) o un **número virtual** con WhatsApp.
2. Poné ese chip en un celular (o usá un celu viejo), instalá **WhatsApp** y activalo con ese número.
3. **Agregá ese número al grupo** "EFE- OPERACIONES CERRADAS":
   - Pedile a alguien que ya sea administrador del grupo que lo agregue, **o**
   - Si vos sos admin, agregalo desde Info del grupo → Añadir participante.
4. Dejá ese celular con el chip **prendido y con internet** (el bot usa la sesión vinculada;
   si el teléfono queda offline muchos días, WhatsApp puede cortar la sesión).

✅ Listo cuando: el número dedicado está dentro del grupo y ves los mensajes del grupo en él.

---

## Etapa 2 — Habilitar la ingesta en SaaZ

1. Entrá a SaaZ (https://www.saaz.business) con tu usuario (OWNER o ADMIN).
2. En el menú de la izquierda, entrá a **Ingesta (WhatsApp)**.
3. Se abre el panel **Configuración de la ingesta**. Ahí:
   - Tildá **Habilitar ingesta por WhatsApp**.
   - Elegí el **modo**:
     - **Siempre revisión humana** → nada impacta sin que alguien confirme (recomendado para arrancar).
     - **Auto-confirmar alta confianza** → las operaciones muy claras se cargan solas; el resto va a la cola. (Podés ajustar el umbral.)
   - El campo **ID del grupo** dejalo vacío por ahora (lo completás en la Etapa 5).
   - Tocá **Guardar configuración**.
4. Al guardar aparece el recuadro **"Para configurar el bot (worker)"** con:
   - **Webhook URL**: `https://www.saaz.business/api/ingesta/whatsapp`
   - **Token**: tocá **Ver** y **copialo**. Empieza con `ing_...`.
     ⚠️ Es un secreto: guardalo en un lugar seguro (gestor de contraseñas). No lo compartas ni lo subas a ningún repo.

✅ Listo cuando: tenés el **token** copiado.

---

## Etapa 3 — Subir el worker a GitHub (todo por la web, sin terminal)

Render deploya desde un repo de Git. Vamos a subir los archivos del worker a un repo privado
**arrastrándolos en la web de GitHub** (no hace falta la terminal).

> Te paso aparte un ZIP (`saaz-ingesta-worker.zip`) con exactamente los archivos que hay que
> subir. Hacele doble clic para descomprimirlo: queda una carpeta `saaz-ingesta-worker`.

1. Creá una cuenta en https://github.com/signup si no tenés.
2. Creá un repo nuevo **privado**: arriba a la derecha **+** → **New repository**.
   - Repository name: `saaz-ingesta-worker`
   - Elegí **Private**
   - **No** tildes "Add a README". Tocá **Create repository**.
3. En la página del repo recién creado, tocá el link **"uploading an existing file"**
   (o **Add file → Upload files**).
4. Abrí la carpeta `saaz-ingesta-worker` que descomprimiste y **seleccioná todos los archivos
   de adentro** (Dockerfile, render.yaml, index.js, package.json, package-lock.json, etc.) y
   **arrastralos** a la zona de GitHub que dice "Drag files here".
   - Si algún archivo que empieza con punto (`.gitignore`, `.dockerignore`, `.env.example`) no
     aparece en el Finder, no importa: no son imprescindibles.
5. Abajo tocá **Commit changes**.

✅ Listo cuando: en el repo ves los archivos listados (al menos `Dockerfile`, `render.yaml`,
   `index.js`, `package.json`, `package-lock.json`).

---

## Etapa 4 — Deployar en Render

1. Creá una cuenta en https://render.com (podés entrar con GitHub, es lo más fácil).
2. Autorizá a Render a ver tu repo `saaz-ingesta-worker` (si entraste con GitHub te lo pide).
3. En Render: **New +** → **Blueprint**.
4. Elegí el repo `saaz-ingesta-worker`. Render detecta el archivo `render.yaml` y te muestra
   que va a crear un **Background Worker** llamado `saaz-ingesta-worker`. Tocá **Apply**.
5. Render te va a pedir confirmar el **plan**: elegí **Starter** (es pago, ~US$7/mes; se
   necesita porque el worker corre 24/7 y usa un disco de 1 GB para la sesión de WhatsApp).
6. Cuando el servicio esté creado, entrá a él → pestaña **Environment** y cargá los secretos:
   - `SAAZ_INGESTA_TOKEN` = el token `ing_...` que copiaste en la Etapa 2.
   - `WA_GROUP_ID` = **dejalo vacío** por ahora.
   (`SAAZ_WEBHOOK_URL` y `WA_AUTH_DIR` ya vienen puestos del blueprint.)
   Guardá. El servicio se redeploya solo.

✅ Listo cuando: en la pestaña **Logs** el servicio arranca sin errores.

---

## Etapa 5 — Vincular el número (escanear el QR) y fijar el grupo

### 5a. Escanear el QR
1. En Render, entrá a tu worker → pestaña **Logs**. La primera vez vas a ver un **código QR**
   dibujado en los logs (y el texto "Escaneá este QR…").
2. Agarrá el celular del **número dedicado** → WhatsApp → **Configuración** → **Dispositivos
   vinculados** → **Vincular un dispositivo**.
3. Apuntá la cámara al QR que está en los logs de Render.
4. En los logs tiene que aparecer: **"conectado. Escuchando el grupo (solo lectura)."**

> Si el QR expira antes de escanearlo, Render imprime uno nuevo en los logs; o reiniciá el
> servicio (Manual Deploy → Restart) para forzar uno nuevo.

### 5b. Encontrar y fijar el ID del grupo
1. Mandá **cualquier mensaje** en el grupo "EFE- OPERACIONES CERRADAS".
2. En los logs del worker vas a ver una línea tipo:
   `mensaje de grupo { grupo: "120363XXXXXXXX@g.us" }`
3. Copiá ese id (`...@g.us`).
4. En Render → tu worker → **Environment** → `WA_GROUP_ID` = ese id → **Save**.
   El servicio reinicia solo. A partir de ahí **ignora los demás grupos** y sólo procesa ese.
   *(Opcional: cargá también ese id en SaaZ → Ingesta → Configuración → "ID del grupo".)*

✅ Listo cuando: `WA_GROUP_ID` está cargado con el id del grupo correcto.

---

## Etapa 6 — Probar de punta a punta

1. En el grupo de WhatsApp, mandá un mensaje de prueba, por ejemplo:
   `le compré a bosch 5000 en 1680`
2. Esperá unos segundos y entrá a SaaZ → **Ingesta (WhatsApp)**.
3. Tiene que aparecer un **borrador** con el mensaje original y los campos completados por la IA
   (tipo, canal, monto, TC…).
4. Revisá/corregí: elegí el **cliente** si no lo resolvió solo, ajustá lo que haga falta, y
   tocá **Confirmar**.
5. La operación queda creada de verdad (podés verla en **Operaciones de caja**).
   - La primera vez que asociás un apodo ("bosch") a un cliente, el sistema lo **aprende**: la
     próxima vez ya lo resuelve solo.

🎉 Si esto funciona, ya está andando. El equipo sigue cargando igual por WhatsApp y vos (o
quien tenga permiso) revisás la cola en Ingesta en vez de consolidar todo a mano.

---

## Uso diario
- El equipo manda las operaciones al grupo **como siempre**.
- En **Ingesta** se van juntando los borradores. Revisás, confirmás (o descartás lo que es charla).
- Si pusiste modo **Auto-confirmar**, las muy claras se cargan solas y en la cola quedan sólo las dudosas.

---

## Problemas comunes
- **No aparecen borradores:** revisá los logs del worker (¿dice "conectado"?), que `WA_GROUP_ID`
  sea el correcto, y que la ingesta esté **Habilitada** en SaaZ. Si el log dice 401, el token
  está mal (regeneralo en SaaZ y actualizalo en Render).
- **Pide escanear el QR de nuevo seguido:** asegurate de que el disco esté montado (viene en el
  blueprint) y que el celular del número no esté mucho tiempo offline.
- **Sesión cerrada / "logged out":** borrá el disco/carpeta `auth` en Render y re-escaneá el QR.
- **Banearon el número:** conseguí un número nuevo y repetí las Etapas 1, 4-blueprint (mismo
  repo) y 5. El token y los datos en SaaZ no se tocan.
- **La IA entiende mal:** corregí a mano en la cola; con el uso aprende los apodos. Si querés,
  avisame y afinamos las instrucciones de extracción.

---

## Para agregar OTRA financiera (modelo A)
Repetís para la nueva financiera:
1. Otro **número dedicado** en **su** grupo.
2. En **su** cuenta de SaaZ: Ingesta → habilitar → copiar **su** token.
3. **Otro** servicio en Render (podés usar el mismo repo del worker) con **su** token y **su**
   `WA_GROUP_ID`.

Cada financiera queda aislada: su número, su worker, su token. Si a una le pasa algo, las demás siguen.
