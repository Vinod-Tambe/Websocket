import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import whatsappRoutes from './routes/whatsapp.js';
import { startWhatsApp } from './whatsapp/client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, '../public');

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const HOST = process.env.HOST || '0.0.0.0';

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(publicDir));

app.use('/api', whatsappRoutes);

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

async function main() {
  await startWhatsApp();
  app.listen(PORT, HOST, () => {
    console.log(`[server] http://localhost:${PORT}`);
    console.log('[server] Open the dashboard and scan the QR with WhatsApp');
  });
}

main().catch((err) => {
  console.error('Failed to start:', err);
  process.exit(1);
});
