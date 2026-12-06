'use client';
import Link from 'next/link';
import { Building2, CheckCircle2, Eye, EyeOff, FileText, Loader2, Lock, Mail, Phone, User } from 'lucide-react';
import { useState } from 'react';
import { api } from '@/lib/client';
import { PLANS, brl, planById } from '@/lib/plans';
import { AuthShell } from '@/components/site/auth-shell';
import { IconInput } from '@/components/site/icon-input';
import { ErrorText, cx } from '@/components/ui';

/** (92) 99999-9999 */
function maskPhone(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

function maskDoc(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 14);
  if (d.length <= 11) return d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1-$2');
  return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2');
}

function strength(p: string) {
  let s = 0;
  if (p.length >= 8) s++;
  if (p.length >= 12) s++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  return s;
}
const STRENGTH = ['Muito fraca', 'Fraca', 'Razoável', 'Boa', 'Forte'];
const STRENGTH_COLOR = ['bg-red-500', 'bg-red-500', 'bg-amber-500', 'bg-emerald-500', 'bg-emerald-600'];

export function SignupForm({ initialPlan }: { initialPlan?: string }) {
  const [f, setF] = useState({ company: '', document: '', phone: '', name: '', email: '', password: '', plan: planById(initialPlan)?.id ?? 'profissional', website: '' });
  const [show, setShow] = useState(false);
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const st = strength(f.password);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!agree) return setError('Aceite os Termos de Uso e a Política de Privacidade para continuar.');
    setLoading(true);
    setError(null);
    try {
      const r = await api<{ pending: boolean }>('/api/auth/register', { body: { ...f, terms: true } });
      // sem aprovação manual: já entra e vai conectar o WhatsApp
      if (!r.pending) return void (window.location.href = '/conexoes');
      setDone(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <AuthShell>
        <div className="text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600"><CheckCircle2 size={34} /></span>
          <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-slate-900">Cadastro recebido!</h1>
          <p className="mt-2 text-slate-500">
            Nossa equipe vai conferir os dados da <b className="text-slate-700">{f.company}</b> e liberar o acesso. Avisaremos pelo WhatsApp <b className="text-slate-700">{f.phone}</b>.
          </p>
          <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-500 ring-1 ring-slate-200">Depois de liberado, entre com o e-mail <b className="text-slate-700">{f.email}</b> e a senha que você criou.</p>
          <div className="mt-8 flex flex-col gap-2">
            <Link href="/login" className="rounded-xl bg-emerald-600 py-3 font-semibold text-white hover:bg-emerald-700">Ir para o login</Link>
            <Link href="/" className="rounded-xl py-3 text-sm font-medium text-slate-500 hover:bg-slate-200/60">Voltar ao site</Link>
          </div>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell wide>
      <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Crie sua conta</h1>
      <p className="mt-1.5 text-slate-500">Leva 1 minuto. Depois é só conectar o WhatsApp.</p>

      <form onSubmit={submit} className="mt-7 space-y-6">
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700">Plano</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {PLANS.map((p) => (
              <button type="button" key={p.id} onClick={() => set('plan')(p.id)}
                className={cx('relative rounded-xl border bg-surface p-3 text-left transition', f.plan === p.id ? 'border-emerald-500 ring-4 ring-emerald-500/15' : 'border-slate-300 hover:border-slate-400')}>
                {p.highlight && <span className="absolute -top-2 right-2 rounded-full bg-emerald-600 px-1.5 text-[10px] font-semibold text-white">popular</span>}
                <div className="text-sm font-bold text-slate-900">{p.name}</div>
                <div className="text-sm text-slate-500"><b className="text-slate-800">{brl(p.price)}</b>/mês</div>
                <div className="mt-1 text-[11px] text-slate-400">{p.maxUsers} atendentes · {p.maxConnections} {p.maxConnections === 1 ? 'número' : 'números'}</div>
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">Sua empresa</legend>
          <IconInput icon={Building2} label="Nome da empresa" value={f.company} onChange={set('company')} placeholder="Ex.: Fibra Net Telecom" autoComplete="organization" />
          <div className="grid gap-4 sm:grid-cols-2">
            <IconInput icon={Phone} label="WhatsApp do responsável" value={f.phone} onChange={(v) => set('phone')(maskPhone(v))} placeholder="(92) 99999-9999" inputMode="tel" autoComplete="tel" />
            <IconInput icon={FileText} label="CNPJ ou CPF" value={f.document} onChange={(v) => set('document')(maskDoc(v))} placeholder="Para a nota e a cobrança" inputMode="numeric" />
          </div>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">Seu acesso (administrador)</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <IconInput icon={User} label="Seu nome" value={f.name} onChange={set('name')} placeholder="Nome e sobrenome" autoComplete="name" />
            <IconInput icon={Mail} label="E-mail" type="email" value={f.email} onChange={set('email')} placeholder="voce@empresa.com" autoComplete="email" />
          </div>
          <div>
            <IconInput icon={Lock} label="Senha" type={show ? 'text' : 'password'} value={f.password} onChange={set('password')} placeholder="Mínimo 8 caracteres" autoComplete="new-password" minLength={8}
              right={<button type="button" onClick={() => setShow(!show)} className="p-1 text-slate-400 hover:text-slate-600" aria-label={show ? 'Esconder senha' : 'Mostrar senha'}>{show ? <EyeOff size={17} /> : <Eye size={17} />}</button>} />
            {f.password && (
              <div className="mt-2 flex items-center gap-2">
                <div className="flex flex-1 gap-1">{[0, 1, 2, 3].map((i) => <span key={i} className={cx('h-1 flex-1 rounded-full', i < st ? STRENGTH_COLOR[st] : 'bg-slate-200')} />)}</div>
                <span className="w-20 text-right text-xs text-slate-500">{STRENGTH[st]}</span>
              </div>
            )}
          </div>
        </fieldset>

        {/* armadilha para robôs */}
        <input type="text" name="website" value={f.website} onChange={(e) => set('website')(e.target.value)} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />

        <label className="flex items-start gap-2.5 text-sm text-slate-600">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 accent-emerald-600" />
          <span>Li e aceito os <a href="/termos" target="_blank" className="font-medium text-emerald-700 underline">Termos de Uso</a> e a <a href="/privacidade" target="_blank" className="font-medium text-emerald-700 underline">Política de Privacidade</a>.</span>
        </label>

        <ErrorText error={error} />
        <button disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 font-semibold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-700 disabled:opacity-60">
          {loading && <Loader2 size={18} className="animate-spin" />} {loading ? 'Enviando...' : 'Criar minha conta'}
        </button>
      </form>
      <p className="mt-8 text-center text-sm text-slate-500">
        Já tem conta? <Link href="/login" className="font-semibold text-emerald-700 hover:underline">Entrar</Link>
      </p>
    </AuthShell>
  );
}
