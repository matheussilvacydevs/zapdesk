'use client';
import { Download, MessagesSquare, Plus, Search, Settings2, SquareKanban } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, getSocket } from '@/lib/client';
import { isManagerRole, useMe } from '@/components/session';
import { Button, ErrorText, Field, Input, Modal, cx } from '@/components/ui';
import { FunnelBoard } from '@/components/kanban/funnel-board';
import { TicketBoard } from '@/components/kanban/ticket-board';
import { ColumnsModal } from '@/components/kanban/columns-modal';
import { brlShort, type Board, type BoardSummary, type UserLite } from '@/components/kanban/types';

const TEMPLATES = [
  { name: 'Comercial', columns: ['Novo lead', 'Viabilidade', 'Proposta enviada', 'Instalação agendada', 'Cliente ativo'] },
  { name: 'Suporte técnico', columns: ['Chamado aberto', 'Em análise', 'Técnico agendado', 'Resolvido'] },
  { name: 'Cobrança', columns: ['Em atraso', 'Contato feito', 'Promessa de pagamento', 'Pago'] },
  { name: 'Em branco', columns: ['A fazer', 'Em andamento', 'Concluído'] },
];
const COLORS = ['#64748b', '#0ea5e9', '#f59e0b', '#8b5cf6', '#16a34a'];

