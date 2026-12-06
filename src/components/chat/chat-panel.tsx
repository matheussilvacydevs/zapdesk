'use client';
import { ArrowLeft, ArrowLeftRight, Bot, Check, CheckCheck, Clock, FileText, Info, Lock, Mic, NotebookPen, Paperclip, RotateCcw, Send, Sparkles, Star, Undo2, Wand2, XCircle } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/lib/client';
import { formatPhone } from '@/lib/utils';
import { cx } from '../ui';
import { isManagerRole, type Me } from '../session';
import { AttachMenu, PendingTray, RecordingBar, StickerPicker, useVoiceRecorder, type Pending, type SendAs } from './composer-extras';
import { Avatar } from './ticket-list';
import type { Message, Ticket } from './types';

export type QuickReply = { id: string; shortcut: string; message: string };

function Ack({ ack }: { ack: number }) {
  if (ack === 0) return <XCircle size={13} className="text-red-500" />;
  if (ack <= 1) return <Clock size={12} className="text-slate-400" />;
  if (ack === 2) return <Check size={14} className="text-slate-400" />;
  return <CheckCheck size={14} className={ack >= 4 ? 'text-sky-500' : 'text-slate-400'} />;
}

function SaveSticker({ m }: { m: Message }) {
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle');
  async function save() {
    setState('saving');
    try { await api('/api/stickers', { body: { messageId: m.id } }); setState('saved'); }
    catch (e) { alert((e as Error).message); setState('idle'); }
  }
  return (
    <button onClick={save} disabled={state !== 'idle'} title={m.type === 'sticker' ? 'Salvar figurinha' : 'Salvar como figurinha'}
      className={cx('absolute right-1 top-1 rounded-full p-1 shadow transition', state === 'saved' ? 'bg-amber-400 text-white' : 'bg-black/50 text-white opacity-80 hover:opacity-100 md:opacity-0 md:group-hover:opacity-100')}>
      <Star size={13} fill={state === 'saved' ? 'currentColor' : 'none'} />
    </button>
  );
}

function Media({ m }: { m: Message }) {
  if (!m.mediaPath) return null;
  const src = `/api/media/${m.mediaPath}`;
  if (m.type === 'sticker') return <div className="group relative w-32"><img src={src} alt="figurinha" className="w-32" /><SaveSticker m={m} /></div>;
  if (m.type === 'image') return <div className="group relative mb-1"><a href={src} target="_blank"><img src={src} alt="" className="max-h-72 max-w-full rounded-lg" /></a><SaveSticker m={m} /></div>;
  if (m.type === 'video') return <video src={src} controls className="mb-1 max-h-72 max-w-full rounded-lg" />;
  if (m.type === 'audio') return <audio src={src} controls className="mb-1 w-56 max-w-full sm:w-64" />;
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
  onSend: (body: string, opts: { internal?: boolean; file?: File; as?: SendAs; stickerId?: string }) => Promise<void>;
  onAction: (action: 'accept' | 'close' | 'reopen' | 'return') => void;
  onTransfer: () => void;
  onToggleInfo: () => void;
  onLoadMore: () => void;
  hasMore: boolean;
  /** volta para a lista (celular) */
  onBack?: () => void;
  aiEnabled?: boolean;
};

