import { prisma } from '@/lib/prisma';

/** Configurações globais do ZapDesk (só administradores globais editam). Ficam na tabela SystemSetting. */
export type PlatformSettings = {
  asaas: { apiKey: string; env: 'sandbox' | 'production'; webhookToken: string; webhookId?: string; webhookUrl?: string; checkedAt?: string };
  billing: { trialDays: number; graceDays: number; requireApproval: boolean };
  email: { resendKey: string; from: string };
  site: { legalName: string; document: string; address: string; email: string; whatsapp: string; gaId: string; pixelId: string };
};

const KEY = 'platform';
export const DEFAULT_PLATFORM: PlatformSettings = {
  asaas: { apiKey: '', env: 'sandbox', webhookToken: '' },
  billing: { trialDays: 7, graceDays: 5, requireApproval: true },
  email: { resendKey: '', from: '' },
  site: { legalName: '', document: '', address: '', email: '', whatsapp: '', gaId: '', pixelId: '' },
};

let cache: { at: number; v: PlatformSettings } | null = null;

export async function getPlatform(fresh = false): Promise<PlatformSettings> {
  if (!fresh && cache && Date.now() - cache.at < 30_000) return cache.v;
  const row = await prisma.systemSetting.findUnique({ where: { key: KEY } }).catch(() => null);
  let saved: Partial<PlatformSettings> = {};
  try { saved = row ? JSON.parse(row.value) : {}; } catch { /* valor inválido: usa o padrão */ }
  const v = Object.fromEntries(
    Object.entries(DEFAULT_PLATFORM).map(([k, def]) => [k, { ...def, ...((saved as Record<string, object>)[k] ?? {}) }]),
  ) as PlatformSettings;
  cache = { at: Date.now(), v };
  return v;
}

export async function savePlatform(v: PlatformSettings) {
  await prisma.systemSetting.upsert({ where: { key: KEY }, create: { key: KEY, value: JSON.stringify(v) }, update: { value: JSON.stringify(v) } });
  cache = { at: Date.now(), v };
}

const SECRET_PATHS = [['asaas', 'apiKey'], ['asaas', 'webhookToken'], ['email', 'resendKey']] as const;
export const mask = (s: string) => (s ? `••••${s.slice(-4)}` : '');

/** Versão para mostrar na tela: segredos mascarados. */
export function maskedPlatform(v: PlatformSettings) {
  const out = structuredClone(v);
  for (const [a, b] of SECRET_PATHS) (out[a] as Record<string, unknown>)[b] = mask(v[a][b as never]);
  return out;
}

/** Junta o que veio da tela com o salvo: campo de segredo mascarado/vazio mantém o valor atual. */
export function mergeSecrets(incoming: PlatformSettings, current: PlatformSettings) {
  for (const [a, b] of SECRET_PATHS) {
    const val = (incoming[a] as Record<string, string>)[b];
    if (val?.startsWith('••••')) (incoming[a] as Record<string, string>)[b] = current[a][b as never];
  }
  return incoming;
}

/** Dados públicos do site (rodapé, páginas legais, botão de WhatsApp, pixels). */
export async function siteInfo() {
  return (await getPlatform()).site;
}
