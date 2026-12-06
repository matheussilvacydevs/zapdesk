'use client';
import { Plus, SquareKanban } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, getSocket } from '@/lib/client';
import { CardModal } from './card-modal';
import { brl, type BoardSummary, type UserLite } from './types';

type ContactCard = { id: string; title: string; value: number; board: { id: string; name: string }; column: { id: string; name: string; color: string }; assignee: { name: string } | null };

/** Seção "Kanban" no painel do contato: onde ele está nos funis + atalho para adicionar. */
export function ContactCards({ contact }: { contact: { id: string; name: string; number: string; avatarUrl: string | null } }) {
  const [cards, setCards] = useState<ContactCard[]>([]);
  const [boards, setBoards] = useState<BoardSummary[] | null>(null);
  const [users, setUsers] = useState<UserLite[]>([]);
  const [open, setOpen] = useState(false);

  const load = useCallback(() => api<ContactCard[]>(`/api/contacts/${contact.id}/cards`).then(setCards).catch(() => {}), [contact.id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const s = getSocket();
    const fn = (e: { contactIds?: string[] }) => e.contactIds?.includes(contact.id) && load();
    s.on('board:update', fn);
    return () => { s.off('board:update', fn); };
  }, [contact.id, load]);

  async function start() {
    const [b, u] = await Promise.all([api<BoardSummary[]>('/api/boards'), users.length ? Promise.resolve(users) : api<UserLite[]>('/api/users').catch(() => [])]);
    setBoards(b);
    setUsers(u);
    setOpen(true);
  }

  return (
    <div className="border-t pt-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700"><SquareKanban size={15} /> Kanban</span>
        <button onClick={start} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50"><Plus size={13} /> Adicionar</button>
      </div>
      {cards.length ? (
        <div className="space-y-1.5">
          {cards.map((c) => (
            <a key={c.id} href={`/kanban?quadro=${c.board.id}&card=${c.id}`} className="block rounded-lg border p-2 text-xs hover:border-emerald-300">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: c.column.color }} />
                <span className="truncate font-medium text-slate-700">{c.column.name}</span>
                <span className="ml-auto shrink-0 text-slate-400">{c.board.name}</span>
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-slate-500">
                <span className="truncate">{c.title}</span>
                {c.value > 0 && <span className="ml-auto shrink-0 font-semibold text-emerald-700">{brl(c.value)}</span>}
              </div>
            </a>
          ))}
        </div>
      ) : (
        <p className="text-xs text-slate-400">Este contato não está em nenhum quadro.</p>
      )}

      {open && boards && boards.length > 0 && (
        <CardModal open={open} onClose={() => setOpen(false)} boards={boards} users={users} presetContact={contact} onSaved={load} />
      )}
    </div>
  );
}
