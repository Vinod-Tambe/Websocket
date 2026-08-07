const statusDot = document.getElementById('statusDot');
const statusLabel = document.getElementById('statusLabel');
const statusMeta = document.getElementById('statusMeta');
const statusError = document.getElementById('statusError');
const qrImage = document.getElementById('qrImage');
const qrPlaceholder = document.getElementById('qrPlaceholder');
const sendForm = document.getElementById('sendForm');
const sendBtn = document.getElementById('sendBtn');
const logoutBtn = document.getElementById('logoutBtn');
const formResult = document.getElementById('formResult');
const eventLog = document.getElementById('eventLog');
const clearLogBtn = document.getElementById('clearLogBtn');

const STATUS_TEXT = {
  starting: 'Starting…',
  connecting: 'Connecting…',
  qr: 'Scan QR code',
  connected: 'Connected',
  disconnected: 'Disconnected',
  logged_out: 'Logged out',
};

function logEvent(title, detail = '') {
  const li = document.createElement('li');
  const time = new Date().toLocaleTimeString();
  li.innerHTML = `<strong>${time}</strong> · ${escapeHtml(title)}${
    detail ? ` — ${escapeHtml(detail)}` : ''
  }`;
  eventLog.prepend(li);
  while (eventLog.children.length > 50) {
    eventLog.lastChild.remove();
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function applyStatus(data) {
  const status = data.status || 'starting';
  statusDot.className = `dot ${status}`;
  statusLabel.textContent = STATUS_TEXT[status] || status;

  if (data.user?.id) {
    statusMeta.textContent = data.user.name
      ? `${data.user.name} · ${data.user.id}`
      : data.user.id;
  } else if (status === 'qr') {
    statusMeta.textContent = 'Waiting for phone scan';
  } else {
    statusMeta.textContent = data.lastError || 'Baileys session';
  }

  if (data.lastError && status !== 'connected') {
    statusError.hidden = false;
    statusError.textContent = data.lastError;
  } else {
    statusError.hidden = true;
  }

  const connected = status === 'connected';
  sendBtn.disabled = !connected;

  if (connected) {
    hideQr('Connected — no QR needed');
  } else if (status !== 'qr') {
    hideQr(
      status === 'connecting' || status === 'starting'
        ? 'Preparing connection…'
        : 'QR will appear when needed'
    );
  } else if (data.hasQr) {
    loadQrImage();
  }
}

async function loadQrImage() {
  try {
    const res = await fetch('/api/qr');
    if (!res.ok) return;
    const data = await res.json();
    if (data.qrDataUrl) showQr(data.qrDataUrl);
  } catch {
    /* ignore */
  }
}

function showQr(qrDataUrl) {
  qrPlaceholder.hidden = true;
  qrImage.hidden = false;
  qrImage.src = qrDataUrl;
}

function hideQr(placeholderText) {
  qrImage.hidden = true;
  qrImage.removeAttribute('src');
  qrPlaceholder.hidden = false;
  qrPlaceholder.textContent = placeholderText;
}

async function fetchStatus() {
  const res = await fetch('/api/status');
  const data = await res.json();
  applyStatus(data);
  return data;
}

async function fetchQrIfNeeded() {
  const status = await fetchStatus();
  if (status.status === 'qr' || status.hasQr) {
    await loadQrImage();
  }
}

function connectEvents() {
  const source = new EventSource('/api/events');

  source.onmessage = (event) => {
    let payload;
    try {
      payload = JSON.parse(event.data);
    } catch {
      return;
    }

    if (payload.type === 'status') {
      applyStatus(payload);
      logEvent('Status', payload.status);
      if (payload.status === 'connected') {
        hideQr('Connected — no QR needed');
      }
    }

    if (payload.type === 'qr' && payload.qrDataUrl) {
      applyStatus({ status: 'qr', hasQr: true });
      showQr(payload.qrDataUrl);
      logEvent('QR ready', 'Scan with WhatsApp');
    }

    if (payload.type === 'message') {
      logEvent('Incoming', `${payload.from}: ${payload.text}`);
    }
  };

  source.onerror = () => {
    logEvent('SSE', 'Reconnecting…');
  };

  return source;
}

sendForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  formResult.hidden = true;
  sendBtn.disabled = true;

  const phone = document.getElementById('phone').value.trim();
  const message = document.getElementById('message').value.trim();

  try {
    const res = await fetch('/api/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, message }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Send failed');
    }
    formResult.hidden = false;
    formResult.className = 'form-result ok';
    formResult.textContent = `Sent to ${data.to} (id: ${data.id || 'n/a'})`;
    logEvent('Sent', data.to);
    document.getElementById('message').value = '';
  } catch (err) {
    formResult.hidden = false;
    formResult.className = 'form-result err';
    formResult.textContent = err.message;
    logEvent('Send error', err.message);
  } finally {
    const status = await fetchStatus();
    sendBtn.disabled = !status.connected;
  }
});

logoutBtn.addEventListener('click', async () => {
  if (!confirm('Logout WhatsApp session and show a new QR?')) return;
  logoutBtn.disabled = true;
  try {
    const res = await fetch('/api/logout', { method: 'POST' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Logout failed');
    applyStatus(data);
    logEvent('Logout', 'Session cleared');
    await fetchQrIfNeeded();
  } catch (err) {
    logEvent('Logout error', err.message);
    alert(err.message);
  } finally {
    logoutBtn.disabled = false;
  }
});

clearLogBtn.addEventListener('click', () => {
  eventLog.innerHTML = '';
});

await fetchQrIfNeeded();
connectEvents();
logEvent('Dashboard ready');
