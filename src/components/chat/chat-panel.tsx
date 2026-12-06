'use client';
import { ArrowLeftRight, Bot, Check, CheckCheck, Clock, FileText, Info, Lock, Paperclip, RotateCcw, Send, Undo2, X, XCircle } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { formatPhone } from '@/lib/utils';
import { cx } from '../ui';
import { isManagerRole, type Me } from '../session';
import { Avatar } from './ticket-list';
import type { Message, Ticket } from './types';

export type QuickReply = { id: string; shortcut: string; message: string };

function Ack({ ack }: { ack: number }) {
  if (ack === 0) return <XCircle size={13} className="text-red-500" />;
  if (ack <= 1) return <Clock size={12} className="text-slate-400" />;
  if (ack === 2) return <Check size={14} className="text-slate-400" />;
  return <CheckCheck size={14} className={ack >= 4 ? 'text-sky-500' : 'text-slate-400'} />;
}

function Media({ m }: { m: Message }) {
  if (!m.mediaPath) return null;
  const src = `/api/media/${m.mediaPath}`;
  if (m.type === 'image' || m.type === 'sticker') return <a href={src} target="_blank"><img src={src} alt="" className={cx('mb-1 rounded-lg', m.type === 'sticker' ? 'w-32' : 'max-h-72 max-w-full')} /></a>;
  if (m.type === 'video') return <video src={src} controls className="mb-1 max-h-72 rounded-lg" />;
  if (m.type === 'audio') return <audio src={src} controls className="mb-1 w-64" />;
  return (
    <a href={src} target="_blank" className="mb-1 flex items-center gap-2 rounded-lg bg-black/5 p-2 text-sm hover:bg-black/10">
      <FileText size={28} className="text-red-500" />
      <span className="truncate">{m.fileName || 'Documento'}</span>
    </a>
  );
}

