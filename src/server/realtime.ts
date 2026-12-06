import type { Server as HttpServer } from 'node:http';
import { Server as IOServer } from 'socket.io';
import { validateSession } from '@/lib/session-check';
import { COOKIE, parseCookie, verifyToken } from '@/lib/token';
import { prisma } from '@/lib/prisma';
import { registry } from './registry';

/** Socket.io: autentica pelo cookie (mesmo domínio) ou por token (painel na Vercel). */
export function attachRealtime(server: HttpServer, corsOrigin?: string[]) {
  const io = new IOServer(server, {
    path: '/socket.io',
    cors: corsOrigin === undefined ? { origin: true, credentials: true } : corsOrigin.length ? { origin: corsOrigin, credentials: true } : undefined,
  });
  registry.io = io;

  io.use(async (socket, next) => {
    const token = (socket.handshake.auth?.token as string | undefined) ?? parseCookie(socket.handshake.headers.cookie, COOKIE);
    // confere também no banco (usuário ativo, senha não trocada, empresa ativa)
    const s = await validateSession(await verifyToken(token), { allowSocket: true });
    if (!s) return next(new Error('unauthorized'));
    socket.data.session = s;
    next();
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
  return io;
}
