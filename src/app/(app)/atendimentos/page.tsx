'use client';
import { MessagesSquare } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, beep, getSocket } from '@/lib/client';
import { onlyDigits } from '@/lib/utils';
import { isManagerRole, useMe } from '@/components/session';
import { Button, ErrorText, Field, Input, Modal, Select } from '@/components/ui';
import { ChatPanel, type QuickReply } from '@/components/chat/chat-panel';
import { ContactPanel } from '@/components/chat/contact-panel';
import { TicketList, type Tab } from '@/components/chat/ticket-list';
import type { Message, Queue, Tag, Ticket, User } from '@/components/chat/types';

export default function AtendimentosPage() {
  const me = useMe();
  const manager = isManagerRole(me.role);
  const [active, setActive] = useState<Record<string, Ticket>>({});
  const [closed, setClosed] = useState<Ticket[]>([]);
  const [tab, setTab] = useState<Tab>('open');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Ticket | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [quickReplies, setQuickReplies] = useState<QuickReply[]>([]);
  const [queues, setQueues] = useState<Queue[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [newOpen, setNewOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(false);
  const selectedRef = useRef<Ticket | null>(null);
  selectedRef.current = selected;

  // Quem pode ver o ticket nesta sessão (espelha a regra do backend)
  const visible = useCallback(
    (t: Ticket) => manager || t.userId === me.id || (t.status === 'PENDING' && (!t.queueId || me.queueIds.includes(t.queueId))),
    [manager, me],
  );

  useEffect(() => {
    api<Ticket[]>('/api/tickets?tab=active').then((list) => setActive(Object.fromEntries(list.map((t) => [t.id, t]))));
    api<QuickReply[]>('/api/quick-replies').then(setQuickReplies);
    api<Queue[]>('/api/queues').then(setQueues);
    api<User[]>('/api/users').then(setUsers).catch(() => {});
    api<Tag[]>('/api/tags').then(setTags);
    api<{ config: { enabled: boolean; assistEnabled: boolean } | null }>('/api/ai').then((r) => setAiEnabled(!!r.config?.enabled && r.config.assistEnabled !== false)).catch(() => {});
  }, []);

  // abrir um atendimento direto pelo link (?ticket=), vindo do Kanban
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('ticket');
    if (!id) return;
    window.history.replaceState(null, '', '/atendimentos');
    api<Ticket>(`/api/tickets/${id}`).then((t) => {
      setTab(t.status === 'CLOSED' ? 'closed' : t.status === 'PENDING' ? 'pending' : t.status === 'BOT' ? 'bot' : t.userId === me.id ? 'open' : 'all');
      select(t);
    }).catch((e) => alert((e as Error).message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (tab === 'closed') api<Ticket[]>(`/api/tickets?tab=closed&search=${encodeURIComponent(search)}`).then(setClosed);
  }, [tab, search]);

  // Tempo real
  useEffect(() => {
    const socket = getSocket();
    const onTicket = (t: Ticket) => {
      setActive((prev) => {
        const next = { ...prev };
        if (t.status === 'CLOSED' || !visible(t)) delete next[t.id];
        else next[t.id] = t;
        return next;
      });
      if (t.status === 'CLOSED') setClosed((prev) => [t, ...prev.filter((x) => x.id !== t.id)]);
      if (selectedRef.current?.id === t.id) setSelected(t);
    };
    const onMessage = (m: Message) => {
      const sel = selectedRef.current;
      if (sel && m.contactId === sel.contactId) {
        setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
        if (!m.fromMe && document.hasFocus()) api(`/api/tickets/${sel.id}/read`, { method: 'POST' }).catch(() => {});
      }
      if (!m.fromMe && (!sel || m.contactId !== sel.contactId || !document.hasFocus())) beep();
    };
    const onAck = (a: { id: string; ack: number }) => setMessages((prev) => prev.map((m) => (m.id === a.id ? { ...m, ack: a.ack } : m)));
    const onContact = (c: Ticket['contact']) => {
      setActive((prev) => Object.fromEntries(Object.entries(prev).map(([k, t]) => [k, t.contactId === c.id ? { ...t, contact: c } : t])));
      if (selectedRef.current?.contactId === c.id) setSelected((s) => (s ? { ...s, contact: c } : s));
    };
    socket.on('ticket:update', onTicket);
    socket.on('message:new', onMessage);
    socket.on('message:ack', onAck);
    socket.on('contact:update', onContact);
    return () => {
      socket.off('ticket:update', onTicket);
      socket.off('message:new', onMessage);
      socket.off('message:ack', onAck);
      socket.off('contact:update', onContact);
    };
  }, [visible]);

  const all = useMemo(() => Object.values(active).sort((a, b) => +new Date(b.lastMessageAt) - +new Date(a.lastMessageAt)), [active]);
  const byTab = useMemo(
    () => ({
      open: all.filter((t) => t.status === 'OPEN' && t.userId === me.id),
      pending: all.filter((t) => t.status === 'PENDING'),
      bot: all.filter((t) => t.status === 'BOT'),
      all: all.filter((t) => t.status === 'OPEN'),
      closed,
    }),
    [all, closed, me.id],
  );

  const list = useMemo(() => {
    const items = byTab[tab];
    const q = search.trim().toLowerCase();
    if (!q || tab === 'closed') return items;
    const d = onlyDigits(q);
    return items.filter((t) => t.contact.name.toLowerCase().includes(q) || t.protocol.includes(q) || (d && (t.contact.number.includes(d) || t.contact.document?.includes(d))));
  }, [byTab, tab, search]);

  const tabs = [
    { key: 'open' as Tab, label: 'Meus', count: byTab.open.reduce((n, t) => n + (t.unreadCount ? 1 : 0), 0) },
    { key: 'pending' as Tab, label: 'Aguardando', count: byTab.pending.length },
    ...(manager ? [{ key: 'bot' as Tab, label: 'No bot', count: 0 }, { key: 'all' as Tab, label: 'Todos' }] : []),
    { key: 'closed' as Tab, label: 'Encerrados' },
  ];

  useEffect(() => {
    document.title = byTab.pending.length ? `(${byTab.pending.length}) ZapDesk` : 'ZapDesk';
  }, [byTab.pending.length]);

  async function select(t: Ticket) {
    setSelected(t);
    setMessages([]);
    const msgs = await api<Message[]>(`/api/tickets/${t.id}/messages`);
    setMessages(msgs);
    setHasMore(msgs.length >= 60);
    if (t.unreadCount) api(`/api/tickets/${t.id}/read`, { method: 'POST' }).catch(() => {});
  }

  async function loadMore() {
    if (!selected || !messages.length) return;
    const older = await api<Message[]>(`/api/tickets/${selected.id}/messages?before=${encodeURIComponent(messages[0].createdAt)}`);
    setMessages((prev) => [...older, ...prev]);
    setHasMore(older.length >= 60);
  }

  async function send(body: string, opts: { internal?: boolean; file?: File; as?: string; stickerId?: string }) {
    if (!selected) return;
    try {
      let msg: Message;
      if (opts.file) {
        const fd = new FormData();
        fd.set('file', opts.file);
        fd.set('body', body);
        fd.set('as', opts.as ?? 'auto');
        msg = await api(`/api/tickets/${selected.id}/messages`, { form: fd });
      } else {
        msg = await api(`/api/tickets/${selected.id}/messages`, { body: { body, internal: opts.internal, stickerId: opts.stickerId } });
      }
      setMessages((prev) => (prev.some((x) => x.id === msg.id) ? prev : [...prev, msg]));
    } catch (e) {
      alert((e as Error).message);
      throw e;
    }
  }

  async function action(a: 'accept' | 'close' | 'reopen' | 'return') {
    if (!selected) return;
    if (a === 'close' && !confirm('Encerrar este atendimento?')) return;
    try {
      const t = await api<Ticket>(`/api/tickets/${selected.id}`, { method: 'PATCH', body: { action: a } });
      setSelected(t);
      if (a === 'accept' || a === 'reopen') setTab('open');
      if (a === 'close' || a === 'return') setSelected(null);
    } catch (e) {
      alert((e as Error).message);
    }
  }

  return (
    <div className="flex h-full">
      <TicketList className={selected ? 'hidden md:flex' : 'flex'} tab={tab} setTab={setTab} tabs={tabs} tickets={list} selectedId={selected?.id ?? null} onSelect={select} search={search} setSearch={setSearch} onNew={() => setNewOpen(true)} />
      {selected ? (
        <>
          <ChatPanel
            me={me}
            ticket={selected}
            messages={messages}
            quickReplies={quickReplies}
            onSend={send}
            onAction={action}
            onTransfer={() => setTransferOpen(true)}
            onToggleInfo={() => setShowInfo((v) => !v)}
            onLoadMore={loadMore}
            hasMore={hasMore}
            onBack={() => { setSelected(null); setShowInfo(false); }}
            aiEnabled={aiEnabled}
          />
          {showInfo && <ContactPanel ticket={selected} tags={tags} onClose={() => setShowInfo(false)} />}
        </>
      ) : (
        <div className="hidden flex-1 flex-col items-center justify-center gap-3 bg-slate-50 text-slate-400 md:flex">
          <MessagesSquare size={56} strokeWidth={1.2} />
          <p>Selecione um atendimento para começar</p>
        </div>
      )}
      <NewTicketModal open={newOpen} onClose={() => setNewOpen(false)} onCreated={(t) => { setNewOpen(false); setTab('open'); select(t); }} />
      {selected && (
        <TransferModal open={transferOpen} onClose={() => setTransferOpen(false)} ticket={selected} queues={queues} users={users} onDone={() => { setTransferOpen(false); setSelected(null); }} />
      )}
    </div>
  );
}

function NewTicketModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (t: Ticket) => void }) {
  const [number, setNumber] = useState('55');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      onCreated(await api<Ticket>('/api/tickets', { body: { number, name } }));
      setNumber('55');
      setName('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }
  return (
    <Modal open={open} onClose={onClose} title="Novo atendimento">
      <form onSubmit={submit} className="space-y-3">
        <Field label="WhatsApp (com DDI e DDD)" hint="Ex.: 5511999998888"><Input value={number} onChange={(e) => setNumber(e.target.value)} required /></Field>
        <Field label="Nome (opcional)"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <ErrorText error={error} />
        <Button className="w-full" disabled={loading}>{loading ? 'Verificando...' : 'Iniciar conversa'}</Button>
      </form>
    </Modal>
  );
}

function TransferModal({ open, onClose, ticket, queues, users, onDone }: { open: boolean; onClose: () => void; ticket: Ticket; queues: Queue[]; users: User[]; onDone: () => void }) {
  const [queueId, setQueueId] = useState(ticket.queueId ?? '');
  const [userId, setUserId] = useState('');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { setQueueId(ticket.queueId ?? ''); setUserId(''); setError(null); }, [ticket.id, open, ticket.queueId]);
  const eligible = users.filter((u) => u.active && (!queueId || u.queues.some((q) => q.queueId === queueId)));
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api(`/api/tickets/${ticket.id}`, { method: 'PATCH', body: { action: 'transfer', queueId: queueId || null, userId: userId || null } });
      onDone();
    } catch (err) {
      setError((err as Error).message);
    }
  }
  return (
    <Modal open={open} onClose={onClose} title="Transferir atendimento">
      <form onSubmit={submit} className="space-y-3">
        <Field label="Setor">
          <Select value={queueId} onChange={(e) => { setQueueId(e.target.value); setUserId(''); }}>
            <option value="">— Sem setor —</option>
            {queues.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}
          </Select>
        </Field>
        <Field label="Atendente" hint="Deixe em branco para enviar à fila do setor">
          <Select value={userId} onChange={(e) => setUserId(e.target.value)}>
            <option value="">— Fila (qualquer atendente) —</option>
            {eligible.map((u) => <option key={u.id} value={u.id}>{u.name}{u.online ? ' 🟢' : ''}</option>)}
          </Select>
        </Field>
        <ErrorText error={error} />
        <Button className="w-full">Transferir</Button>
      </form>
    </Modal>
  );
}