function formatBody(text: string) {
  // *negrito* e _itálico_ do WhatsApp + links
  const parts = text.split(/(\*[^*\n]+\*|_[^_\n]+_|https?:\/\/\S+)/g);
  return parts.map((p, i) => {
    if (/^\*[^*]+\*$/.test(p)) return <strong key={i}>{p.slice(1, -1)}</strong>;
    if (/^_[^_]+_$/.test(p)) return <em key={i}>{p.slice(1, -1)}</em>;
    if (/^https?:\/\//.test(p)) return <a key={i} href={p} target="_blank" className="text-sky-600 underline break-all">{p}</a>;
    return p;
  });
}

type Props = {
  me: Me;
  ticket: Ticket;
  messages: Message[];
  quickReplies: QuickReply[];
  onSend: (body: string, opts: { internal?: boolean; file?: File }) => Promise<void>;
  onAction: (action: 'accept' | 'close' | 'reopen' | 'return') => void;
  onTransfer: () => void;
  onToggleInfo: () => void;
  onLoadMore: () => void;
  hasMore: boolean;
};

export function ChatPanel({ me, ticket, messages, quickReplies, onSend, onAction, onTransfer, onToggleInfo, onLoadMore, hasMore }: Props) {
  const [text, setText] = useState('');
  const [internal, setInternal] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [qrIndex, setQrIndex] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const stickToBottom = useRef(true);

  const mine = ticket.userId === me.id;
  const canWrite = ticket.status !== 'CLOSED' && (mine || !ticket.userId || isManagerRole(me.role));

  useEffect(() => { setText(''); setFile(null); setInternal(false); stickToBottom.current = true; }, [ticket.id]);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const qrMatches = useMemo(() => {
    if (!text.startsWith('/')) return [];
    const q = text.slice(1).toLowerCase();
    return quickReplies.filter((r) => r.shortcut.toLowerCase().includes(q) || r.message.toLowerCase().includes(q)).slice(0, 8);
  }, [text, quickReplies]);

  function applyQuick(r: QuickReply) {
    setText(r.message.replace(/\{\{\s*atendente\s*\}\}/g, me.name).replace(/\{\{\s*nome\s*\}\}/g, ticket.contact.name.split(' ')[0]).replace(/\{\{\s*protocolo\s*\}\}/g, ticket.protocol));
    inputRef.current?.focus();
  }

  async function send() {
    if (sending || (!text.trim() && !file)) return;
    setSending(true);
    try {
      await onSend(text, { internal, file: file ?? undefined });
      setText('');
      setFile(null);
      stickToBottom.current = true;
    } finally {
      setSending(false);
    }
  }

  function onKey(e: React.KeyboardEvent) {
    if (qrMatches.length) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setQrIndex((i) => (i + 1) % qrMatches.length); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setQrIndex((i) => (i - 1 + qrMatches.length) % qrMatches.length); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); applyQuick(qrMatches[qrIndex] ?? qrMatches[0]); return; }
    }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  }

  let lastDay = '';
  let lastProtocol = '';

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      {/* Cabeçalho */}
      <div className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-2.5">
        <Avatar name={ticket.contact.name} url={ticket.contact.avatarUrl} size={38} />
        <button onClick={onToggleInfo} className="min-w-0 flex-1 text-left">
          <div className="truncate font-semibold">{ticket.contact.name}</div>
          <div className="truncate text-xs text-slate-500">
            {formatPhone(ticket.contact.number)} · Protocolo {ticket.protocol}
            {ticket.queue && <> · {ticket.queue.name}</>}
            {ticket.user && <> · {ticket.user.name}</>}
          </div>
        </button>
        <div className="flex items-center gap-1.5">
          {(ticket.status === 'PENDING' || ticket.status === 'BOT') && (
            <button onClick={() => onAction('accept')} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700">Aceitar</button>
          )}
          {ticket.status !== 'CLOSED' && (
            <>
              <IconBtn title="Transferir" onClick={onTransfer}><ArrowLeftRight size={17} /></IconBtn>
              {ticket.status === 'OPEN' && <IconBtn title="Devolver para a fila" onClick={() => onAction('return')}><Undo2 size={17} /></IconBtn>}
              <button onClick={() => onAction('close')} className="rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50">Encerrar</button>
            </>
          )}
          {ticket.status === 'CLOSED' && (
            <button onClick={() => onAction('reopen')} className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-sm hover:bg-slate-50"><RotateCcw size={15} /> Reabrir</button>
          )}
          <IconBtn title="Dados do contato" onClick={onToggleInfo}><Info size={17} /></IconBtn>
        </div>
      </div>

      {/* Mensagens */}
      <div
        ref={scrollRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="chat-bg flex-1 space-y-1 overflow-y-auto px-[6%] py-4 scroll-thin"
      >
        {hasMore && (
          <div className="text-center">
            <button onClick={() => { stickToBottom.current = false; onLoadMore(); }} className="rounded-full bg-white px-3 py-1 text-xs text-slate-600 shadow hover:bg-slate-50">Carregar mensagens anteriores</button>
          </div>
        )}
        {messages.map((m) => {
          const day = new Date(m.createdAt).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });
          const showDay = day !== lastDay;
          lastDay = day;
          const protocol = m.ticket?.protocol;
          const showProto = !!protocol && protocol !== lastProtocol;
          if (protocol) lastProtocol = protocol;
          return (
            <div key={m.id}>
              {showDay && <div className="my-3 text-center"><span className="rounded-lg bg-white/90 px-3 py-1 text-[11px] uppercase text-slate-500 shadow-sm">{day}</span></div>}
              {showProto && <div className="my-2 text-center text-[11px] text-slate-500">— Atendimento {protocol} —</div>}
              {m.internal ? (
                <div className="my-2 flex justify-center">
                  <div className="max-w-[80%] rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-800">
                    <Lock size={11} className="mr-1 inline" />
                    {m.user && <strong>{m.user.name}: </strong>}{m.body}
                    <span className="ml-2 text-[10px] text-amber-600">{new Date(m.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                </div>
              ) : (
                <div className={cx('flex', m.fromMe ? 'justify-end' : 'justify-start')}>
                  <div className={cx('max-w-[70%] rounded-lg px-2.5 py-1.5 text-sm shadow-sm', m.fromMe ? (m.fromBot ? 'bg-violet-100' : 'bg-[#d9fdd3]') : 'bg-white')}>
                    {m.fromBot && <div className="mb-0.5 flex items-center gap-1 text-[11px] font-semibold text-violet-700"><Bot size={11} /> Chatbot</div>}
                    <Media m={m} />
                    {m.body && <div className="whitespace-pre-wrap break-words">{formatBody(m.body)}</div>}
                    <div className="mt-0.5 flex items-center justify-end gap-1 text-[10px] text-slate-500">
                      {new Date(m.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                      {m.fromMe && <Ack ack={m.ack} />}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Compositor */}
      {ticket.status === 'BOT' && (
        <div className="border-t bg-violet-50 px-4 py-2 text-xs text-violet-700">Este contato está no chatbot. Aceite o atendimento para assumir a conversa.</div>
      )}
      {canWrite ? (
        <div className={cx('relative border-t p-3', internal ? 'bg-amber-50' : 'bg-white')}>
          {qrMatches.length > 0 && (
            <div className="absolute bottom-full left-3 right-3 mb-1 overflow-hidden rounded-lg border bg-white shadow-lg">
              {qrMatches.map((r, i) => (
                <button key={r.id} onMouseDown={(e) => { e.preventDefault(); applyQuick(r); }} className={cx('block w-full px-3 py-2 text-left text-sm', i === qrIndex ? 'bg-emerald-50' : 'hover:bg-slate-50')}>
                  <span className="font-mono text-emerald-700">/{r.shortcut}</span>
                  <span className="ml-2 text-slate-500">{r.message.slice(0, 90)}</span>
                </button>
              ))}
            </div>
          )}
          {file && (
            <div className="mb-2 flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-1.5 text-sm">
              <Paperclip size={14} /> <span className="flex-1 truncate">{file.name}</span>
              <button onClick={() => setFile(null)}><X size={14} /></button>
            </div>
          )}
          <div className="flex items-end gap-2">
            <button onClick={() => fileRef.current?.click()} disabled={internal} title="Anexar arquivo" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-30"><Paperclip size={20} /></button>
            <input ref={fileRef} type="file" hidden onChange={(e) => { setFile(e.target.files?.[0] ?? null); e.target.value = ''; }} />
            <textarea
              ref={inputRef}
              value={text}
              onChange={(e) => { setText(e.target.value); setQrIndex(0); }}
              onKeyDown={onKey}
              rows={Math.min(6, Math.max(1, text.split('\n').length))}
              placeholder={internal ? 'Nota interna (o cliente não vê)…' : 'Digite uma mensagem ou / para respostas rápidas'}
              className="max-h-40 flex-1 resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-400"
            />
            <button
              onClick={() => { setInternal(!internal); setFile(null); }}
              title="Nota interna"
              className={cx('rounded-lg p-2', internal ? 'bg-amber-200 text-amber-800' : 'text-slate-500 hover:bg-slate-100')}
            >
              <Lock size={18} />
            </button>
            <button onClick={send} disabled={sending || (!text.trim() && !file)} className="rounded-lg bg-emerald-600 p-2 text-white hover:bg-emerald-700 disabled:opacity-40"><Send size={20} /></button>
          </div>
        </div>
      ) : (
        ticket.status !== 'CLOSED' && ticket.status !== 'BOT' && <div className="border-t bg-slate-50 p-3 text-center text-xs text-slate-500">Em atendimento com {ticket.user?.name}.</div>
      )}
    </div>
  );
}

function IconBtn({ children, title, onClick }: { children: React.ReactNode; title: string; onClick: () => void }) {
  return <button title={title} onClick={onClick} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100">{children}</button>;
}
