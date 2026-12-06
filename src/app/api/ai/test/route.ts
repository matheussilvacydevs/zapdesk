import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ADMINS, HttpError, route } from '@/lib/api';
import { askAi } from '@/server/ai/zone';

export const maxDuration = 60;

/** Testa a IA com a configuração salva (ou com um modelo específico). */
export const POST = route(async (req, s) => {
  const b = z.object({ question: z.string().min(1).max(1000), model: z.string().optional() }).parse(await req.json());
  const c = await prisma.aiConfig.findUnique({ where: { companyId: s.companyId } });
  if (!c?.apiKey) throw new HttpError(400, 'Salve a chave da API primeiro');
  const models = b.model ? [b.model] : Array.isArray(c.models) ? (c.models as string[]) : [];
  const started = Date.now();
  const r = await askAi({ baseUrl: c.baseUrl, apiKey: c.apiKey, models }, b.question, 50000);
  return { ...r, ms: Date.now() - started };
}, { roles: ADMINS });
