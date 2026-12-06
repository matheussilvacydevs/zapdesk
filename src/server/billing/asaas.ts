import { getPlatform } from '../platform';

const BASE = { sandbox: 'https://api-sandbox.asaas.com/v3', production: 'https://api.asaas.com/v3' } as const;

export class AsaasError extends Error {}

export async function asaasConfigured() {
  return !!(await getPlatform()).asaas.apiKey;
}

/** Chamada à API do Asaas (header access_token). */
export async function asaas<T = unknown>(path: string, opts: { method?: string; body?: unknown; apiKey?: string; env?: 'sandbox' | 'production' } = {}): Promise<T> {
  const cfg = (await getPlatform()).asaas;
  const key = opts.apiKey ?? cfg.apiKey;
  if (!key) throw new AsaasError('Cobrança não configurada. Fale com o suporte do ZapDesk.');
  const res = await fetch(BASE[opts.env ?? cfg.env] + path, {
    method: opts.method ?? (opts.body ? 'POST' : 'GET'),
    headers: { access_token: key, 'content-type': 'application/json', 'user-agent': 'ZapDesk' },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* resposta não-JSON */ }
  if (!res.ok) {
    const errs = (data as { errors?: { description?: string }[] } | null)?.errors;
    throw new AsaasError(errs?.map((e) => e.description).join('; ') || `Asaas respondeu ${res.status}`);
  }
  return data as T;
}

export type AsaasPayment = {
  id: string; customer: string; subscription?: string; value: number; status: string; billingType: string;
  dueDate: string; paymentDate?: string | null; invoiceUrl: string; bankSlipUrl?: string | null; description?: string | null; externalReference?: string | null;
};

export type CommercialInfo = {
  personType?: string; cpfCnpj?: string; name?: string; companyName?: string; tradingName?: string; email?: string;
  postalCode?: string; address?: string; addressNumber?: string; complement?: string; province?: string; city?: { name?: string; state?: string } | null;
};

let commercialCache: { at: number; key: string; v: Beneficiary | null } | null = null;
export type Beneficiary = { name: string; document: string; address: string };

/** Quem recebe o pagamento (dados comerciais da conta Asaas), mostrado ao cliente antes de pagar. */
export async function beneficiary(): Promise<Beneficiary | null> {
  const cfg = (await getPlatform()).asaas;
  if (!cfg.apiKey) return null;
  const ck = cfg.env + cfg.apiKey.slice(-6);
  if (commercialCache && commercialCache.key === ck && Date.now() - commercialCache.at < 3600_000) return commercialCache.v;
  const v = await asaas<CommercialInfo>('/myAccount/commercialInfo/').then(toBeneficiary).catch(() => null);
  commercialCache = { at: Date.now(), key: ck, v };
  return v;
}

export function toBeneficiary(i: CommercialInfo): Beneficiary {
  const addr = [
    [i.address, i.addressNumber].filter(Boolean).join(', '),
    i.complement,
    i.province,
    [i.city?.name, i.city?.state].filter(Boolean).join('/'),
    i.postalCode && `CEP ${i.postalCode.replace(/^(\d{5})(\d{3})$/, '$1-$2')}`,
  ].filter(Boolean).join(' · ');
  return { name: i.companyName || i.tradingName || i.name || '', document: formatDocument(i.cpfCnpj ?? ''), address: addr };
}

export function formatDocument(d: string) {
  const n = d.replace(/\D/g, '');
  if (n.length === 14) return n.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
  if (n.length === 11) return n.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
  return d;
}
