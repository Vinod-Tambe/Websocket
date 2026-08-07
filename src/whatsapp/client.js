import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  Browsers,
} from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import qrcode from 'qrcode';
import pino from 'pino';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { setState, broadcast, getState } from './state.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUTH_DIR = path.join(__dirname, '../../auth_info');

const logger = pino({ level: 'silent' });

let sock = null;
let reconnectTimer = null;
let isLoggingOut = false;

export function getSocket() {
  return sock;
}

async function clearAuth() {
  try {
    await fs.promises.rm(AUTH_DIR, { recursive: true, force: true });
  } catch {
    /* ignore */
  }
}

export async function startWhatsApp() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  await fs.promises.mkdir(AUTH_DIR, { recursive: true });

  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
  const { version } = await fetchLatestBaileysVersion();

  setState({
    status: 'connecting',
    qr: null,
    qrDataUrl: null,
    lastError: null,
  });

  sock = makeWASocket({
    version,
    auth: state,
    logger,
    browser: Browsers.ubuntu('WhatsApp App'),
    syncFullHistory: false,
    markOnlineOnConnect: false,
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      const qrDataUrl = await qrcode.toDataURL(qr, {
        margin: 2,
        width: 320,
        color: { dark: '#0f172a', light: '#ffffff' },
      });
      setState({
        status: 'qr',
        qr,
        qrDataUrl,
        user: null,
        connectedAt: null,
      });
      broadcast({ type: 'qr', qrDataUrl });
    }

    if (connection === 'open') {
      const user = sock.user
        ? {
            id: sock.user.id,
            name: sock.user.name || sock.user.verifiedName || null,
          }
        : null;
      setState({
        status: 'connected',
        qr: null,
        qrDataUrl: null,
        user,
        connectedAt: new Date().toISOString(),
        lastError: null,
      });
      console.log('[whatsapp] connected', user?.id || '');
    }

    if (connection === 'close') {
      const statusCode =
        lastDisconnect?.error instanceof Boom
          ? lastDisconnect.error.output?.statusCode
          : lastDisconnect?.error?.output?.statusCode;

      const loggedOut = statusCode === DisconnectReason.loggedOut;

      if (isLoggingOut || loggedOut) {
        isLoggingOut = false;
        await clearAuth();
        sock = null;
        setState({
          status: 'logged_out',
          qr: null,
          qrDataUrl: null,
          user: null,
          connectedAt: null,
          lastError: 'Logged out. Scan QR again.',
        });
        reconnectTimer = setTimeout(() => {
          startWhatsApp().catch((err) => {
            console.error('[whatsapp] restart after logout failed', err);
          });
        }, 1000);
        return;
      }

      const message =
        lastDisconnect?.error?.message ||
        `Disconnected (code ${statusCode ?? 'unknown'})`;

      setState({
        status: 'disconnected',
        user: null,
        connectedAt: null,
        lastError: message,
      });

      console.log('[whatsapp] connection closed, reconnecting...', message);
      reconnectTimer = setTimeout(() => {
        startWhatsApp().catch((err) => {
          console.error('[whatsapp] reconnect failed', err);
          setState({ status: 'disconnected', lastError: err.message });
        });
      }, 3000);
    }
  });

  sock.ev.on('messages.upsert', ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const msg of messages) {
      if (msg.key.fromMe) continue;
      const from = msg.key.remoteJid;
      const text =
        msg.message?.conversation ||
        msg.message?.extendedTextMessage?.text ||
        '';
      if (text) {
        console.log(`[whatsapp] message from ${from}: ${text}`);
        broadcast({
          type: 'message',
          from,
          text,
          at: new Date().toISOString(),
        });
      }
    }
  });

  return sock;
}

export async function logoutWhatsApp() {
  isLoggingOut = true;
  try {
    if (sock) {
      await sock.logout();
    }
  } catch {
    /* force clear below */
  }
  sock = null;
  await clearAuth();
  setState({
    status: 'logged_out',
    qr: null,
    qrDataUrl: null,
    user: null,
    connectedAt: null,
    lastError: 'Logged out. Scan QR again.',
  });
  await startWhatsApp();
}

export function requireConnected() {
  const current = getState();
  if (current.status !== 'connected' || !sock) {
    const err = new Error('WhatsApp is not connected. Scan the QR code first.');
    err.status = 409;
    throw err;
  }
  return sock;
}
