import type { Server as IOServer } from 'socket.io';
import { prisma } from '@/lib/prisma';
import { DEMO_CONNECTION_ID } from '@/lib/demo';
import type { WhatsAppManager } from './whatsapp/manager';

/**
 * Dois modos de execução:
 *  - Servidor único (server.ts) ou worker (worker.ts): `io` e `wa` existem neste processo.
 *  - Vercel (serverless): não existem; as chamadas vão por HTTP para o worker.
 *    O endereço do worker vem de WORKER_URL ou, se ausente, do banco (o worker grava o
 *    endereço do túnel dele ao iniciar — ver worker.ts).
 */
type Registry = { io?: IOServer; wa?: WhatsAppManager };
const g = globalThis as unknown as { __zapdesk?: Registry; __workerUrl?: { url: string | null; at: number } };
export const registry: Registry = g.__zapdesk ?? (g.__zapdesk = {});

export const WORKER_URL_KEY = 'worker_url';

export const isRemote = () => !registry.io;

/** URL pública do worker (cache de 15s). */
export async function workerBaseUrl(): Promise<string | null> {
  if (process.env.WORKER_URL) return process.env.WORKER_URL.replace(/\/$/, '');
  const c = g.__workerUrl;
  if (c && Date.now() - c.at < 15000) return c.url;
  const row = await prisma.systemSetting.findUnique({ where: { key: WORKER_URL_KEY } }).catch(() => null);
  g.__workerUrl = { url: row?.value ?? null, at: Date.now() };
  return g.__workerUrl.url;
}

export async function workerFetch(path: string, init: RequestInit = {}) {
  const base = await workerBaseUrl();
  if (!base) throw new Error('Servidor do WhatsApp (worker) não está online');
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      ...init,
      headers: { 'x-worker-secret': process.env.WORKER_SECRET ?? '', ...(init.headers ?? {}) },
      signal: init.signal ?? AbortSignal.timeout(25000),
    });
  } catch (e) {
    g.__workerUrl = undefined; // endereço pode ter mudado; relê do banco na próxima
    throw new Error(`Não foi possível falar com o worker (${(e as Error).message})`);
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Worker respondeu ${res.status}`);
  }
  return res;
}

async function workerCall<T>(path: string, body: unknown): Promise<T> {
  const res = await workerFetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return (await res.json()).result as T;
}

/** Envia um evento em tempo real para os navegadores da empresa. */
export async function emit(companyId: string, event: string, payload: unknown) {
  if (registry.io) {
    registry.io.to(`company:${companyId}`).emit(event, payload);
    return;
  }
  await workerCall('/internal/emit', { companyId, event, payload }).catch((e) => console.error('[emit]', e.message));
}

type WaApi = Pick<WhatsAppManager, 'send' | 'start' | 'logout' | 'checkNumber' | 'markRead'>;

const remoteWa: WaApi = {
  send: (...args) => workerCall('/internal/wa/send', args),
  start: (...args) => workerCall('/internal/wa/start', args),
  logout: (...args) => workerCall('/internal/wa/logout', args),
  checkNumber: (...args) => workerCall('/internal/wa/checkNumber', args),
  markRead: (...args) => workerCall('/internal/wa/markRead', args),
};

/** Na conexão de demonstração nada sai para o WhatsApp: as ações só fingem que deram certo. */
export function wa(): WaApi {
  const real = registry.wa ?? remoteWa;
  const demo = (id: string) => id === DEMO_CONNECTION_ID;
  return {
    send: async (...a) => (demo(a[0]) ? (undefined as never) : real.send(...a)),
    start: async (...a) => (demo(a[0]) ? (undefined as never) : real.start(...a)),
    logout: async (...a) => (demo(a[0]) ? (undefined as never) : real.logout(...a)),
    checkNumber: async (...a) => (demo(a[0]) ? `${a[1]}@demo` : real.checkNumber(...a)),
    markRead: async (...a) => (demo(a[0]) ? (undefined as never) : real.markRead(...a)),
  };
}
