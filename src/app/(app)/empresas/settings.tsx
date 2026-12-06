'use client';
import { CheckCircle2, ChevronDown, Copy, Loader2, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { useMe } from '@/components/session';
import { Button, Card, Field, Input, Select, Toggle } from '@/components/ui';

type S = {
  asaas: { apiKey: string; env: 'sandbox' | 'production'; webhookToken: string; webhookId?: string; webhookUrl?: string; checkedAt?: string };
  billing: { trialDays: number; graceDays: number; requireApproval: boolean };
  email: { resendKey: string; from: string };
  site: { legalName: string; document: string; address: string; email: string; whatsapp: string; gaId: string; pixelId: string };
};
type Ben = { name: string; document: string; address: string };
type Setup = { ok: boolean; env: string; beneficiary?: Ben; webhook?: 'criado' | 'atualizado'; error?: string };

const randomToken = () => Array.from(crypto.getRandomValues(new Uint8Array(30)), (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'[b % 56]).join('');

/** Plataforma → Configurações: Asaas, regras de cadastro, e-mail e dados do site. */
export function PlatformSettingsTab() {
  const me = useMe();
  const [s, setS] = useState<S | null>(null);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [saved, setSaved] = useState(false);
  const [msg, setMsg] = useState<Record<string, string>>({});
  const [ben, setBen] = useState<Ben | null>(null);
  const [busy, setBusy] = useState('');
  const [adv, setAdv] = useState(false);

  useEffect(() => { api<{ settings: S; webhookUrl: string }>('/api/platform').then((r) => { setS(r.settings); setWebhookUrl(r.webhookUrl); }); }, []);
  if (!s) return <div className="flex justify-center p-10 text-slate-400"><Loader2 className="animate-spin" /></div>;

  const up = <K extends keyof S>(k: K, v: Partial<S[K]>) => setS({ ...s, [k]: { ...s[k], ...v } });
  async function save(reconfig = false) {
    try {
      const r = await api<{ settings: S; setup: Setup | null }>(`/api/platform${reconfig ? '?reconfigurar=1' : ''}`, { method: 'PUT', body: s });
      setS(r.settings);
      if (r.setup) {
        if (r.setup.beneficiary) setBen(r.setup.beneficiary);
        setMsg((m) => ({ ...m, asaas: r.setup!.ok ? `✅ Conectado (${r.setup!.env === 'production' ? 'produção' : 'sandbox'}) — webhook ${r.setup!.webhook} automaticamente` : `❌ ${r.setup!.error}` }));
        if (!r.setup.ok && !r.setup.beneficiary) return false;
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
      return true;
    } catch (e) { alert((e as Error).message); return false; }
  }
  async function connect(reconfig = false) {
    setBusy('connect');
    setMsg((m) => ({ ...m, asaas: '' }));
    await save(reconfig);
    setBusy('');
  }
  async function test(what: 'asaas' | 'email') {
    if (!(await save())) return;
    setBusy(what);
    setMsg((m) => ({ ...m, [what]: '' }));
    try {
      if (what === 'asaas') {
        const r = await api<{ beneficiary: Ben }>('/api/platform/test', { body: { what } });
        setBen(r.beneficiary);
        setMsg((m) => ({ ...m, asaas: '✅ Conectado ao Asaas' }));
      } else {
        await api('/api/platform/test', { body: { what, to: me.email } });
        setMsg((m) => ({ ...m, email: `✅ E-mail de teste enviado para ${me.email}` }));
      }
    } catch (e) {
      setMsg((m) => ({ ...m, [what]: `❌ ${(e as Error).message}` }));
    } finally { setBusy(''); }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4 p-5">
          <div>
            <h3 className="font-semibold">Cobrança — Asaas</h3>
            <p className="text-xs text-slate-500">Assinaturas mensais com Pix, boleto e cartão. A empresa é liberada ou bloqueada sozinha conforme os pagamentos.</p>
          </div>
          {s.asaas.webhookId && s.asaas.apiKey ? (
            <div className="flex items-start gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
              <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
              <div className="min-w-0">
                <b>Asaas conectado — {s.asaas.env === 'production' ? 'produção (cobranças reais)' : 'sandbox (testes)'}</b>
                <div className="text-xs">Webhook configurado automaticamente{s.asaas.checkedAt ? ` em ${new Date(s.asaas.checkedAt).toLocaleString('pt-BR')}` : ''}. Pagamentos liberam e atrasos bloqueiam sozinhos.</div>
              </div>
            </div>
          ) : (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">É só colar a <b>chave de API</b> do Asaas e clicar em <b>Conectar</b>. O resto (ambiente, webhook, dados da empresa) é configurado sozinho.</p>
          )}
          <Field label="Chave de API" hint="Asaas → Integrações → Chave de API. Fica guardada com segurança; só os 4 últimos dígitos aparecem aqui.">
            <Input value={s.asaas.apiKey} onChange={(e) => up('asaas', { apiKey: e.target.value })} placeholder="$aact_prod_..." autoComplete="off" />
          </Field>
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={() => connect()} disabled={!!busy || !s.asaas.apiKey}>{busy === 'connect' && <Loader2 size={14} className="animate-spin" />} {s.asaas.webhookId ? 'Salvar' : 'Conectar'}</Button>
            {s.asaas.webhookId && <Button variant="secondary" onClick={() => connect(true)} disabled={!!busy}><RefreshCw size={14} /> Reconfigurar webhook</Button>}
            <span className="text-sm">{msg.asaas}</span>
          </div>
          <button onClick={() => setAdv(!adv)} className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-700"><ChevronDown size={14} className={adv ? 'rotate-180' : ''} /> Avançado (configuração manual)</button>
          {adv && (
            <div className="space-y-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
              <Field label="Ambiente" hint="Detectado pela chave ($aact_prod_ = produção, $aact_hmlg_ = sandbox)">
                <Select value={s.asaas.env} onChange={(e) => up('asaas', { env: e.target.value as S['asaas']['env'] })}>
                  <option value="sandbox">Sandbox (testes)</option>
                  <option value="production">Produção (cobranças reais)</option>
                </Select>
              </Field>
              <p>Se o webhook automático falhar, crie em Asaas → Integrações → Webhooks (API v3, eventos de Cobranças):</p>
              <div className="flex items-center gap-2"><span className="w-12 shrink-0">URL</span><code className="min-w-0 flex-1 truncate rounded bg-surface px-2 py-1">{webhookUrl}</code><CopyBtn text={webhookUrl} /></div>
              <div className="flex items-center gap-2">
                <span className="w-12 shrink-0">Token</span>
                <Input value={s.asaas.webhookToken} onChange={(e) => up('asaas', { webhookToken: e.target.value })} className="!py-1 font-mono text-xs" placeholder="clique em gerar" />
                <button onClick={() => up('asaas', { webhookToken: randomToken() })} title="Gerar token" className="rounded p-1.5 hover:bg-slate-200"><RefreshCw size={14} /></button>
                {!s.asaas.webhookToken.startsWith('••••') && s.asaas.webhookToken && <CopyBtn text={s.asaas.webhookToken} />}
              </div>
            </div>
          )}
          {ben && (
            <div className="rounded-lg border p-3 text-sm">
              <div className="text-xs font-semibold uppercase text-slate-500">Os clientes vão ver como beneficiário</div>
              <div className="mt-1 font-semibold">{ben.name}</div>
              <div className="text-slate-600">{ben.document}</div>
              <div className="text-xs text-slate-500">{ben.address}</div>
              <button onClick={() => up('site', { legalName: ben.name, document: ben.document, address: ben.address })} className="mt-2 text-xs font-medium text-emerald-700 hover:underline">Usar estes dados no site e nos termos</button>
            </div>
          )}
        </Card>

        <div className="space-y-6">
          <Card className="space-y-4 p-5">
            <h3 className="font-semibold">Cadastros pelo site</h3>
            <Toggle checked={s.billing.requireApproval} onChange={(v) => up('billing', { requireApproval: v })} label="Aprovar cada cadastro manualmente antes de liberar" />
            <p className="-mt-2 text-xs text-slate-500">{s.billing.requireApproval ? 'O cliente só entra depois que você clicar em Aprovar. O teste grátis começa a contar na aprovação.' : 'O cliente entra no painel na hora e já começa o teste grátis.'}</p>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Dias de teste grátis" hint="0 = paga para começar"><Input type="number" min={0} max={90} value={s.billing.trialDays} onChange={(e) => up('billing', { trialDays: Math.max(0, Number(e.target.value) || 0) })} /></Field>
              <Field label="Tolerância de atraso (dias)" hint="Depois disso o acesso é suspenso"><Input type="number" min={0} max={60} value={s.billing.graceDays} onChange={(e) => up('billing', { graceDays: Math.max(0, Number(e.target.value) || 0) })} /></Field>
            </div>
          </Card>

          <Card className="space-y-4 p-5">
            <div>
              <h3 className="font-semibold">E-mail — Resend</h3>
              <p className="text-xs text-slate-500">Usado para recuperar senha e avisar quando um WhatsApp desconecta. Crie a conta grátis em resend.com.</p>
            </div>
            <Field label="Chave de API do Resend"><Input value={s.email.resendKey} onChange={(e) => up('email', { resendKey: e.target.value })} placeholder="re_..." autoComplete="off" /></Field>
            <Field label="Remetente" hint="Precisa ser de um domínio verificado no Resend. Sem domínio, use onboarding@resend.dev (só envia para o seu próprio e-mail).">
              <Input value={s.email.from} onChange={(e) => up('email', { from: e.target.value })} placeholder="ZapDesk <nao-responda@seudominio.com.br>" />
            </Field>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" onClick={() => test('email')} disabled={!!busy}>{busy === 'email' && <Loader2 size={14} className="animate-spin" />} Enviar e-mail de teste</Button>
              <span className="text-sm">{msg.email}</span>
            </div>
          </Card>
        </div>
      </div>

      <Card className="space-y-4 p-5">
        <div>
          <h3 className="font-semibold">Site, dados legais e marketing</h3>
          <p className="text-xs text-slate-500">Aparecem no rodapé do site, nos Termos de Uso e na Política de Privacidade.</p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Razão social"><Input value={s.site.legalName} onChange={(e) => up('site', { legalName: e.target.value })} /></Field>
          <Field label="CNPJ"><Input value={s.site.document} onChange={(e) => up('site', { document: e.target.value })} /></Field>
          <Field label="Endereço"><Input value={s.site.address} onChange={(e) => up('site', { address: e.target.value })} /></Field>
          <Field label="E-mail de contato / privacidade"><Input type="email" value={s.site.email} onChange={(e) => up('site', { email: e.target.value })} /></Field>
          <Field label="WhatsApp do comercial" hint="Com DDI e DDD. Mostra o botão verde no site."><Input value={s.site.whatsapp} onChange={(e) => up('site', { whatsapp: e.target.value.replace(/\D/g, '') })} placeholder="5592999999999" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Google Analytics" hint="ID G-XXXX"><Input value={s.site.gaId} onChange={(e) => up('site', { gaId: e.target.value.trim() })} placeholder="G-..." /></Field>
            <Field label="Meta Pixel" hint="Só números"><Input value={s.site.pixelId} onChange={(e) => up('site', { pixelId: e.target.value.replace(/\D/g, '') })} /></Field>
          </div>
        </div>
      </Card>

      <div className="sticky bottom-0 flex justify-end bg-gradient-to-t from-slate-100 py-3">
        <Button onClick={() => save()}>{saved ? 'Salvo ✓' : 'Salvar configurações'}</Button>
      </div>
    </div>
  );
}

function CopyBtn({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button onClick={() => { navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1500); }} title="Copiar" className="shrink-0 rounded p-1.5 hover:bg-slate-200">
      {ok ? '✓' : <Copy size={14} />}
    </button>
  );
}
