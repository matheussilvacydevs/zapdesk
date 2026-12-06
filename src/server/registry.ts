import type { Server as IOServer } from 'socket.io';
import type { WhatsAppManager } from './whatsapp/manager';

// Estado compartilhado entre o server.ts e as rotas do Next (mesmo processo).
type Registry = { io?: IOServer; wa?: WhatsAppManager };
const g = globalThis as unknown as { __zapdesk?: Registry };
export const registry: Registry = g.__zapdesk ?? (g.__zapdesk = {});

export function emit(companyId: string, event: string, payload: unknown) {
  registry.io?.to(`company:${companyId}`).emit(event, payload);
}

export function wa() {
  if (!registry.wa) throw new Error('Gerenciador do WhatsApp não iniciado (rode pelo server.ts)');
  return registry.wa;
}
