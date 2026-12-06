'use client';
import { Barcode, Check, CheckCircle2, Copy, CreditCard, ExternalLink, Loader2, Lock, QrCode, ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/client';
import { brl } from '@/lib/plans';
import { useMe } from '@/components/session';
import { Button, ErrorText, Field, Input, Modal, Toggle, cx } from '@/components/ui';

type Checkout = {
  id: string; status: string; paid: boolean; value: number; dueDate: string; description?: string | null;
  invoiceUrl?: string; bankSlipUrl?: string | null;
  pix?: { encodedImage: string; payload: string; expirationDate: string } | null;
  boleto?: { identificationField: string; barCode: string } | null;
};
type Tab = 'pix' | 'card' | 'boleto';

const only = (v: string) => v.replace(/\D/g, '');
const maskCard = (v: string) => only(v).slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ');
const maskExp = (v: string) => { const d = only(v).slice(0, 4); return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d; };
const maskCep = (v: string) => { const d = only(v).slice(0, 8); return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d; };
const maskPhone = (v: string) => { const d = only(v).slice(0, 11); return d.length > 10 ? d.replace(/(\d\d)(\d{5})(\d{0,4})/, '($1) $2-$3') : d.replace(/(\d\d)(\d{0,4})(\d{0,4})/, (_, a, b, c) => (b ? `(${a}) ${b}${c ? `-${c}` : ''}` : a)); };
const brand = (n: string) => (/^4/.test(n) ? 'Visa' : /^(5[1-5]|2[2-7])/.test(n) ? 'Mastercard' : /^3[47]/.test(n) ? 'Amex' : /^(4011|4312|4389|4514|4576|5041|5066|5067|509|6277|6362|6363|650|6516|6550)/.test(n) ? 'Elo' : /^(606282|3841)/.test(n) ? 'Hipercard' : '');

/** Pagamento dentro do ZapDesk: Pix (QR Code), cartão e boleto — processado pelo Asaas. */
export function CheckoutModal({ paymentId, document, onClose, onPaid }: { paymentId: string | null; document: string | null; onClose: () => void; onPaid: () => void }) {
  const me = useMe();
  const [d, setD] = useState<Checkout | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('pix');
  const [copied, setCopied] = useState('');
  const [paid, setPaid] = useState(false);
  const [renew, setRenew] = useState<boolean | null>(null);
  const done = useRef(false);

  useEffect(() => {
    if (!paymentId) return;
    setD(null); setErr(null); setPaid(false); setRenew(null); done.current = false;
    api<Checkout>(`/api/billing/checkout/${paymentId}`).then((r) => { setD(r); if (r.paid) finish(); }).catch((e) => setErr((e as Error).message));
    // fica de olho até o pagamento cair (Pix confirma em segundos)
    const t = setInterval(() => {
      if (done.current) return;
      api<Checkout>(`/api/billing/checkout/${paymentId}?status=1`).then((r) => r.paid && finish()).catch(() => {});
    }, 4000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentId]);

  function finish(r?: boolean) {
    if (done.current) return;
    done.current = true;
    setPaid(true);
    if (r !== undefined) setRenew(r);
    onPaid();
  }
  function copy(text: string, what: string) {
    navigator.clipboard.writeText(text);
    setCopied(what);
    setTimeout(() => setCopied(''), 2000);
  }

  return (
    <Modal open={!!paymentId} onClose={onClose} title="Pagamento">
      {paid ? (
        <div className="py-6 text-center">
          <CheckCircle2 size={56} className="mx-auto text-emerald-600" />
          <h3 className="mt-3 text-xl font-bold text-slate-900">Pagamento confirmado!</h3>
          <p className="mt-1 text-sm text-slate-500">Sua assinatura está em dia e o acesso já está liberado.</p>
          {renew && <p className="mt-2 text-sm text-slate-500">Os próximos meses serão cobrados automaticamente no mesmo cartão.</p>}
          <Button className="mt-5" onClick={onClose}>Continuar</Button>
        </div>
      ) : err ? (
        <ErrorText error={err} />
      ) : !d ? (
        <div className="flex justify-center p-10 text-slate-400"><Loader2 className="animate-spin" /></div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-slate-500">{d.description ?? 'Assinatura ZapDesk'}</span>
            <span className="text-2xl font-bold text-slate-900">{d.value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
          </div>
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 text-sm">
            {([['pix', 'Pix', QrCode], ['card', 'Cartão', CreditCard], ['boleto', 'Boleto', Barcode]] as const).map(([k, l, I]) => (
              <button key={k} onClick={() => setTab(k)} className={cx('flex items-center justify-center gap-1.5 rounded-lg py-2 font-medium transition', tab === k ? 'bg-surface text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700')}>
                <I size={16} /> {l}
              </button>
            ))}
          </div>

          {tab === 'pix' && (
            d.pix ? (
              <div className="space-y-3 text-center">
                <img src={`data:image/png;base64,${d.pix.encodedImage}`} alt="QR Code Pix" className="mx-auto h-56 w-56 rounded-xl border bg-white p-2" />
                <p className="text-sm text-slate-500">Abra o app do seu banco, escolha <b>Pix → Ler QR Code</b> ou use o código copia e cola:</p>
                <div className="flex gap-2">
                  <code className="min-w-0 flex-1 truncate rounded-lg bg-slate-100 px-3 py-2 text-left text-xs">{d.pix.payload}</code>
                  <Button variant="secondary" onClick={() => copy(d.pix!.payload, 'pix')}>{copied === 'pix' ? <Check size={15} /> : <Copy size={15} />} {copied === 'pix' ? 'Copiado' : 'Copiar'}</Button>
                </div>
                <p className="flex items-center justify-center gap-2 text-sm text-slate-500"><Loader2 size={14} className="animate-spin" /> Aguardando o pagamento… a confirmação aparece aqui sozinha.</p>
              </div>
            ) : (
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">O Pix não está disponível para esta cobrança agora. Use cartão ou boleto.</p>
            )
          )}

          {tab === 'card' && <CardForm paymentId={d.id} document={document} email={me.email} name={me.name} onPaid={(r) => finish(r)} />}

          {tab === 'boleto' && (
            d.boleto ? (
              <div className="space-y-3">
                <p className="text-sm text-slate-500">Vencimento em <b>{new Date(`${d.dueDate}T12:00:00`).toLocaleDateString('pt-BR')}</b>. O boleto leva até 3 dias úteis para compensar.</p>
                <div className="rounded-lg bg-slate-100 p-3 font-mono text-sm break-all">{d.boleto.identificationField}</div>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => copy(d.boleto!.identificationField, 'boleto')}>{copied === 'boleto' ? <Check size={15} /> : <Copy size={15} />} {copied === 'boleto' ? 'Copiado' : 'Copiar linha digitável'}</Button>
                  {d.bankSlipUrl && <a href={d.bankSlipUrl} target="_blank" rel="noreferrer"><Button variant="secondary"><ExternalLink size={15} /> Baixar PDF</Button></a>}
                </div>
              </div>
            ) : (
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Boleto indisponível para esta cobrança. Use Pix ou cartão.</p>
            )
          )}

          <p className="flex items-start gap-1.5 border-t pt-3 text-xs text-slate-500"><ShieldCheck size={14} className="mt-0.5 shrink-0 text-emerald-600" /> Pagamento seguro processado pelo Asaas. Os dados do cartão não ficam salvos no ZapDesk.</p>
        </div>
      )}
    </Modal>
  );
}

function CardForm({ paymentId, document, email, name, onPaid }: { paymentId: string; document: string | null; email: string; name: string; onPaid: (renew: boolean) => void }) {
  const [f, setF] = useState({ number: '', holderName: '', exp: '', ccv: '', cpfCnpj: document ?? '', email, postalCode: '', addressNumber: '', phone: '', autoRenew: true });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof typeof f, v: string | boolean) => setF((x) => ({ ...x, [k]: v }));
  const b = brand(only(f.number));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    const [mm, yy] = f.exp.split('/');
    if (!mm || !yy || yy.length !== 2) return setErr('Validade no formato MM/AA');
    setBusy(true);
    try {
      const r = await api<{ status: string; renew: boolean; challengeUrl: string | null }>(`/api/billing/checkout/${paymentId}`, {
        body: {
          card: { holderName: f.holderName, number: only(f.number), expiryMonth: mm, expiryYear: `20${yy}`, ccv: f.ccv },
          holder: { name: f.holderName || name, email: f.email, cpfCnpj: only(f.cpfCnpj), postalCode: only(f.postalCode), addressNumber: f.addressNumber, phone: only(f.phone) },
          autoRenew: f.autoRenew,
        },
      });
      if (r.challengeUrl) { window.location.href = r.challengeUrl; return; }
      if (['RECEIVED', 'CONFIRMED'].includes(r.status)) onPaid(r.renew);
      else setErr('O pagamento ficou em análise. Assim que for aprovado, a assinatura é liberada sozinha.');
    } catch (e) {
      setErr((e as Error).message.replace(/^[\w.]+: /, ''));
    } finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <Field label="Número do cartão">
        <div className="relative">
          <Input value={f.number} onChange={(e) => set('number', maskCard(e.target.value))} inputMode="numeric" autoComplete="cc-number" placeholder="0000 0000 0000 0000" required />
          {b && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500">{b}</span>}
        </div>
      </Field>
      <Field label="Nome impresso no cartão"><Input value={f.holderName} onChange={(e) => set('holderName', e.target.value.toUpperCase())} autoComplete="cc-name" required /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Validade"><Input value={f.exp} onChange={(e) => set('exp', maskExp(e.target.value))} inputMode="numeric" autoComplete="cc-exp" placeholder="MM/AA" required /></Field>
        <Field label="CVV"><Input value={f.ccv} onChange={(e) => set('ccv', only(e.target.value).slice(0, 4))} inputMode="numeric" autoComplete="cc-csc" placeholder="123" required /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="CPF/CNPJ do titular"><Input value={f.cpfCnpj} onChange={(e) => set('cpfCnpj', only(e.target.value).slice(0, 14))} inputMode="numeric" required /></Field>
        <Field label="Celular"><Input value={f.phone} onChange={(e) => set('phone', maskPhone(e.target.value))} inputMode="tel" autoComplete="tel-national" placeholder="(92) 99999-9999" required /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="CEP"><Input value={f.postalCode} onChange={(e) => set('postalCode', maskCep(e.target.value))} inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" required /></Field>
        <Field label="Número (endereço)"><Input value={f.addressNumber} onChange={(e) => set('addressNumber', e.target.value)} required /></Field>
      </div>
      <Field label="E-mail"><Input type="email" value={f.email} onChange={(e) => set('email', e.target.value)} autoComplete="email" required /></Field>
      <Toggle checked={f.autoRenew} onChange={(v) => set('autoRenew', v)} label="Cobrar os próximos meses automaticamente neste cartão" />
      <ErrorText error={err} />
      <Button type="submit" className="w-full" disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Lock size={15} />} Pagar com cartão</Button>
    </form>
  );
}
