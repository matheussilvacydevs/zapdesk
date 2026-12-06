import { z } from 'zod';
import { route } from '@/lib/api';
import { getPlatform, maskedPlatform, mergeSecrets, savePlatform, type PlatformSettings } from '@/server/platform';

const str = (max = 300) => z.string().trim().max(max);
const schema = z.object({
  asaas: z.object({ apiKey: str(500), env: z.enum(['sandbox', 'production']), webhookToken: str(255) }),
  billing: z.object({ trialDays: z.number().int().min(0).max(90), graceDays: z.number().int().min(0).max(60), requireApproval: z.boolean() }),
  email: z.object({ resendKey: str(200), from: str(200) }),
  site: z.object({ legalName: str(), document: str(30), address: str(), email: str(), whatsapp: str(30), gaId: str(40), pixelId: str(40) }),
});

export const GET = route(async (req) => {
  const p = await getPlatform(true);
  const origin = new URL(req.url).origin;
  return { settings: maskedPlatform(p), webhookUrl: `${process.env.APP_URL || origin}/api/billing/webhook` };
}, { roles: ['SUPERADMIN'] });

export const PUT = route(async (req) => {
  const incoming = schema.parse(await req.json()) as PlatformSettings;
  const merged = mergeSecrets(incoming, await getPlatform(true));
  if (merged.asaas.webhookToken && (merged.asaas.webhookToken.length < 32 || /\s/.test(merged.asaas.webhookToken)))
    throw new Error('O token do webhook precisa ter pelo menos 32 caracteres, sem espaços');
  await savePlatform(merged);
  return { settings: maskedPlatform(merged) };
}, { roles: ['SUPERADMIN'] });
