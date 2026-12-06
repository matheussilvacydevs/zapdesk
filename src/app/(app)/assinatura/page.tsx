'use client';
import { Building2, Check, CreditCard, ExternalLink, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { PLANS, TEST_PLAN, brl, planById } from '@/lib/plans';
import { PageShell } from '@/components/page';
import { Button, Card, ErrorText, Field, Input, PageHeader, cx } from '@/components/ui';

type Data = {
  configured: boolean;
  sandbox: boolean;
  company: { name: string; document: string | null; plan: string | null; planName: string | null; trialEndsAt: string | null; paidUntil: string | null; hasSubscription: boolean };
  state: { status: string; blocked: boolean; warning: string | null; daysLeft: number | null };
  beneficiary: { name: string; document: string; address: string } | null;
  payments: { id: string; value: number; status: string; dueDate: string; paymentDate: string | null; invoiceUrl: string; billingType: string }[];
};

const STATUS: Record<string, [string, string]> = {
  EXEMPT: ['Isenta', 'bg-slate-100 text-slate-600'],
  TRIAL: ['Teste grátis', 'bg-sky-100 text-sky-700'],
  ACTIVE: ['Ativa', 'bg-emerald-100 text-emerald-700'],
  OVERDUE: ['Pagamento em atraso', 'bg-red-50 text-red-700'],
  CANCELED: ['Cancelada', 'bg-slate-200 text-slate-600'],
};
const PAY: Record<string, [string, string]> = {
  PENDING: ['Aguardando', 'text-amber-700'], OVERDUE: ['Vencida', 'text-red-700'], RECEIVED: ['Paga', 'text-emerald-700'], CONFIRMED: ['Paga', 'text-emerald-700'],
  RECEIVED_IN_CASH: ['Paga', 'text-emerald-700'], REFUNDED: ['Estornada', 'text-slate-500'],
};
const METHOD: Record<string, string> = { PIX: 'Pix', BOLETO: 'Boleto', CREDIT_CARD: 'Cartão', UNDEFINED: 'Pix, boleto ou cartão' };
const date = (d: string | null) => (d ? new Date(d.length === 10 ? `${d}T12:00:00` : d).toLocaleDateString('pt-BR') : '—');

export default function AssinaturaPage() {
  const [d, setD] = useState<Data | null>(null);
  const [plan, setPlan] = useState('profissional');
  const [doc, setDoc] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);

  const load = useCallback(() => api<Data>('/api/billing').then((r) => { setD(r); setPlan((p) => r.company.plan ?? p); }), []);
  useEffect(() => { load(); }, [load]);
  if (!d) return <PageShell><PageHeader title="Assinatura" /><div className="flex justify-center p-10 text-slate-400"><Loader2 className="animate-spin" /></div></PageShell>;

  const current = planById(d.company.plan);
  const chosen = planById(plan) ?? PLANS[1];
  const plans = d.company.plan === TEST_PLAN.id ? [...PLANS, TEST_PLAN] : PLANS;
  const open = d.payments.filter((p) => p.status === 'PENDING' || p.status === 'OVERDUE').sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
  const changing = d.company.hasSubscription && plan !== d.company.plan;
  const upToDate = d.state.status === 'ACTIVE' && d.company.hasSubscription && !open;
  const [label, badge] = STATUS[d.state.status] ?? [d.state.status, 'bg-slate-100'];

  async function pay() {
    setBusy(true);
    setError(null);
    // abre a aba já no clique (evita bloqueio de pop-up) e depois aponta para a fatura
    const win = window.open('about:blank', '_blank');
    try {
      const r = await api<{ invoiceUrl: string | null }>('/api/billing/subscribe', { body: { plan, document: doc || undefined } });
      await load();
      if (r.invoiceUrl) {
        setLink(r.invoiceUrl);
        if (win) win.location.href = r.invoiceUrl;
      } else {
        win?.close();
        if (!changing) setError('Nenhuma cobrança em aberto no momento.');
      }
    } catch (e) {
      win?.close();
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function cancel() {
    if (!confirm('Cancelar a assinatura? O acesso continua até o fim do período já pago.')) return;
    try {
      await api('/api/billing/cancel', { method: 'POST' });
      load();
    } catch (e) { alert((e as Error).message); }
  }

  return (
    <PageShell>
      <PageHeader title="Assinatura" subtitle={d.company.name} />
      {d.sandbox && d.configured && <div className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Modo de teste do Asaas (sandbox): os pagamentos não são reais.</div>}

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex flex-wrap items-start gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white"><CreditCard size={22} /></span>
              <div className="min-w-0 flex-1">
                <div className="text-sm text-slate-500">Plano atual</div>
                <div className="text-xl font-bold text-slate-900">{current ? `${current.name} · ${brl(current.price)}/mês` : 'Nenhum plano escolhido'}</div>
                <div className="mt-1 text-sm text-slate-500">
                  {d.state.status === 'TRIAL' && d.company.trialEndsAt && <>Teste grátis até <b>{date(d.company.trialEndsAt)}</b>. </>}
                  {d.company.paidUntil && <>Pago até <b>{date(d.company.paidUntil)}</b>. </>}
                  {open && <>Próxima cobrança: <b>{brl(open.value)}</b> com vencimento em <b>{date(open.dueDate)}</b>.</>}
                </div>
              </div>
              <span className={cx('rounded-full px-2.5 py-1 text-xs font-semibold', badge)}>{label}</span>
            </div>
            {d.state.status === 'EXEMPT' && (
              <p className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
                Esta empresa está <b>isenta de cobrança</b> (definido pelo administrador da plataforma) e não será bloqueada.
                {d.configured && ' Se quiser, você pode assinar um plano abaixo mesmo assim.'}
              </p>
            )}
            {d.state.warning && <p className={cx('mt-4 rounded-lg p-3 text-sm', d.state.blocked ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800')}>{d.state.warning}</p>}
          </Card>

          <div>
            <h3 className="mb-3 font-semibold text-slate-800">{d.company.hasSubscription ? 'Trocar de plano' : 'Escolha o plano'}</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              {plans.map((p) => (
                <button key={p.id} onClick={() => setPlan(p.id)} className={cx('relative rounded-xl border bg-surface p-4 text-left transition', plan === p.id ? 'border-emerald-500 ring-4 ring-emerald-500/15' : 'hover:border-slate-400')}>
                  {p.id === d.company.plan && <span className="absolute -top-2 right-3 rounded-full bg-slate-700 px-2 text-[10px] font-semibold text-white">atual</span>}
                  <div className="font-bold text-slate-900">{p.name}</div>
                  <div className="text-sm text-slate-500"><b className="text-lg text-slate-800">{brl(p.price)}</b>/mês</div>
                  <ul className="mt-2 space-y-1 text-xs text-slate-500">
                    {p.features.slice(0, 3).map((f) => <li key={f} className="flex gap-1"><Check size={13} className="mt-0.5 shrink-0 text-emerald-600" />{f}</li>)}
                  </ul>
                </button>
              ))}
            </div>
          </div>

          <Card className="overflow-hidden">
            <div className="border-b px-5 py-3 font-semibold">Faturas</div>
            {d.payments.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                    <tr><th className="px-5 py-2">Vencimento</th><th className="px-3 py-2">Valor</th><th className="px-3 py-2">Situação</th><th className="px-3 py-2">Pago em</th><th className="px-5 py-2" /></tr>
                  </thead>
                  <tbody className="divide-y">
                    {d.payments.map((p) => {
                      const [l, c] = PAY[p.status] ?? [p.status, 'text-slate-500'];
                      return (
                        <tr key={p.id}>
                          <td className="px-5 py-2.5">{date(p.dueDate)}</td>
                          <td className="px-3 py-2.5 font-medium">{brl(p.value)}</td>
                          <td className={cx('px-3 py-2.5 font-medium', c)}>{l}</td>
                          <td className="px-3 py-2.5 text-slate-500">{date(p.paymentDate)}</td>
                          <td className="px-5 py-2.5 text-right"><a href={p.invoiceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-emerald-700 hover:underline">Ver fatura <ExternalLink size={13} /></a></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="p-5 text-sm text-slate-400">Nenhuma fatura ainda.</p>
            )}
          </Card>
        </div>

        {/* Pagamento */}
        <div className="space-y-4">
          <Card className="space-y-4 p-5">
            <h3 className="font-semibold text-slate-900">Pagamento</h3>
            {!d.configured ? (
              <p className="text-sm text-slate-500">O pagamento online ainda não está disponível. Fale com o suporte do ZapDesk.</p>
            ) : (
              <>
                {d.beneficiary && (
                  <div className="rounded-xl border bg-slate-50 p-3 text-sm">
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500"><Building2 size={13} /> Você vai pagar para</div>
                    <div className="font-semibold text-slate-800">{d.beneficiary.name}</div>
                    {d.beneficiary.document && <div className="text-slate-600">CNPJ/CPF {d.beneficiary.document}</div>}
                    {d.beneficiary.address && <div className="mt-1 text-xs leading-relaxed text-slate-500">{d.beneficiary.address}</div>}
                  </div>
                )}
                {!d.company.document && (
                  <Field label="CPF ou CNPJ da sua empresa" hint="Obrigatório para emitir a cobrança">
                    <Input value={doc} onChange={(e) => setDoc(e.target.value)} inputMode="numeric" placeholder="00.000.000/0000-00" />
                  </Field>
                )}
                <div className="flex items-baseline justify-between border-t pt-3">
                  <span className="text-sm text-slate-500">Plano {chosen.name}</span>
                  <span className="text-xl font-bold text-slate-900">{brl(chosen.price)}<span className="text-sm font-normal text-slate-500">/mês</span></span>
                </div>
                <ErrorText error={error} />
                <Button className="w-full" onClick={pay} disabled={busy || (!d.company.document && !doc) || (upToDate && !changing)}>
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <Lock size={15} />}
                  {changing ? `Mudar para ${chosen.name}` : upToDate ? 'Tudo em dia ✓' : open || d.company.hasSubscription ? 'Pagar agora' : `Assinar ${chosen.name}`}
                </Button>
                {link && <a href={link} target="_blank" rel="noreferrer" className="block text-center text-sm text-emerald-700 hover:underline">A fatura não abriu? Clique aqui</a>}
                <p className="flex items-start gap-1.5 text-xs text-slate-500"><ShieldCheck size={14} className="mt-0.5 shrink-0 text-emerald-600" /> Pagamento processado pelo Asaas, por {METHOD.UNDEFINED}. A liberação é automática assim que o pagamento é confirmado.</p>
              </>
            )}
          </Card>
          {d.company.hasSubscription && d.state.status !== 'CANCELED' && (
            <button onClick={cancel} className="w-full text-center text-xs text-slate-400 hover:text-red-600">Cancelar assinatura</button>
          )}
        </div>
      </div>
    </PageShell>
  );
}
