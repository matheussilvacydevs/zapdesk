import { randomBytes } from 'node:crypto';
import { asaas, toBeneficiary, type CommercialInfo } from './asaas';
import type { PlatformSettings } from '../platform';

const EVENTS = ['PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED', 'PAYMENT_OVERDUE', 'PAYMENT_REFUNDED', 'PAYMENT_CHARGEBACK_REQUESTED', 'PAYMENT_DELETED'];

/** Ambiente pelo prefixo da chave ($aact_prod_ / $aact_hmlg_). */
export function envFromKey(key: string, fallback: 'sandbox' | 'production') {
  if (key.startsWith('$aact_prod_')) return 'production' as const;
  if (key.startsWith('$aact_hmlg_')) return 'sandbox' as const;
  return fallback;
}

/** Endereço público do painel (o Asaas precisa alcançar o webhook). */
export function publicBase(req: Request) {
  const env = process.env.APP_URL?.startsWith('https://') ? process.env.APP_URL : process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : new URL(req.url).origin;
  return env.replace(/\/$/, '');
}

export type SetupResult = { ok: boolean; env: string; beneficiary?: ReturnType<typeof toBeneficiary>; webhook?: 'criado' | 'atualizado'; error?: string };

/**
 * Deixa o Asaas pronto só com a chave: valida, detecta o ambiente, puxa os dados da empresa
 * e cria (ou atualiza) o webhook com um token novo. Altera `p` no lugar.
 */
export async function setupAsaas(p: PlatformSettings, base: string, contactEmail: string): Promise<SetupResult> {
  const a = p.asaas;
  a.env = envFromKey(a.apiKey, a.env);
  const call = <T>(path: string, o: { method?: string; body?: unknown } = {}) => asaas<T>(path, { ...o, apiKey: a.apiKey, env: a.env });
  let info: CommercialInfo;
  try {
    info = await call<CommercialInfo>('/myAccount/commercialInfo/');
  } catch (e) {
    return { ok: false, env: a.env, error: `Chave recusada pelo Asaas (${a.env === 'production' ? 'produção' : 'sandbox'}): ${(e as Error).message}` };
  }
  const ben = toBeneficiary(info);
  // dados legais do site: preenche o que estiver vazio
  if (!p.site.legalName) p.site.legalName = ben.name;
  if (!p.site.document) p.site.document = ben.document;
  if (!p.site.address) p.site.address = ben.address;
  if (!p.site.email && info.email) p.site.email = info.email;

  const url = `${base}/api/billing/webhook`;
  a.webhookToken = randomBytes(30).toString('base64url');
  const body = {
    name: 'ZapDesk — assinaturas', url, email: p.site.email || contactEmail, enabled: true, interrupted: false,
    apiVersion: 3, authToken: a.webhookToken, sendType: 'SEQUENTIALLY', events: EVENTS,
  };
  try {
    const list = await call<{ data: { id: string; url: string }[] }>('/webhooks').catch(() => ({ data: [] }));
    const existing = list.data.find((w) => w.url === url) ?? (a.webhookId ? list.data.find((w) => w.id === a.webhookId) : undefined);
    let mode: 'criado' | 'atualizado' = 'criado';
    if (existing) {
      try {
        await call(`/webhooks/${existing.id}`, { method: 'PUT', body });
        a.webhookId = existing.id;
        mode = 'atualizado';
      } catch {
        await call(`/webhooks/${existing.id}`, { method: 'DELETE' }).catch(() => {});
        a.webhookId = (await call<{ id: string }>('/webhooks', { body })).id;
      }
    } else {
      a.webhookId = (await call<{ id: string }>('/webhooks', { body })).id;
    }
    a.webhookUrl = url;
    a.checkedAt = new Date().toISOString();
    return { ok: true, env: a.env, beneficiary: ben, webhook: mode };
  } catch (e) {
    return { ok: false, env: a.env, beneficiary: ben, error: `Chave OK, mas não consegui criar o webhook: ${(e as Error).message}. Crie manualmente com a URL e o token abaixo.` };
  }
}
