'use client';
import { AlignLeft, CalendarDays, MessageCircle, Plus } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, getSocket, initials } from '@/lib/client';
import { cx } from '../ui';
import { KanbanDnd, type DndColumn } from './dnd';
import { CardModal } from './card-modal';
import { openChat } from './open-chat';
import { brl, brlShort, type Board, type KCard, type UserLite } from './types';

const DAY = 864e5;
function due(d: string | null) {
  if (!d) return null;
  const date = new Date(d);
  const days = Math.floor((new Date(date.toDateString()).getTime() - new Date(new Date().toDateString()).getTime()) / DAY);
  return { label: days === 0 ? 'Hoje' : days === 1 ? 'Amanhã' : date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }), late: days < 0, soon: days >= 0 && days <= 1 };
}

export function FunnelBoard({ boardId, users, filter, onBoard, openCardId }: {
  boardId: string; users: UserLite[]; filter: { q: string; mine: boolean; meId: string }; onBoard: (b: Board | null) => void; openCardId?: string | null;
}) {
  const [board, setBoard] = useState<Board | null>(null);
  const [modal, setModal] = useState<{ card?: KCard | null; columnId?: string } | null>(null);

  const load = useCallback(() => api<Board>(`/api/boards/${boardId}`).then((b) => { setBoard(b); onBoard(b); }).catch(() => { setBoard(null); onBoard(null); }), [boardId, onBoard]);
  useEffect(() => { setBoard(null); load(); }, [load]);
  useEffect(() => {
    const s = getSocket();
    const fn = (e: { boardId: string }) => e.boardId === boardId && load();
    s.on('board:update', fn);
    return () => { s.off('board:update', fn); };
  }, [boardId, load]);
  // abrir um card direto pelo link (?card=)
  useEffect(() => {
    if (openCardId && board) {
      const c = board.cards.find((k) => k.id === openCardId);
      if (c) setModal({ card: c });
    }
  }, [openCardId, board]);

  const visible = useMemo(() => {
    if (!board) return [];
    const q = filter.q.trim().toLowerCase();
    return board.cards.filter((c) =>
      (!filter.mine || c.assigneeId === filter.meId) &&
      (!q || c.title.toLowerCase().includes(q) || c.contact?.name.toLowerCase().includes(q) || c.contact?.number.includes(q.replace(/\D/g, '') || '§')));
  }, [board, filter]);

  if (!board) return <div className="flex flex-1 items-center justify-center text-sm text-slate-400">Carregando…</div>;

  function move(id: string, columnId: string, beforeId: string | null) {
    if (!board) return;
    // atualização otimista: reposiciona localmente e confirma no servidor
    const card = board.cards.find((c) => c.id === id)!;
    const rest = board.cards.filter((c) => c.id !== id);
    const moved = { ...card, columnId };
    const idx = beforeId ? rest.findIndex((c) => c.id === beforeId) : -1;
    if (idx >= 0) rest.splice(idx, 0, moved);
    else {
      const lastIdx = rest.map((c) => c.columnId).lastIndexOf(columnId);
      rest.splice(lastIdx + 1, 0, moved);
    }
    setBoard({ ...board, cards: rest });
    api(`/api/cards/${id}`, { method: 'PATCH', body: { columnId, beforeId } }).catch((e) => { alert((e as Error).message); load(); });
  }

  const columns: DndColumn<KCard>[] = board.columns.map((col) => {
    const items = visible.filter((c) => c.columnId === col.id);
    const total = items.reduce((n, c) => n + c.value, 0);
    return {
      id: col.id,
      items,
      tint: col.color,
      header: (
        <header className="flex items-center gap-2 px-3 pb-2 pt-3">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: col.color }} />
          <span className="truncate text-sm font-semibold text-slate-800">{col.name}</span>
          <span className="rounded-full bg-slate-200 px-1.5 text-[11px] font-medium text-slate-600 dark:bg-slate-200">{items.length}</span>
          {total > 0 && <span className="ml-auto text-xs font-medium text-slate-500">{brlShort(total)}</span>}
        </header>
      ),
      footer: (
        <button onClick={() => setModal({ columnId: col.id })} className="mx-2 mb-2 flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-slate-500 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-200">
          <Plus size={15} /> Adicionar card
        </button>
      ),
    };
  });

  return (
    <>
      <KanbanDnd columns={columns} onMove={move} renderItem={(c) => <CardView card={c} onOpen={() => setModal({ card: c })} />} />
      <CardModal
        open={!!modal}
        onClose={() => setModal(null)}
        boardId={board.id}
        columns={board.columns}
        users={users}
        card={modal?.card}
        columnId={modal?.columnId}
        onSaved={load}
      />
    </>
  );
}

function CardView({ card: c, onOpen }: { card: KCard; onOpen: () => void }) {
  const d = due(c.dueDate);
  return (
    <div onClick={onOpen} className="group cursor-pointer rounded-xl border border-transparent bg-surface p-3 shadow-sm transition hover:border-emerald-300 hover:shadow-md">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="line-clamp-2 text-sm font-medium leading-snug text-slate-800">{c.title}</div>
          {c.contact && c.contact.name !== c.title && <div className="mt-0.5 truncate text-xs text-slate-500">{c.contact.name}</div>}
        </div>
        {c.contact && (
          <button
            onClick={(e) => { e.stopPropagation(); openChat(c.contact!); }}
            title="Abrir conversa no WhatsApp"
            className={cx('shrink-0 rounded-lg p-1.5 transition', c.contact.tickets.length ? 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100' : 'text-slate-400 hover:bg-slate-100 hover:text-emerald-600')}
          >
            <MessageCircle size={15} />
          </button>
        )}
      </div>
      {(c.value > 0 || d || c.notes || c.assignee) && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
          {c.value > 0 && <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-700">{brl(c.value)}</span>}
          {d && (
            <span className={cx('inline-flex items-center gap-1 rounded-md px-1.5 py-0.5', d.late ? 'bg-red-50 text-red-700' : d.soon ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-500')}>
              <CalendarDays size={11} /> {d.label}
            </span>
          )}
          {c.notes && <AlignLeft size={13} className="text-slate-400" />}
          {c.assignee && (
            <span title={c.assignee.name} className="ml-auto flex h-6 w-6 items-center justify-center rounded-full bg-slate-700 text-[10px] font-bold text-white dark:bg-slate-300 dark:text-slate-100">{initials(c.assignee.name)}</span>
          )}
        </div>
      )}
    </div>
  );
}

