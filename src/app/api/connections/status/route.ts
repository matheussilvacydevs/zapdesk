import { route } from '@/lib/api';
import { DEMO_COMPANY_ID } from '@/lib/demo';
import { registry, workerBaseUrl, workerFetch } from '@/server/registry';

// Diz se o processo do WhatsApp (worker) está disponível para conectar números.
export const GET = route(async (_req, s) => {
  if (s.companyId === DEMO_COMPANY_ID) return { mode: 'remote', online: true }; // a demonstração não usa o worker
  if (registry.wa) return { mode: 'local', online: true };
  if (!(await workerBaseUrl())) return { mode: 'none', online: false };
  try {
    await workerFetch('/health', { signal: AbortSignal.timeout(6000) });
    return { mode: 'remote', online: true };
  } catch (e) {
    return { mode: 'remote', online: false, error: (e as Error).message };
  }
});
