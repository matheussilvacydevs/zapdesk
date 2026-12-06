import 'dotenv/config';
import { createServer } from 'node:http';
import next from 'next';
import { Server as IOServer } from 'socket.io';
import { COOKIE, parseCookie, verifyToken } from './src/lib/token';
import { prisma } from './src/lib/prisma';
import { registry } from './src/server/registry';
import { WhatsAppManager } from './src/server/whatsapp/manager';

const dev = process.env.NODE_ENV !== 'production';
const port = Number(process.env.PORT || 3000);
const app = next({ dev, turbopack: dev });
const handle = app.getRequestHandler();

await app.prepare();

const server = createServer((req, res) => handle(req, res));
const io = new IOServer(server, { path: '/socket.io' });
registry.io = io;

io.use(async (socket, nextFn) => {
  const s = await verifyToken(parseCookie(socket.handshake.headers.cookie, COOKIE));
  if (!s) return nextFn(new Error('unauthorized'));
  socket.data.session = s;
  nextFn();
});

io.on('connection', async (socket) => {
  const s = socket.data.session;
  socket.join(`company:${s.companyId}`);
  socket.join(`user:${s.userId}`);
  await prisma.user.update({ where: { id: s.userId }, data: { online: true } }).catch(() => {});
  socket.on('disconnect', async () => {
    const still = (await io.in(`user:${s.userId}`).fetchSockets()).length;
    if (!still) await prisma.user.update({ where: { id: s.userId }, data: { online: false } }).catch(() => {});
  });
});

registry.wa = new WhatsAppManager();
await registry.wa.restoreAll();

server.listen(port, () => console.log(`> ZapDesk em http://localhost:${port} (${dev ? 'dev' : 'produção'})`));
