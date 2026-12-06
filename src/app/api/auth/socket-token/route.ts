import { route } from '@/lib/api';
import { signSocketToken } from '@/lib/token';
import { registry, workerBaseUrl } from '@/server/registry';

// Token curto + endereço onde o navegador deve abrir o tempo real (null = mesmo domínio).
export const GET = route(async (_req, s) => ({
  token: await signSocketToken(s),
  url: registry.io ? null : process.env.NEXT_PUBLIC_WORKER_URL || (await workerBaseUrl()),
}));
