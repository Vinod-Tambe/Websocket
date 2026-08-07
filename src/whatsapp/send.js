import { requireConnected } from './client.js';

/** Normalize phone to digits only (with country code, no +) */
export function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 10) {
    const err = new Error('Invalid phone number. Include country code, e.g. 919876543210');
    err.status = 400;
    throw err;
  }
  return digits;
}

export function toJid(phone) {
  return `${normalizePhone(phone)}@s.whatsapp.net`;
}

export async function sendText({ phone, message }) {
  const sock = requireConnected();
  if (!message || !String(message).trim()) {
    const err = new Error('Message is required');
    err.status = 400;
    throw err;
  }

  const jid = toJid(phone);
  const [result] = await sock.onWhatsApp(normalizePhone(phone));
  if (!result?.exists) {
    const err = new Error('This number is not registered on WhatsApp');
    err.status = 404;
    throw err;
  }

  const sent = await sock.sendMessage(result.jid || jid, {
    text: String(message).trim(),
  });

  return {
    ok: true,
    id: sent?.key?.id || null,
    to: result.jid || jid,
  };
}

export async function sendDocument({ phone, filePath, fileName, caption, mimetype }) {
  const sock = requireConnected();
  const jid = toJid(phone);

  const [result] = await sock.onWhatsApp(normalizePhone(phone));
  if (!result?.exists) {
    const err = new Error('This number is not registered on WhatsApp');
    err.status = 404;
    throw err;
  }

  const { createReadStream } = await import('fs');
  const sent = await sock.sendMessage(result.jid || jid, {
    document: createReadStream(filePath),
    fileName: fileName || 'document.pdf',
    mimetype: mimetype || 'application/pdf',
    caption: caption || undefined,
  });

  return {
    ok: true,
    id: sent?.key?.id || null,
    to: result.jid || jid,
  };
}
