'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AlertTriangle, Bot, Building2, CreditCard, Lock, Cable, LayoutDashboard, LogOut, Menu, MessagesSquare, Plug, Settings, Sparkles, SquareKanban, Tags, Users, UsersRound, X, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, initials } from '@/lib/client';
import { AppearanceButton } from './appearance';
import { PushButton } from './push-button';
import { Logo, LogoMark } from './brand';
import { cx } from './ui';
import { ROLE_LABEL, isAdminRole, isManagerRole, useMe } from './session';

/** Menu lateral fixo no computador; no celular vira gaveta aberta pelo botão ☰. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const me = useMe();
  useEffect(() => setOpen(false), [path]);
  return (
    <div className="flex h-dvh flex-col overflow-hidden md:flex-row">
      <header className="flex items-center gap-3 bg-zinc-900 px-3 py-2 text-white md:hidden">
        <button onClick={() => setOpen(true)} className="rounded p-1.5 hover:bg-zinc-800" aria-label="Abrir menu"><Menu size={22} /></button>
        <Logo size={26} tone="light" />
        <span className="ml-auto truncate text-xs text-zinc-400">{me.company?.name}</span>
      </header>
      {open && <div className="fixed inset-0 z-40 bg-black/50 md:hidden" onClick={() => setOpen(false)} />}
      <div className={cx('fixed inset-y-0 left-0 z-50 flex transition-transform md:static md:translate-x-0', open ? 'translate-x-0' : '-translate-x-full')}>
        <Sidebar onClose={() => setOpen(false)} />
      </div>
      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <BillingBanner />
        <div className="min-h-0 flex-1 overflow-hidden">{me.billing?.blocked && me.role !== 'SUPERADMIN' && path !== '/assinatura' ? <Blocked /> : children}</div>
      </main>
    </div>
  );
}

export function Sidebar({ onClose }: { onClose?: () => void }) {
  const me = useMe();
  const path = usePathname();
  const items = [
    { href: '/atendimentos', label: 'Atendimentos', icon: MessagesSquare, show: true },
    { href: '/dashboard', label: 'Painel', icon: LayoutDashboard, show: isManagerRole(me.role) },
    { href: '/kanban', label: 'Kanban', icon: SquareKanban, show: true },
    { href: '/contatos', label: 'Contatos', icon: UsersRound, show: true },
    { href: '/respostas-rapidas', label: 'Respostas rápidas', icon: Zap, show: true },
    { href: '/conexoes', label: 'Conexões', icon: Cable, show: isAdminRole(me.role) },
    { href: '/setores', label: 'Setores', icon: Tags, show: isAdminRole(me.role) },
    { href: '/usuarios', label: 'Usuários', icon: Users, show: isAdminRole(me.role) },
    { href: '/chatbot', label: 'Chatbot / URA', icon: Bot, show: isAdminRole(me.role) },
    { href: '/ia', label: 'Inteligência artificial', icon: Sparkles, show: isAdminRole(me.role) },
    { href: '/integracoes', label: 'Integração ERP', icon: Plug, show: isAdminRole(me.role) },
    { href: '/configuracoes', label: 'Configurações', icon: Settings, show: isAdminRole(me.role) },
    { href: '/assinatura', label: 'Assinatura', icon: CreditCard, show: isAdminRole(me.role) && !!me.billing && me.billing.status !== 'EXEMPT' },
    { href: '/empresas', label: 'Plataforma', icon: Building2, show: me.role === 'SUPERADMIN' },
  ];
  async function logout() {
    await api('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  }
  return (
    <aside className="flex w-60 shrink-0 flex-col bg-zinc-900 text-zinc-300">
      <div className="flex items-center gap-2 px-4 py-4">
        <LogoMark size={34} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="text-[17px] font-extrabold tracking-tight text-white">Zap<span className="text-emerald-400">Desk</span></div>
          {!me.companies && <div className="truncate text-xs text-zinc-400">{me.company?.name}</div>}
        </div>
        {onClose && <button onClick={onClose} className="rounded p-1 hover:bg-zinc-800 md:hidden" aria-label="Fechar menu"><X size={18} /></button>}
      </div>
      {me.companies && <CompanySwitcher />}
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 scroll-thin">
        {items.filter((i) => i.show).map((i) => (
          <Link
            key={i.href}
            href={i.href}
            className={cx('flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition', path.startsWith(i.href) ? 'bg-emerald-600 text-white' : 'hover:bg-zinc-800 hover:text-white')}
          >
            <i.icon size={18} /> {i.label}
          </Link>
        ))}
      </nav>
      <div className="flex items-center gap-1.5 border-t border-zinc-800 p-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-700 text-xs font-bold text-white">{initials(me.name)}</div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm text-white">{me.name}</div>
          <div className="truncate text-[11px] text-zinc-400">{ROLE_LABEL[me.role]}</div>
        </div>
        <PushButton />
        <AppearanceButton />
        <button onClick={logout} title="Sair" className="rounded p-1 hover:bg-zinc-800"><LogOut size={16} /></button>
      </div>
    </aside>
  );
}

/** Administrador global: escolhe em qual empresa está trabalhando. */
function CompanySwitcher() {
  const me = useMe();
  const [busy, setBusy] = useState(false);
  async function enter(id: string) {
    if (id === me.companyId) return;
    setBusy(true);
    try {
      await api(`/api/companies/${id}/enter`, { method: 'POST' });
      window.location.href = '/atendimentos';
    } catch (e) {
      alert((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <div className="mx-3 mb-3">
      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Empresa</label>
      <select
        value={me.companyId}
        disabled={busy}
        onChange={(e) => enter(e.target.value)}
        className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-2 py-1.5 text-sm text-white outline-none focus:border-emerald-500"
      >
        {me.companies!.map((c) => <option key={c.id} value={c.id}>{c.name}{c.active ? '' : ' (suspensa)'}</option>)}
      </select>
    </div>
  );
}

/** Aviso de teste acabando / pagamento atrasado (só para quem administra). */
function BillingBanner() {
  const me = useMe();
  const path = usePathname();
  const b = me.billing;
  if (!b?.warning || b.blocked || !isAdminRole(me.role) || path === '/assinatura') return null;
  return (
    <div className="flex items-center gap-2 bg-amber-50 px-4 py-2 text-sm text-amber-800">
      <AlertTriangle size={16} className="shrink-0" />
      <span className="flex-1">{b.warning}</span>
      <Link href="/assinatura" className="shrink-0 rounded-md bg-amber-600 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-700">{b.status === 'TRIAL' ? 'Assinar agora' : 'Pagar agora'}</Link>
    </div>
  );
}

function Blocked() {
  const me = useMe();
  const admin = isAdminRole(me.role);
  return (
    <div className="flex h-full items-center justify-center p-6">
      <div className="max-w-md text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-amber-700"><Lock size={30} /></span>
        <h1 className="mt-5 text-2xl font-bold text-slate-900">{me.billing?.warning ?? 'Acesso suspenso'}</h1>
        <p className="mt-2 text-slate-500">
          {admin ? 'Regularize a assinatura para liberar o painel na hora. Seus dados e conversas continuam guardados.' : 'Peça ao administrador da sua empresa para regularizar a assinatura.'}
        </p>
        {admin && <Link href="/assinatura" className="mt-6 inline-block rounded-xl bg-emerald-600 px-6 py-3 font-semibold text-white hover:bg-emerald-700">Ir para Assinatura</Link>}
      </div>
    </div>
  );
}
