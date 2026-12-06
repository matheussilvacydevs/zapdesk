// Modo servidor único: painel (Next) + WhatsApp + tempo real no mesmo processo. Use em VPS/Docker/Railway.
import 'dotenv/config';
import { createServer } from 'node:http';
import next from 'next';
import { registry } from './src/server/registry';
import { attachRealtime } from './src/server/realtime';
import { WhatsAppManager } from './src/server/whatsapp/manager';

const dev = process.env.NODE_ENV !== 'production';
const port = Number(process.env.PORT || 3000);
const app = next({ dev, turbopack: dev });
const handle = app.getRequestHandler();
await app.prepare();

const server = createServer((req, res) => handle(req, res));
attachRealtime(server, []); // mesmo domínio: sem CORS
registry.wa = new WhatsAppManager();
await registry.wa.restoreAll();

server.listen(port, () => console.log(`> ZapDesk em http://localhost:${port} (${dev ? 'dev' : 'produção'})`));
