# WhatsApp App (Baileys)

HTML dashboard + REST API for WhatsApp using [@whiskeysockets/baileys](https://github.com/WhiskeySockets/Baileys).

## Setup

```bash
cd whatsapp-app
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000), scan the QR with WhatsApp → Linked devices.

## API

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/status` | Connection status |
| GET | `/api/qr` | Current QR (`qrDataUrl`) |
| GET | `/api/events` | SSE live updates |
| POST | `/api/send` | `{ "phone": "9198...", "message": "Hi" }` |
| POST | `/api/logout` | Clear session and show new QR |

Phone numbers must include country code without `+`.

## Notes

- Session files are stored in `auth_info/` (gitignored).
- Keep this process running; one Baileys socket is shared by all API calls.
- Unofficial WhatsApp Web library — use at your own risk.
