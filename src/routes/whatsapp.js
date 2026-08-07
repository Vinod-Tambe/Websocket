import { Router } from 'express';
import { getPublicState, getState, addSseClient, removeSseClient } from '../whatsapp/state.js';
import { logoutWhatsApp } from '../whatsapp/client.js';
import { sendText } from '../whatsapp/send.js';

const router = Router();

router.get('/status', (_req, res) => {
  res.json(getPublicState());
});

router.get('/qr', (_req, res) => {
  const state = getState();
  if (!state.qrDataUrl) {
    return res.status(404).json({
      error: 'No QR available',
      status: state.status,
      connected: state.status === 'connected',
    });
  }
  res.json({
    qr: state.qr,
    qrDataUrl: state.qrDataUrl,
    status: state.status,
  });
});

router.get('/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  addSseClient(res);
  const heartbeat = setInterval(() => {
    res.write(': ping\n\n');
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    removeSseClient(res);
  });
});

router.post('/send', async (req, res) => {
  try {
    const { phone, message } = req.body || {};
    const result = await sendText({ phone, message });
    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({
      ok: false,
      error: err.message || 'Failed to send message',
    });
  }
});

router.post('/logout', async (_req, res) => {
  try {
    await logoutWhatsApp();
    res.json({ ok: true, ...getPublicState() });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

export default router;