export default function KanbanPage() {
  const me = useMe();
  const manager = isManagerRole(me.role);
  const [mode, setMode] = useState<'funnel' | 'tickets'>('funnel');
  const [boards, setBoards] = useState<BoardSummary[] | null>(null);
  const [boardId, setBoardId] = useState<string | null>(null);
  const [board, setBoard] = useState<Board | null>(null);
  const [users, setUsers] = useState<UserLite[]>([]);
  const [q, setQ] = useState('');
  const [mine, setMine] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [openCard, setOpenCard] = useState<string | null>(null);

  const loadBoards = useCallback(async (select?: string) => {
    const list = await api<BoardSummary[]>('/api/boards');
    setBoards(list);
    setBoardId((cur) => (select && list.some((b) => b.id === select) ? select : cur && list.some((b) => b.id === cur) ? cur : list[0]?.id ?? null));
  }, []);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get('modo') === 'atendimentos') setMode('tickets');
    setOpenCard(p.get('card'));
    loadBoards(p.get('quadro') ?? undefined);
    api<UserLite[]>('/api/users').then(setUsers).catch(() => {});
  }, [loadBoards]);

  // quadro criado/renomeado/excluído por outra pessoa
  useEffect(() => {
    const s = getSocket();
    const fn = () => { loadBoards(); };
    s.on('board:update', fn);
    return () => { s.off('board:update', fn); };
  }, [loadBoards]);

  const onBoard = useCallback((b: Board | null) => {
    setBoard(b);
    if (b) setBoards((list) => list?.map((x) => (x.id === b.id ? { ...x, name: b.name, columns: b.columns } : x)) ?? list);
  }, []);
  const total = board?.cards.reduce((n, c) => n + c.value, 0) ?? 0;

  return (
    <div className="flex h-full flex-col bg-slate-100">
      <div className="space-y-3 px-3 pb-3 pt-4 md:px-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-bold text-slate-900">Kanban</h1>
          <div className="inline-flex gap-1 rounded-lg bg-slate-200/60 p-1">
            {([['funnel', 'Funis', SquareKanban], ['tickets', 'Atendimentos', MessagesSquare]] as const).map(([k, label, Icon]) => (
              <button key={k} onClick={() => setMode(k)} className={cx('inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium', mode === k ? 'bg-surface text-emerald-700 shadow' : 'text-slate-600')}>
                <Icon size={15} /> {label}
              </button>
            ))}
          </div>
          <div className="ml-auto flex w-full items-center gap-2 sm:w-auto">
            <label className="flex flex-1 items-center gap-2 rounded-lg border border-slate-300 bg-surface px-2.5 sm:w-56 sm:flex-none">
              <Search size={15} className="text-slate-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar…" className="min-w-0 flex-1 bg-transparent py-1.5 text-sm outline-none" />
            </label>
            <button onClick={() => setMine(!mine)} className={cx('whitespace-nowrap rounded-lg border px-3 py-1.5 text-sm font-medium', mine ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-slate-300 bg-surface text-slate-600')}>
              Só meus
            </button>
          </div>
        </div>

        {mode === 'funnel' && boards && (
          <div className="flex items-center gap-2">
            <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto scroll-thin">
              {boards.map((b) => (
                <button key={b.id} onClick={() => setBoardId(b.id)} className={cx('shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition', b.id === boardId ? 'bg-emerald-600 text-white shadow' : 'text-slate-600 hover:bg-slate-200/70')}>
                  {b.name}
                </button>
              ))}
              {manager && <button onClick={() => setNewOpen(true)} className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm text-slate-500 hover:bg-slate-200/70"><Plus size={15} /> Novo quadro</button>}
            </div>
            {board && (
              <div className="flex shrink-0 items-center gap-2">
                <span className="hidden text-sm text-slate-500 sm:block">{board.cards.length} cards{total > 0 && <> · <b className="text-slate-700">{brlShort(total)}</b></>}</span>
                <a href={`/api/boards/${board.id}/export`} title="Baixar planilha (Excel/CSV)" className="rounded-lg border border-slate-300 bg-surface p-1.5 text-slate-600 hover:bg-slate-50"><Download size={15} /></a>
                {manager && <Button size="sm" variant="secondary" onClick={() => setEditOpen(true)} title="Editar quadro e etapas"><Settings2 size={15} /> <span className="hidden sm:inline">Etapas</span></Button>}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1">
        {mode === 'tickets' ? (
          <TicketBoard q={q} mine={mine} />
        ) : boardId ? (
          <FunnelBoard boardId={boardId} users={users} filter={{ q, mine, meId: me.id }} onBoard={onBoard} openCardId={openCard} />
        ) : boards && (
          <div className="flex h-full items-center justify-center text-sm text-slate-400">Nenhum quadro. {manager ? 'Crie o primeiro em “Novo quadro”.' : 'Peça a um supervisor para criar.'}</div>
        )}
      </div>

      {board && <ColumnsModal open={editOpen} onClose={() => setEditOpen(false)} board={board} onSaved={() => loadBoards()} onDeleted={() => { setBoardId(null); loadBoards(); }} />}
      <NewBoardModal open={newOpen} onClose={() => setNewOpen(false)} onCreated={(id) => loadBoards(id)} />
    </div>
  );
}

function NewBoardModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const [tpl, setTpl] = useState(0);
  const [name, setName] = useState(TEMPLATES[0].name);
  const [error, setError] = useState<string | null>(null);
  async function create() {
    setError(null);
    try {
      const b = await api<{ id: string }>('/api/boards', { body: { name: name.trim(), columns: TEMPLATES[tpl].columns.map((c, i, a) => ({ name: c, color: i === a.length - 1 ? '#16a34a' : COLORS[i % COLORS.length] })) } });
      onCreated(b.id);
      onClose();
    } catch (e) { setError((e as Error).message); }
  }
  return (
    <Modal open={open} onClose={onClose} title="Novo quadro">
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          {TEMPLATES.map((t, i) => (
            <button key={t.name} onClick={() => { setTpl(i); setName(i === TEMPLATES.length - 1 ? '' : t.name); }} className={cx('rounded-lg border p-2.5 text-left', tpl === i ? 'border-emerald-500 ring-2 ring-emerald-500/20' : 'hover:border-slate-400')}>
              <div className="text-sm font-semibold">{t.name}</div>
              <div className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">{t.columns.join(' → ')}</div>
            </button>
          ))}
        </div>
        <Field label="Nome do quadro"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Instalações" /></Field>
        <p className="text-xs text-slate-500">Depois você pode renomear, reordenar e criar etapas em “Etapas”.</p>
        <ErrorText error={error} />
        <Button className="w-full" onClick={create} disabled={!name.trim()}>Criar quadro</Button>
      </div>
    </Modal>
  );
}
