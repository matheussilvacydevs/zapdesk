'use client';
import Link from 'next/link';
import { Loader2, Mail, MailCheck } from 'lucide-react';
import { useState } from 'react';
import { api } from '@/lib/client';
import { AuthShell } from '@/components/site/auth-shell';
import { IconInput } from '@/components/site/icon-input';
import { ErrorText } from '@/components/ui';

export default function EsqueciSenhaPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await api('/api/auth/forgot', { body: { email } });
      setSent(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }
  return (
    <AuthShell>
      {sent ? (
        <div className="text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600"><MailCheck size={32} /></span>
          <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-slate-900">Confira seu e-mail</h1>
          <p className="mt-2 text-slate-500">Se <b className="text-slate-700">{email}</b> tiver cadastro, você vai receber um link para criar uma nova senha. Ele vale por 1 hora. Veja também a caixa de spam.</p>
          <Link href="/login" className="mt-8 block rounded-xl bg-emerald-600 py-3 font-semibold text-white hover:bg-emerald-700">Voltar ao login</Link>
        </div>
      ) : (
        <>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Esqueceu a senha?</h1>
          <p className="mt-1.5 text-slate-500">Informe seu e-mail e enviaremos um link para criar uma nova.</p>
          <form onSubmit={submit} className="mt-8 space-y-4">
            <IconInput icon={Mail} label="E-mail" type="email" value={email} onChange={setEmail} autoComplete="username" autoFocus placeholder="voce@empresa.com" />
            <ErrorText error={error} />
            <button disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
              {loading && <Loader2 size={18} className="animate-spin" />} Enviar link
            </button>
          </form>
          <p className="mt-8 text-center text-sm text-slate-500">Lembrou? <Link href="/login" className="font-semibold text-emerald-700 hover:underline">Entrar</Link></p>
        </>
      )}
    </AuthShell>
  );
}
