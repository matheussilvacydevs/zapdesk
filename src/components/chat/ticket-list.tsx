'use client';
import { Bot, Plus, Search } from 'lucide-react';
import { initials, timeLabel } from '@/lib/client';
import { cx } from '../ui';
import type { Ticket } from './types';

export type Tab = 'open' | 'pending' | 'bot' | 'all' | 'closed';

export function Avatar({ name, url, size = 40 }: { name: string; url?: string | null; size?: number }) {
  if (url) return <img src={url} alt="" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  return (
    <div className="flex shrink-0 items-center justify-center rounded-full bg-emerald-100 font-semibold text-emerald-700" style={{ width: size, height: size, fontSize: size / 2.8 }}>
      {initials(name)}
    </div>
  );
}

type Props = {
  tab: Tab;
  setTab: (t: Tab) => void;
  tabs: { key: Tab; label: string; count?: number }[];
  tickets: Ticket[];
  selectedId: string | null;
  onSelect: (t: Ticket) => void;
  search: string;
  setSearch: (s: string) => void;
  onNew: () => void;
  className?: string;
};

export function TicketList({ tab, setTab, tabs, tickets, selectedId, onSelect, search, setSearch, onNew, className }: Props) {
  return (
    <div className={cx('w-full shrink-0 flex-col border-r border-slate-200 bg-surface md:w-[300px] lg:w-[340px] xl:w-[360px]', className)}>
      <div className="space-y-3 border-b p-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-2.5 top-2.5 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar nome, número, CPF, protocolo"
              className="w-full rounded-lg bg-slate-100 py-2 pl-8 pr-3 text-base outline-none sm:text-sm focus:ring-2 focus:ring-emerald-200"
            />
          </div>
          <button onClick={onNew} title="Novo atendimento" className="rounded-lg bg-emerald-600 p-2 text-white hover:bg-emerald-700"><Plus size={18} /></button>
        </div>
        <div className="flex gap-1 overflow-x-auto scroll-thin">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={cx('flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium', tab === t.key ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200')}
            >
              {t.label}
              {!!t.count && <span className={cx('rounded-full px-1.5 text-[10px]', tab === t.key ? 'bg-white/25' : 'bg-red-500 text-white')}>{t.count}</span>}
            </button>
          ))}
        </div>
      </div>
      <div className="flex-1 overflow-y-auto scroll-thin">
        {tickets.length === 0 && <div className="p-8 text-center text-sm text-slate-400">Nenhum atendimento aqui.</div>}
        {tickets.map((t) => (
          <button
            key={t.id}
            onClick={() => onSelect(t)}
            className={cx('flex w-full gap-3 border-b border-slate-100 px-3 py-3 text-left transition hover:bg-slate-50', selectedId === t.id && 'bg-emerald-50 hover:bg-emerald-50')}
          >
            <Avatar name={t.contact.name} url={t.contact.avatarUrl} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-semibold">{t.contact.name}</span>
                <span className={cx('shrink-0 text-[11px]', t.unreadCount ? 'font-semibold text-emerald-600' : 'text-slate-400')}>{timeLabel(t.lastMessageAt)}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs text-slate-500">{t.lastMessage?.replace(/[*_~]/g, '') || '—'}</span>
                {t.unreadCount > 0 && <span className="shrink-0 rounded-full bg-emerald-500 px-1.5 text-[10px] font-bold text-white">{t.unreadCount}</span>}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1">
                {t.status === 'BOT' && <span className="inline-flex items-center gap-0.5 rounded bg-violet-100 px-1.5 text-[10px] font-medium text-violet-700"><Bot size={10} /> Bot</span>}
                {t.queue && <span className="rounded px-1.5 text-[10px] font-medium text-white" style={{ background: t.queue.color }}>{t.queue.name}</span>}
                {t.user && tab !== 'open' && <span className="rounded bg-slate-100 px-1.5 text-[10px] text-slate-600">{t.user.name}</span>}
                {t.contact.tags.slice(0, 2).map(({ tag }) => (
                  <span key={tag.id} className="rounded px-1.5 text-[10px] text-white" style={{ background: tag.color }}>{tag.name}</span>
                ))}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
