'use client';
import Link from 'next/link';
import { CheckCircle2, Eye, EyeOff, Loader2, Lock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { AuthShell } from '@/components/site/auth-shell';
import { IconInput } from '@/components/site/icon-input';
import { ErrorText } from '@/components/ui';

export default function RedefinirSenhaPage() {
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => { setToken(new URLSearchParams(window.location.search).get('token') ?? ''); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) return setError('As senhas não conferem');
    setLoading(true);
    setError(null);
    try {
      await api('/api/auth/reset', { body: { token, password } });
      setDone(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }
  const eye = <button type="button" onClick={() => setShow(!show)} className="p-1 text-slate-400 hover:text-slate-600" aria-label="Mostrar senha">{show ? <EyeOff size={17} /> : <Eye size={17} />}</button>;
  return (
    <AuthShell>
      {done ? (
        <div className="text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600"><CheckCircle2 size={32} /></span>
          <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-slate-900">Senha alterada!</h1>
          <p className="mt-2 text-slate-500">Por segurança, encerramos as sessões abertas em outros aparelhos.</p>
          <Link href="/login" className="mt-8 block rounded-xl bg-emerald-600 py-3 font-semibold text-white hover:bg-emerald-700">Entrar com a nova senha</Link>
        </div>
      ) : (
        <>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Criar nova senha</h1>
          <p className="mt-1.5 text-slate-500">Use pelo menos 8 caracteres.</p>
          {!token && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">Link incompleto. Abra o link do e-mail novamente.</p>}
          <form onSubmit={submit} className="mt-8 space-y-4">
            <IconInput icon={Lock} label="Nova senha" type={show ? 'text' : 'password'} value={password} onChange={setPassword} autoComplete="new-password" minLength={8} right={eye} />
            <IconInput icon={Lock} label="Repita a senha" type={show ? 'text' : 'password'} value={confirm} onChange={setConfirm} autoComplete="new-password" minLength={8} />
            <ErrorText error={error} />
            <button disabled={loading || !token} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
              {loading && <Loader2 size={18} className="animate-spin" />} Salvar nova senha
            </button>
          </form>
        </>
      )}
    </AuthShell>
  );
}
