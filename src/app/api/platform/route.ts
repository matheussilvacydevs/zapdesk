import { z } from 'zod';
import { route } from '@/lib/api';
import { requireOwner } from '@/server/owner';
import { prisma } from '@/lib/prisma';
import { getPlatform, maskedPlatform, mergeSecrets, savePlatform, type PlatformSettings } from '@/server/platform';
import { publicBase, setupAsaas, type SetupResult } from '@/server/billing/setup';

const str = (max = 300) => z.string().trim().max(max);
const schema = z.object({
  asaas: z.object({ apiKey: str(500), env: z.enum(['sandbox', 'production']), webhookToken: str(255), webhookId: str(80).optional(), webhookUrl: str(300).optional(), checkedAt: str(40).optional() }),
  billing: z.object({ trialDays: z.number().int().min(0).max(90), graceDays: z.number().int().min(0).max(60), requireApproval: z.boolean() }),
  email: z.object({ resendKey: str(200), from: str(200) }),
  site: z.object({ legalName: str(), document: str(30), address: str(), email: str(), whatsapp: str(30), gaId: str(40), pixelId: str(40) }),
});

export const GET = route(async (req, s) => {
  await requireOwner(s);
  const p = await getPlatform(true);
  return { settings: maskedPlatform(p), webhookUrl: `${publicBase(req)}/api/billing/webhook` };
}, { roles: ['SUPERADMIN'] });

export const PUT = route(async (req, s) => {
  await requireOwner(s);
  const incoming = schema.parse(await req.json()) as PlatformSettings;
  const current = await getPlatform(true);
  const merged = mergeSecrets(incoming, current);
  // campos controlados pelo sistema
  merged.asaas.webhookId = current.asaas.webhookId;
  merged.asaas.webhookUrl = current.asaas.webhookUrl;
  merged.asaas.checkedAt = current.asaas.checkedAt;
  let setup: SetupResult | null = null;
  const keyChanged = merged.asaas.apiKey !== current.asaas.apiKey;
  const redo = new URL(req.url).searchParams.get('reconfigurar') === '1';
  if (merged.asaas.apiKey && (keyChanged || redo || !merged.asaas.webhookId)) {
    // chave nova: valida, detecta ambiente, cria o webhook e puxa os dados da empresa
    const me = await prisma.user.findUnique({ where: { id: s.userId }, select: { email: true } });
    setup = await setupAsaas(merged, publicBase(req), me?.email ?? '');
    if (!setup.ok && !setup.beneficiary && keyChanged) return { settings: maskedPlatform(current), setup }; // chave nova inválida: não salva
  } else if (!merged.asaas.apiKey) {
    merged.asaas = { ...merged.asaas, webhookId: undefined, webhookUrl: undefined, checkedAt: undefined };
  }
  if (merged.asaas.webhookToken && (merged.asaas.webhookToken.length < 32 || /\s/.test(merged.asaas.webhookToken)))
    throw new Error('O token do webhook precisa ter pelo menos 32 caracteres, sem espaços');
  await savePlatform(merged);
  return { settings: maskedPlatform(merged), setup };
}, { roles: ['SUPERADMIN'] });