export function ChatPanel({ me, ticket, messages, quickReplies, onSend, onAction, onTransfer, onToggleInfo, onLoadMore, hasMore, onBack, aiEnabled }: Props) {
  const [aiOpen, setAiOpen] = useState(false);
  const [aiBusy, setAiBusy] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [internal, setInternal] = useState(false);
  const [pending, setPending] = useState<Pending[]>([]);
  const [attachOpen, setAttachOpen] = useState(false);
  const [stickersOpen, setStickersOpen] = useState(false);
  const voice = useVoiceRecorder(async (f) => {
    setSending(true);
    try { await onSend('', { file: f, as: 'voice' }); stickToBottom.current = true; } catch { /* alerta já mostrado */ } finally { setSending(false); }
  });

  function addFiles(files: File[], as: SendAs) {
    setInternal(false);
    setPending((p) => [...p, ...files.map((file) => ({ file, as, preview: file.type.startsWith('image/') || file.type.startsWith('video/') ? URL.createObjectURL(file) : undefined }))]);
    inputRef.current?.focus();
  }
  function removePending(i: number) {
    setPending((p) => { if (p[i]?.preview) URL.revokeObjectURL(p[i].preview!); return p.filter((_, j) => j !== i); });
  }
  async function sendSticker(id: string) {
    setStickersOpen(false);
    try { await onSend('', { stickerId: id }); stickToBottom.current = true; } catch { /* alerta já mostrado */ }
  }
  const [sending, setSending] = useState(false);
  const [qrIndex, setQrIndex] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const stickToBottom = useRef(true);

  const mine = ticket.userId === me.id;
  const canWrite = ticket.status !== 'CLOSED' && (mine || !ticket.userId || isManagerRole(me.role));

  useEffect(() => { setText(''); setPending([]); setStickersOpen(false); setInternal(false); setSummary(null); setAiOpen(false); stickToBottom.current = true; }, [ticket.id]);

  async function runAi(action: 'suggest' | 'improve' | 'summarize') {
    setAiOpen(false);
    setAiBusy(action === 'suggest' ? 'Pensando numa resposta…' : action === 'improve' ? 'Melhorando o texto…' : 'Resumindo a conversa…');
    try {
      const r = await api<{ text: string }>(`/api/tickets/${ticket.id}/ai`, { body: { action, text } });
      if (action === 'summarize') setSummary(r.text);
      else { setText(r.text); setInternal(false); inputRef.current?.focus(); }
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setAiBusy(null);
    }
  }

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
    if (sending || (!text.trim() && !pending.length)) return;
    setSending(true);
    try {
      if (pending.length) {
        // cada arquivo vai como uma mensagem; a legenda vai junto do primeiro
        const items = [...pending];
        for (let k = 0; k < items.length; k++) {
          await onSend(k === 0 ? text : '', { file: items[k].file, as: items[k].as });
          setPending((p) => p.slice(1));
          if (items[k].preview) URL.revokeObjectURL(items[k].preview!);
        }
      } else {
        await onSend(text, { internal });
      }
      setText('');
      stickToBottom.current = true;
    } catch {
      /* alerta já mostrado */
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
      <div className="flex items-center gap-2 border-b border-slate-200 bg-surface px-2 py-2 sm:gap-3 sm:px-4 sm:py-2.5">
        {onBack && <button onClick={onBack} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 md:hidden" aria-label="Voltar"><ArrowLeft size={20} /></button>}
        <Avatar name={ticket.contact.name} url={ticket.contact.avatarUrl} size={38} />
        <button onClick={onToggleInfo} className="min-w-0 flex-1 text-left">
          <div className="truncate font-semibold">{ticket.contact.name}</div>
          <div className="truncate text-xs text-slate-500">
            {formatPhone(ticket.contact.number)}
            <span className="hidden sm:inline"> · Protocolo {ticket.protocol}</span>
            {ticket.queue && <> · {ticket.queue.name}</>}
            {ticket.user && <span className="hidden sm:inline"> · {ticket.user.name}</span>}
          </div>
        </button>
        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
          {(ticket.status === 'PENDING' || ticket.status === 'BOT') && (
            <button onClick={() => onAction('accept')} className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 sm:px-3">Aceitar</button>
          )}
          {ticket.status !== 'CLOSED' && (
            <>
              <IconBtn title="Transferir" onClick={onTransfer}><ArrowLeftRight size={17} /></IconBtn>
              {ticket.status === 'OPEN' && <span className="hidden sm:inline-flex"><IconBtn title="Devolver para a fila" onClick={() => onAction('return')}><Undo2 size={17} /></IconBtn></span>}
              <button onClick={() => onAction('close')} title="Encerrar" className="inline-flex items-center gap-1 rounded-lg border border-red-200 p-2 text-sm font-medium text-red-600 hover:bg-red-50 sm:px-3 sm:py-1.5"><XCircle size={16} className="sm:hidden" /><span className="hidden sm:inline">Encerrar</span></button>
            </>
          )}
          {ticket.status === 'CLOSED' && (
            <button onClick={() => onAction('reopen')} className="inline-flex items-center gap-1 rounded-lg border p-2 text-sm hover:bg-slate-50 sm:px-3 sm:py-1.5"><RotateCcw size={15} /><span className="hidden sm:inline">Reabrir</span></button>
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
        className="chat-bg flex-1 space-y-1 overflow-y-auto px-2 py-3 scroll-thin sm:px-[6%] sm:py-4"
      >
        {hasMore && (
          <div className="text-center">
            <button onClick={() => { stickToBottom.current = false; onLoadMore(); }} className="rounded-full bg-surface px-3 py-1 text-xs text-slate-600 shadow hover:bg-slate-50">Carregar mensagens anteriores</button>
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
              {showDay && <div className="my-3 text-center"><span className="rounded-lg bg-surface/90 px-3 py-1 text-[11px] uppercase text-slate-500 shadow-sm">{day}</span></div>}
              {showProto && <div className="my-2 text-center text-[11px] text-slate-500">— Atendimento {protocol} —</div>}
              {m.internal ? (
                <div className="my-2 flex justify-center">
                  <div className="max-w-[90%] rounded-lg border border-amber-200 sm:max-w-[80%] bg-amber-50 px-3 py-1.5 text-xs text-amber-800">
                    <Lock size={11} className="mr-1 inline" />
                    {m.user && <strong>{m.user.name}: </strong>}<span className="whitespace-pre-wrap">{formatBody(m.body)}</span>
                    <span className="ml-2 text-[10px] text-amber-600">{new Date(m.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                </div>
              ) : (
                <div className={cx('flex', m.fromMe ? 'justify-end' : 'justify-start')}>
                  <div className={cx('max-w-[85%] rounded-lg px-2.5 py-1.5 text-sm md:max-w-[70%]', m.type === 'sticker' && !m.body ? 'bg-transparent' : cx('shadow-sm', m.fromMe ? (m.fromBot ? 'bg-violet-100' : 'bg-[var(--bubble-out)]') : 'bg-surface'))}>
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
        <div className={cx('relative border-t p-2 sm:p-3', internal ? 'bg-amber-50' : 'bg-surface')}>
          {summary && (
            <div className="mb-2 rounded-lg border border-violet-200 bg-violet-50 p-3 text-sm">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-violet-700"><Sparkles size={13} /> Resumo da conversa</div>
              <div className="max-h-48 overflow-y-auto whitespace-pre-wrap text-slate-700 scroll-thin">{summary}</div>
              <div className="mt-2 flex flex-wrap gap-2">
                <button onClick={async () => { await onSend(`*Resumo (IA)*\n${summary}`, { internal: true }).catch(() => {}); setSummary(null); }} className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-violet-700"><NotebookPen size={13} /> Salvar como nota interna</button>
                <button onClick={() => setSummary(null)} className="rounded-lg px-2.5 py-1 text-xs text-slate-600 hover:bg-violet-100">Fechar</button>
              </div>
            </div>
          )}
          {aiBusy && <div className="mb-2 flex items-center gap-2 text-xs text-violet-700"><Sparkles size={13} className="animate-pulse" /> {aiBusy}</div>}
          {aiOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setAiOpen(false)} />
              <div className="absolute bottom-full left-2 z-20 mb-1 w-64 overflow-hidden rounded-lg border bg-surface text-sm shadow-lg sm:left-3">
                <button onClick={() => runAi('suggest')} className="flex w-full items-center gap-2 px-3 py-2.5 text-left hover:bg-violet-50"><Sparkles size={15} className="text-violet-600" /> Sugerir resposta</button>
                <button onClick={() => runAi('improve')} disabled={!text.trim()} className="flex w-full items-center gap-2 px-3 py-2.5 text-left hover:bg-violet-50 disabled:opacity-40"><Wand2 size={15} className="text-violet-600" /> Melhorar meu texto</button>
                <button onClick={() => runAi('summarize')} className="flex w-full items-center gap-2 px-3 py-2.5 text-left hover:bg-violet-50"><NotebookPen size={15} className="text-violet-600" /> Resumir conversa</button>
              </div>
            </>
          )}
          {qrMatches.length > 0 && (
            <div className="absolute bottom-full left-3 right-3 mb-1 overflow-hidden rounded-lg border bg-surface shadow-lg">
              {qrMatches.map((r, i) => (
                <button key={r.id} onMouseDown={(e) => { e.preventDefault(); applyQuick(r); }} className={cx('block w-full px-3 py-2 text-left text-sm', i === qrIndex ? 'bg-emerald-50' : 'hover:bg-slate-50')}>
                  <span className="font-mono text-emerald-700">/{r.shortcut}</span>
                  <span className="ml-2 text-slate-500">{r.message.slice(0, 90)}</span>
                </button>
              ))}
            </div>
          )}
          {stickersOpen && <StickerPicker onSend={(st) => sendSticker(st.id)} onClose={() => setStickersOpen(false)} />}
          {attachOpen && <AttachMenu onPick={addFiles} onStickers={() => setStickersOpen(true)} onClose={() => setAttachOpen(false)} />}
          <PendingTray items={pending} onRemove={removePending} />
          {voice.recording ? (
            <RecordingBar seconds={voice.seconds} onCancel={voice.cancel} onSend={voice.stop} />
          ) : (
          <div className="flex items-end gap-1 sm:gap-2">
            {aiEnabled && (
              <button onClick={() => setAiOpen((v) => !v)} disabled={!!aiBusy} title="Inteligência artificial" className="rounded-lg p-2 text-violet-600 hover:bg-violet-50 disabled:opacity-40"><Sparkles size={20} /></button>
            )}
            <button onClick={() => setAttachOpen((v) => !v)} disabled={internal} title="Anexar" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-30"><Paperclip size={20} /></button>
            <textarea
              ref={inputRef}
              value={text}
              onChange={(e) => { setText(e.target.value); setQrIndex(0); }}
              onKeyDown={onKey}
              onPaste={(e) => { const f = Array.from(e.clipboardData.files); if (f.length) { e.preventDefault(); addFiles(f, 'auto'); } }}
              rows={Math.min(6, Math.max(1, text.split('\n').length))}
              placeholder={internal ? 'Nota interna (o cliente não vê)…' : 'Mensagem…'}
              className="max-h-40 min-w-0 flex-1 resize-none rounded-lg border border-slate-200 bg-surface px-3 py-2 text-base outline-none focus:border-emerald-400 sm:text-sm"
            />
            <button
              onClick={() => { setInternal(!internal); setPending([]); }}
              title="Nota interna"
              className={cx('rounded-lg p-2', internal ? 'bg-amber-200 text-amber-800' : 'text-slate-500 hover:bg-slate-100')}
            >
              <Lock size={18} />
            </button>
            {!text.trim() && !pending.length && !internal ? (
              <button onClick={voice.start} disabled={sending} title="Gravar áudio" className="rounded-lg bg-emerald-600 p-2 text-white hover:bg-emerald-700 disabled:opacity-40"><Mic size={20} /></button>
            ) : (
              <button onClick={send} disabled={sending || (!text.trim() && !pending.length)} className="rounded-lg bg-emerald-600 p-2 text-white hover:bg-emerald-700 disabled:opacity-40"><Send size={20} /></button>
            )}
          </div>
          )}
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
