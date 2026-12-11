import "dotenv/config";
import makeWASocket, {
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  downloadMediaMessage,
  DisconnectReason,
} from "@whiskeysockets/baileys";
import { Boom } from "@hapi/boom";
import pino from "pino";
import qrcode from "qrcode-terminal";

// ─────────────────────────────────────────────────────────────────────────────
// Worker de ingesta SaaZ — SOLO LECTURA.
// Se loguea con un número dedicado de WhatsApp (escaneás un QR una vez), escucha el
// grupo configurado y manda cada mensaje al webhook de SaaZ. NUNCA postea en el grupo.
//
// Variables de entorno (ver .env.example):
//   SAAZ_WEBHOOK_URL   https://www.saaz.business/api/ingesta/whatsapp
//   SAAZ_INGESTA_TOKEN ing_xxx  (el token que muestra la pantalla de Ingesta en SaaZ)
//   WA_GROUP_ID        (opcional) 1203...@g.us — si no lo ponés, procesa TODOS los grupos
//                      y te loguea el id de cada uno para que identifiques el correcto.
//   WA_AUTH_DIR        (opcional) carpeta donde persistir la sesión (default ./auth)
// ─────────────────────────────────────────────────────────────────────────────

const WEBHOOK_URL = process.env.SAAZ_WEBHOOK_URL;
const TOKEN = process.env.SAAZ_INGESTA_TOKEN;
const GROUP_ID = process.env.WA_GROUP_ID || null;
const AUTH_DIR = process.env.WA_AUTH_DIR || "./auth";
// (Opcional) número dedicado en formato internacional, solo dígitos (ej. 5491156320221).
// Si lo ponés, el worker muestra un CÓDIGO de vinculación (8 caracteres) en vez del QR:
// en el celu → Dispositivos vinculados → Vincular un dispositivo → "Vincular con número
// de teléfono" → escribís el código. No hace falta escanear nada.
const PAIRING_NUMBER = (process.env.WA_PAIRING_NUMBER || "").replace(/[^0-9]/g, "") || null;

if (!WEBHOOK_URL || !TOKEN) {
  console.error("Falta SAAZ_WEBHOOK_URL o SAAZ_INGESTA_TOKEN. Copiá .env.example a .env y completalos.");
  process.exit(1);
}

const logger = pino({ level: process.env.LOG_LEVEL || "info" });

function textoDeMensaje(m) {
  const msg = m.message || {};
  return (
    msg.conversation ||
    msg.extendedTextMessage?.text ||
    msg.imageMessage?.caption ||
    msg.videoMessage?.caption ||
    msg.documentMessage?.caption ||
    msg.documentWithCaptionMessage?.message?.documentMessage?.caption ||
    ""
  );
}

function tipoAdjunto(m) {
  const msg = m.message || {};
  if (msg.imageMessage) return { tipo: "IMAGEN", mediaType: msg.imageMessage.mimetype || "image/jpeg" };
  if (msg.documentMessage) return { tipo: "PDF", mediaType: msg.documentMessage.mimetype || "application/pdf", nombre: msg.documentMessage.fileName };
  if (msg.documentWithCaptionMessage?.message?.documentMessage) {
    const d = msg.documentWithCaptionMessage.message.documentMessage;
    return { tipo: "PDF", mediaType: d.mimetype || "application/pdf", nombre: d.fileName };
  }
  if (msg.audioMessage) return { tipo: "AUDIO", mediaType: msg.audioMessage.mimetype || "audio/ogg" };
  return null;
}

async function enviarAlWebhook(payload) {
  try {
    const r = await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${TOKEN}` },
      body: JSON.stringify(payload),
    });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) logger.warn({ status: r.status, body }, "webhook rechazó el mensaje");
    else logger.info({ estado: body.estado, dup: body.duplicado || false }, `→ ${payload.texto?.slice(0, 48) || "(adjunto)"}`);
  } catch (e) {
    logger.error({ err: String(e) }, "no se pudo enviar al webhook");
  }
}

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
  const { version } = await fetchLatestBaileysVersion();
  const sock = makeWASocket({ version, auth: state, logger, printQRInTerminal: false, markOnlineOnConnect: false });

  sock.ev.on("creds.update", saveCreds);

  // Modo código de vinculación (si configuraste WA_PAIRING_NUMBER).
  let pairingPedido = false;
  async function pedirCodigo() {
    if (pairingPedido || !PAIRING_NUMBER) return;
    if (sock.authState.creds.registered) return;
    pairingPedido = true;
    try {
      const code = await sock.requestPairingCode(PAIRING_NUMBER);
      const lindo = code?.match(/.{1,4}/g)?.join("-") || code;
      console.log("\n========================================================");
      console.log("  CÓDIGO DE VINCULACIÓN:   " + lindo);
      console.log("  En el celu del número dedicado:");
      console.log("  WhatsApp → Dispositivos vinculados → Vincular un");
      console.log("  dispositivo → 'Vincular con número de teléfono' →");
      console.log("  escribí este código. (Caduca en ~1 min; si vence,");
      console.log("  reiniciá el servicio y aparece uno nuevo.)");
      console.log("========================================================\n");
    } catch (e) {
      pairingPedido = false;
      logger.error({ err: String(e) }, "no se pudo pedir el código de vinculación");
    }
  }
  if (PAIRING_NUMBER && !sock.authState.creds.registered) {
    setTimeout(pedirCodigo, 3000);
  }

  sock.ev.on("connection.update", (u) => {
    const { connection, lastDisconnect, qr } = u;
    if (qr) {
      if (PAIRING_NUMBER) {
        pedirCodigo();
      } else {
        console.log("\nEscaneá este QR con el WhatsApp del número dedicado (Dispositivos vinculados):\n");
        qrcode.generate(qr, { small: true });
      }
    }
    if (connection === "open") logger.info("conectado. Escuchando el grupo (solo lectura).");
    if (connection === "close") {
      const code = new Boom(lastDisconnect?.error)?.output?.statusCode;
      const salioPorLogout = code === DisconnectReason.loggedOut;
      logger.warn({ code }, salioPorLogout ? "sesión cerrada — borrá la carpeta auth y re-escaneá" : "desconectado, reintentando…");
      if (!salioPorLogout) start();
    }
  });

  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;
    for (const m of messages) {
      const jid = m.key?.remoteJid || "";
      if (!jid.endsWith("@g.us")) continue; // sólo grupos
      if (GROUP_ID && jid !== GROUP_ID) continue;
      if (!GROUP_ID) logger.info({ grupo: jid }, "mensaje de grupo (poné WA_GROUP_ID con este id para filtrar)");

      const texto = textoDeMensaje(m);
      const adj = tipoAdjunto(m);
      if (!texto && !adj) continue; // ignora stickers/reacciones/vacíos

      const adjuntos = [];
      if (adj) {
        try {
          const buf = await downloadMediaMessage(m, "buffer", {}, { logger, reuploadRequest: sock.updateMediaMessage });
          adjuntos.push({ tipo: adj.tipo, mediaType: adj.mediaType, nombre: adj.nombre || null, datosBase64: buf.toString("base64") });
        } catch (e) {
          logger.warn({ err: String(e) }, "no se pudo descargar el adjunto");
        }
      }

      await enviarAlWebhook({
        waMessageId: m.key.id,
        chatId: jid,
        remitente: m.pushName || null,
        remitenteWaId: m.key.participant || null,
        texto: texto || null,
        enviadoAt: Number(m.messageTimestamp) || Date.now(),
        adjuntos,
      });
    }
  });
}

start().catch((e) => {
  console.error("fallo al iniciar el worker:", e);
  process.exit(1);
});
