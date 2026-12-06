import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ADMINS, route } from '@/lib/api';
import { AI_MODELS } from '@/server/ai/zone';

const MASK = '••••••••';

function view(c: { apiKey: string; models: unknown } & Record<string, unknown>) {
  return { ...c, apiKey: c.apiKey ? MASK : '', models: Array.isArray(c.models) ? c.models : [] };
}

/** Configuração da IA + lista de modelos disponíveis. Qualquer usuário vê se está ativa (para o botão no chat). */
export const GET = route(async (_req, s) => {
  const c = await prisma.aiConfig.findUnique({ where: { companyId: s.companyId } });
  const admin = ADMINS.includes(s.role);
  const config = c ? (admin ? view(c) : { enabled: c.enabled && !!c.apiKey, assistEnabled: c.assistEnabled }) : null;
  return { config, models: AI_MODELS.map((m) => ({ nome: m.nome, rota: m.rota })) };
});

export const PUT = route(async (req, s) => {
  const b = z.object({
    enabled: z.boolean(),
    baseUrl: z.string().url().default('https://zone.api.br'),
    apiKey: z.string().optional(),
    models: z.array(z.string()).default([]),
    instructions: z.string().max(6000).default(''),
    assistEnabled: z.boolean().default(true),
  }).parse(await req.json());
  const keepKey = b.apiKey === undefined || b.apiKey === MASK;
  const data = {
    enabled: b.enabled,
    baseUrl: b.baseUrl.replace(/\/+$/, ''),
    models: b.models.filter((r) => AI_MODELS.some((m) => m.rota === r)),
    instructions: b.instructions,
    assistEnabled: b.assistEnabled,
    ...(keepKey ? {} : { apiKey: b.apiKey!.trim() }),
  };
  const c = await prisma.aiConfig.upsert({ where: { companyId: s.companyId }, create: { companyId: s.companyId, ...data }, update: data });
  return view(c);
}, { roles: ADMINS });
