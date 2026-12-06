import type { Server as IOServer } from 'socket.io';
import type { WhatsAppManager } from './whatsapp/manager';

/**
 * Dois modos de execução:
 *  - Servidor único (server.ts) ou worker (worker.ts): `io` e `wa` existem neste processo.
 *  - Vercel (serverless): não existem; as chamadas vão por HTTP para o worker (WORKER_URL + WORKER_SECRET).
 */
type Registry = { io?: IOServer; wa?: WhatsAppManager };
const g = globalThis as unknown as { __zapdesk?: Registry };
export const registry: Registry = g.__zapdesk ?? (g.__zapdesk = {});

export const isRemote = () => !registry.io && !!process.env.WORKER_URL;

export async function workerFetch(path: string, init: RequestInit = {}) {
  const base = process.env.WORKER_URL?.replace(/\/$/, '');
  if (!base) throw new Error('WORKER_URL não configurada');
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: { 'x-worker-secret': process.env.WORKER_SECRET ?? '', ...(init.headers ?? {}) },
    signal: init.signal ?? AbortSignal.timeout(25000),
  });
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
  if (process.env.WORKER_URL) {
    await workerCall('/internal/emit', { companyId, event, payload }).catch((e) => console.error('[emit]', e.message));
  }
}

type WaApi = Pick<WhatsAppManager, 'send' | 'start' | 'logout' | 'checkNumber' | 'markRead'>;

const remoteWa: WaApi = {
  send: (...args) => workerCall('/internal/wa/send', args),
  start: (...args) => workerCall('/internal/wa/start', args),
  logout: (...args) => workerCall('/internal/wa/logout', args),
  checkNumber: (...args) => workerCall('/internal/wa/checkNumber', args),
  markRead: (...args) => workerCall('/internal/wa/markRead', args),
};

export function wa(): WaApi {
  if (registry.wa) return registry.wa;
  if (process.env.WORKER_URL) return remoteWa;
  throw new Error('WhatsApp indisponível: rode server.ts/worker.ts ou configure WORKER_URL');
}
