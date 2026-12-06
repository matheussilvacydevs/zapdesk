// Worker do WhatsApp: Baileys + Socket.io + API interna para o painel hospedado na Vercel.
// Precisa rodar 24h com disco persistente (Railway, Render pago, Fly, VPS...).
import 'dotenv/config';
import fs from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import path from 'node:path';
import { MEDIA_DIR } from './src/lib/env';
import { registry, emit } from './src/server/registry';
import { attachRealtime } from './src/server/realtime';
import { storeMedia } from './src/server/services/messages';
import { startPublicEndpoint } from './src/server/tunnel';
import { WhatsAppManager } from './src/server/whatsapp/manager';

const port = Number(process.env.PORT || 4000);
const secret = process.env.WORKER_SECRET;
if (!secret || secret.length < 16) throw new Error('Defina WORKER_SECRET (mín. 16 caracteres)');
const origins = (process.env.APP_URL ?? '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);

const wa = new WhatsAppManager();
registry.wa = wa;

const WA_METHODS = { send: wa.send, start: wa.start, logout: wa.logout, checkNumber: wa.checkNumber, markRead: wa.markRead } as const;

async function readBody(req: IncomingMessage, limit = 50 * 1024 * 1024) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > limit) throw new Error('Corpo grande demais');
    chunks.push(c as Buffer);
  }
  return Buffer.concat(chunks);
}

function json(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://worker');
  if (url.pathname === '/health') return json(res, 200, { ok: true, connections: wa.activeCount() });
  if (!url.pathname.startsWith('/internal/')) return json(res, 404, { error: 'not found' });
  if (req.headers['x-worker-secret'] !== secret) return json(res, 401, { error: 'unauthorized' });

  try {
    if (req.method === 'POST' && url.pathname === '/internal/emit') {
      const { companyId, event, payload } = JSON.parse((await readBody(req)).toString());
      await emit(companyId, event, payload);
      return json(res, 200, { result: true });
    }
    const m = url.pathname.match(/^\/internal\/wa\/(\w+)$/);
    if (req.method === 'POST' && m && m[1] in WA_METHODS) {
      const args = JSON.parse((await readBody(req)).toString()) as unknown[];
      const fn = WA_METHODS[m[1] as keyof typeof WA_METHODS] as (...a: unknown[]) => Promise<unknown>;
      return json(res, 200, { result: (await fn.apply(wa, args)) ?? null });
    }
    if (req.method === 'POST' && url.pathname === '/internal/media') {
      const companyId = url.searchParams.get('companyId') ?? '';
      if (!/^[\w-]+$/.test(companyId)) return json(res, 400, { error: 'companyId inválido' });
      return json(res, 200, { result: await storeMedia(companyId, await readBody(req), url.searchParams.get('ext') ?? 'bin') });
    }
    if (req.method === 'GET' && url.pathname.startsWith('/internal/media/')) {
      const rel = decodeURIComponent(url.pathname.slice('/internal/media/'.length));
      const file = path.resolve(MEDIA_DIR, rel);
      if (!file.startsWith(MEDIA_DIR + path.sep)) return json(res, 403, { error: 'proibido' });
      const buf = await fs.readFile(file).catch(() => null);
      if (!buf) return json(res, 404, { error: 'não encontrado' });
      res.writeHead(200, { 'Content-Type': 'application/octet-stream' });
      return res.end(buf);
    }
    json(res, 404, { error: 'not found' });
  } catch (e) {
    console.error('[worker]', e);
    json(res, 500, { error: (e as Error).message });
  }
});

// Sem APP_URL, aceita qualquer origem (o acesso continua exigindo token válido)
// Qualquer endereço do painel (domínio principal, previews da Vercel, domínio próprio):
// o acesso é protegido pelo token assinado com JWT_SECRET, não pela origem.
attachRealtime(server);
await wa.restoreAll();
server.listen(port, '0.0.0.0', () => {
  console.log(`> Worker ZapDesk na porta ${port} (painel: ${origins.join(', ') || 'não informado'})`);
  startPublicEndpoint(port).catch((e) => console.error('[tunnel]', e));
});
