/** Shared in-memory WhatsApp connection state for API + SSE clients */

const state = {
  status: 'starting', // starting | qr | connecting | connected | disconnected | logged_out
  qr: null,
  qrDataUrl: null,
  user: null,
  lastError: null,
  connectedAt: null,
};

const sseClients = new Set();

export function getState() {
  return { ...state };
}

export function setState(partial) {
  Object.assign(state, partial);
  broadcast({ type: 'status', ...getPublicState() });
}

export function getPublicState() {
  return {
    status: state.status,
    connected: state.status === 'connected',
    user: state.user,
    hasQr: Boolean(state.qr),
    lastError: state.lastError,
    connectedAt: state.connectedAt,
  };
}

export function broadcast(payload) {
  const data = `data: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(data);
    } catch {
      sseClients.delete(res);
    }
  }
}

export function addSseClient(res) {
  sseClients.add(res);
  res.write(`data: ${JSON.stringify({ type: 'status', ...getPublicState() })}\n\n`);
  if (state.qrDataUrl) {
    res.write(`data: ${JSON.stringify({ type: 'qr', qrDataUrl: state.qrDataUrl })}\n\n`);
  }
}

export function removeSseClient(res) {
  sseClients.delete(res);
}
