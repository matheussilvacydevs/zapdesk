'use client';
import { Bot, Clock, UserRound } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { api, getSocket, timeLabel } from '@/lib/client';
import { useMe, isManagerRole } from '../session';
import { cx } from '../ui';
import { Avatar } from '../chat/ticket-list';
import type { Queue, Ticket } from '../chat/types';
import { KanbanDnd, type DndColumn } from './dnd';

type Group = 'status' | 'queue';
const STATUS = [
  { id: 'BOT', name: 'No bot', color: '#8b5cf6', accepts: false },
  { id: 'PENDING', name: 'Aguardando', color: '#f59e0b', accepts: true },
  { id: 'OPEN', name: 'Em atendimento', color: '#2563eb', accepts: true },
  { id: 'CLOSED', name: 'Encerrados hoje', color: '#16a34a', accepts: true },
];

function since(iso: string) {
  const m = Math.floor((Date.now() - +new Date(iso)) / 60000);
  return m < 1 ? 'agora' : m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h` : `${Math.floor(m / 1440)} d`;
}

/** Atendimentos em colunas: arrastar aceita, devolve para a fila, encerra ou transfere de setor. */
export function TicketBoard({ q, mine }: { q: string; mine: boolean }) {
  const me = useMe();
  const manager = isManagerRole(me.role);
  const [group, setGroup] = useState<Group>('status');
  const [tickets, setTickets] = useState<Record<string, Ticket>>({});
  const [queues, setQueues] = useState<Queue[]>([]);

  useEffect(() => {
    const today = new Date(new Date().toDateString());
    Promise.all([api<Ticket[]>('/api/tickets?tab=active'), api<Ticket[]>('/api/tickets?tab=closed')]).then(([a, c]) =>
      setTickets(Object.fromEntries([...a, ...c.filter((t) => new Date(t.lastMessageAt) >= today)].map((t) => [t.id, t]))));
    api<Queue[]>('/api/queues').then(setQueues);
    const s = getSocket();
    const fn = (t: Ticket) => setTickets((p) => ({ ...p, [t.id]: t }));
    s.on('ticket:update', fn);
    return () => { s.off('ticket:update', fn); };
  }, []);

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return Object.values(tickets)
      .filter((t) => (!mine || t.userId === me.id) && (!term || t.contact.name.toLowerCase().includes(term) || t.protocol.includes(term) || t.contact.number.includes(term)))
      .sort((a, b) => +new Date(b.lastMessageAt) - +new Date(a.lastMessageAt));
  }, [tickets, q, mine, me.id]);

  async function move(id: string, to: string) {
    const t = tickets[id];
    let body: Record<string, unknown> | null = null;
    if (group === 'status') {
      if (to === t.status) return;
      if (to === 'OPEN') body = t.status === 'CLOSED' ? { action: 'reopen' } : { action: 'accept' };
      else if (to === 'PENDING') body = t.status === 'CLOSED' ? null : { action: 'return' };
      else if (to === 'CLOSED') {
        if (!confirm(`Encerrar o atendimento de ${t.contact.name}? A mensagem de encerramento será enviada.`)) return;
        body = { action: 'close' };
      }
      if (!body) return alert('Para voltar um encerrado para a fila, reabra o atendimento.');
    } else {
      const queueId = to === 'none' ? null : to;
      if (queueId === t.queueId) return;
      body = { action: 'transfer', queueId };
    }
    try {
      const r = await api<Ticket>(`/api/tickets/${id}`, { method: 'PATCH', body });
      setTickets((p) => ({ ...p, [r.id]: r }));
    } catch (e) {
      alert((e as Error).message);
    }
  }

  const header = (name: string, color: string, count: number, icon?: React.ReactNode) => (
    <header className="flex items-center gap-2 px-3 pb-2 pt-3">
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} />
      <span className="truncate text-sm font-semibold text-slate-800">{name}</span>
      <span className="rounded-full bg-slate-200 px-1.5 text-[11px] font-medium text-slate-600">{count}</span>
      {icon && <span className="ml-auto text-slate-400">{icon}</span>}
    </header>
  );

  const columns: DndColumn<Ticket>[] = group === 'status'
    ? STATUS.filter((s) => manager || s.id !== 'BOT').map((s) => {
        const items = list.filter((t) => t.status === s.id);
        return { id: s.id, items, tint: s.color, accepts: s.accepts, header: header(s.name, s.color, items.length, s.id === 'BOT' ? <Bot size={14} /> : undefined) };
      })
    : [{ id: 'none', name: 'Sem setor', color: '#64748b' }, ...queues].map((qu) => {
        const items = list.filter((t) => t.status !== 'CLOSED' && (t.queueId ?? 'none') === qu.id);
        return { id: qu.id, items, tint: qu.color, header: header(qu.name, qu.color, items.length) };
      });

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 px-3 pb-2 text-xs md:px-4">
        <span className="text-slate-500">Colunas por:</span>
        {(['status', 'queue'] as Group[]).map((g) => (
          <button key={g} onClick={() => setGroup(g)} className={cx('rounded-full px-2.5 py-1 font-medium', group === g ? 'bg-slate-800 text-white dark:bg-slate-300 dark:text-slate-100' : 'text-slate-600 hover:bg-slate-200/60')}>
            {g === 'status' ? 'Situação' : 'Setor'}
          </button>
        ))}
        <span className="ml-auto hidden text-slate-400 sm:block">Arraste para aceitar, devolver, encerrar ou transferir</span>
      </div>
      <div className="min-h-0 flex-1">
        <KanbanDnd columns={columns} sortable={false} onMove={(id, to) => move(id, to)} renderItem={(t) => <TicketCard t={t} />} />
      </div>
    </div>
  );
}

function TicketCard({ t }: { t: Ticket }) {
  return (
    <a href={`/atendimentos?ticket=${t.id}`} draggable={false} className="block rounded-xl bg-surface p-3 shadow-sm transition hover:shadow-md">
      <div className="flex items-center gap-2">
        <Avatar name={t.contact.name} url={t.contact.avatarUrl} size={32} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1">
            <span className="truncate text-sm font-medium text-slate-800">{t.contact.name}</span>
            {t.unreadCount > 0 && <span className="rounded-full bg-emerald-600 px-1.5 text-[10px] font-semibold text-white">{t.unreadCount}</span>}
          </div>
          <div className="truncate text-xs text-slate-500">{t.lastMessage || '—'}</div>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
        {t.queue && <span className="rounded px-1.5 py-0.5 text-white" style={{ background: t.queue.color }}>{t.queue.name}</span>}
        {t.user && <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-slate-600"><UserRound size={11} /> {t.user.name.split(' ')[0]}</span>}
        <span className="ml-auto inline-flex items-center gap-1 text-slate-400" title={timeLabel(t.lastMessageAt)}><Clock size={11} /> {since(t.lastMessageAt)}</span>
      </div>
    </a>
  );
}
