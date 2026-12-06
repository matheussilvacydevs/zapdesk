'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bot, Building2, Cable, LayoutDashboard, LogOut, MessageCircle, MessagesSquare, Plug, Settings, Tags, Users, UsersRound, Zap } from 'lucide-react';
import { api, initials } from '@/lib/client';
import { cx } from './ui';
import { isAdminRole, isManagerRole, useMe } from './session';

export function Sidebar() {
  const me = useMe();
  const path = usePathname();
  const items = [
    { href: '/atendimentos', label: 'Atendimentos', icon: MessagesSquare, show: true },
    { href: '/dashboard', label: 'Painel', icon: LayoutDashboard, show: isManagerRole(me.role) },
    { href: '/contatos', label: 'Contatos', icon: UsersRound, show: true },
    { href: '/respostas-rapidas', label: 'Respostas rápidas', icon: Zap, show: true },
    { href: '/conexoes', label: 'Conexões', icon: Cable, show: isAdminRole(me.role) },
    { href: '/setores', label: 'Setores', icon: Tags, show: isAdminRole(me.role) },
    { href: '/usuarios', label: 'Usuários', icon: Users, show: isAdminRole(me.role) },
    { href: '/chatbot', label: 'Chatbot / URA', icon: Bot, show: isAdminRole(me.role) },
    { href: '/integracoes', label: 'Integração ERP', icon: Plug, show: isAdminRole(me.role) },
    { href: '/configuracoes', label: 'Configurações', icon: Settings, show: isAdminRole(me.role) },
    { href: '/empresas', label: 'Empresas', icon: Building2, show: me.role === 'SUPERADMIN' },
  ];
  async function logout() {
    await api('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  }
  return (
    <aside className="flex w-60 shrink-0 flex-col bg-slate-900 text-slate-300">
      <div className="flex items-center gap-2 px-4 py-4">
        <div className="rounded-lg bg-emerald-500 p-1.5 text-white"><MessageCircle size={20} /></div>
        <div className="min-w-0">
          <div className="font-bold text-white">ZapDesk</div>
          <div className="truncate text-xs text-slate-400">{me.company?.name}</div>
        </div>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 scroll-thin">
        {items.filter((i) => i.show).map((i) => (
          <Link
            key={i.href}
            href={i.href}
            className={cx('flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition', path.startsWith(i.href) ? 'bg-emerald-600 text-white' : 'hover:bg-slate-800 hover:text-white')}
          >
            <i.icon size={18} /> {i.label}
          </Link>
        ))}
      </nav>
      <div className="flex items-center gap-2 border-t border-slate-800 p-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-700 text-xs font-bold text-white">{initials(me.name)}</div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm text-white">{me.name}</div>
          <div className="text-[11px] text-slate-400">{{ SUPERADMIN: 'Super admin', ADMIN: 'Administrador', SUPERVISOR: 'Supervisor', AGENT: 'Atendente' }[me.role]}</div>
        </div>
        <button onClick={logout} title="Sair" className="rounded p-1.5 hover:bg-slate-800"><LogOut size={16} /></button>
      </div>
    </aside>
  );
}
