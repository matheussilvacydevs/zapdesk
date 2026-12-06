'use client';
import { FileText, Image as ImageIcon, Loader2, Mic, Music, Plus, Sticker as StickerIcon, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/client';

export type SendAs = 'auto' | 'document' | 'voice' | 'sticker';
export type Pending = { file: File; as: SendAs; preview?: string };
export type Sticker = { id: string; path: string; mime: string };

/* ---------------- Menu de anexos ---------------- */

const KINDS = [
  { key: 'media', label: 'Fotos e vídeos', icon: ImageIcon, color: 'bg-sky-600', accept: 'image/*,video/*', as: 'auto' as SendAs, multiple: true },
  { key: 'doc', label: 'Documento', icon: FileText, color: 'bg-violet-600', accept: '*/*', as: 'document' as SendAs, multiple: true },
  { key: 'audio', label: 'Áudio', icon: Music, color: 'bg-amber-600', accept: 'audio/*', as: 'auto' as SendAs, multiple: true },
] as const;

export function AttachMenu({ onPick, onStickers, onClose }: { onPick: (files: File[], as: SendAs) => void; onStickers: () => void; onClose: () => void }) {
  const refs = useRef<Record<string, HTMLInputElement | null>>({});
  return (
    <>
      <div className="fixed inset-0 z-10" onClick={onClose} />
      <div className="absolute bottom-full left-2 z-20 mb-1 w-56 overflow-hidden rounded-xl border bg-surface py-1 text-sm shadow-lg sm:left-3">
        {KINDS.map((k) => (
          <div key={k.key}>
            <button onClick={() => refs.current[k.key]?.click()} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-slate-50">
              <span className={`flex h-8 w-8 items-center justify-center rounded-full text-white ${k.color}`}><k.icon size={16} /></span>
              {k.label}
            </button>
            <input
              ref={(el) => { refs.current[k.key] = el; }}
              type="file"
              hidden
              accept={k.accept}
              multiple={k.multiple}
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []);
                e.target.value = '';
                if (files.length) onPick(files, k.as);
                onClose();
              }}
            />
          </div>
        ))}
        <button onClick={() => { onClose(); onStickers(); }} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-slate-50">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-white"><StickerIcon size={16} /></span>
          Figurinhas
        </button>
      </div>
    </>
  );
}

/* ---------------- Anexos aguardando envio ---------------- */

export function PendingTray({ items, onRemove }: { items: Pending[]; onRemove: (i: number) => void }) {
  if (!items.length) return null;
  return (
    <div className="mb-2 flex gap-2 overflow-x-auto pb-1 scroll-thin">
      {items.map((p, i) => (
        <div key={i} className="relative shrink-0">
          {p.preview && p.file.type.startsWith('image/') ? (
            <img src={p.preview} alt="" className="h-16 w-16 rounded-lg object-cover" />
          ) : p.preview && p.file.type.startsWith('video/') ? (
            <video src={p.preview} className="h-16 w-16 rounded-lg object-cover" muted />
          ) : (
            <div className="flex h-16 w-40 items-center gap-2 rounded-lg bg-slate-100 px-2 text-xs">
              {p.file.type.startsWith('audio/') ? <Music size={18} className="shrink-0 text-amber-600" /> : <FileText size={18} className="shrink-0 text-violet-600" />}
              <span className="line-clamp-2 break-all">{p.file.name}</span>
            </div>
          )}
          <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1 text-[9px] text-white">{p.as === 'document' ? 'documento' : p.file.type.split('/')[0] === 'image' ? 'foto' : p.file.type.split('/')[0] === 'video' ? 'vídeo' : 'áudio'}</span>
          <button onClick={() => onRemove(i)} className="absolute -right-1.5 -top-1.5 rounded-full bg-slate-800 p-0.5 text-white shadow" aria-label="Remover"><X size={12} /></button>
        </div>
      ))}
    </div>
  );
}

/* ---------------- Gravador de áudio (mensagem de voz) ---------------- */

function pickMime() {
  const opts = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'];
  return opts.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) ?? '';
}

export function useVoiceRecorder(onDone: (file: File) => void) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const cancelled = useRef(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) return alert('Seu navegador não permite gravar áudio (é preciso HTTPS).');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return alert('Permita o uso do microfone para gravar áudio.');
    }
    const mime = pickMime();
    const r = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    chunks.current = [];
    cancelled.current = false;
    r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    r.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      if (timer.current) clearInterval(timer.current);
      setRecording(false);
      if (cancelled.current || !chunks.current.length) return;
      const type = (r.mimeType || mime || 'audio/webm').split(';')[0];
      const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
      onDone(new File(chunks.current, `audio-${Date.now()}.${ext}`, { type }));
    };
    r.start(250);
    rec.current = r;
    setSeconds(0);
    setRecording(true);
    timer.current = setInterval(() => setSeconds((s) => s + 1), 1000);
  }
  function stop() { rec.current?.state === 'recording' && rec.current.stop(); }
  function cancel() { cancelled.current = true; stop(); }

  useEffect(() => () => { cancelled.current = true; rec.current?.state === 'recording' && rec.current.stop(); }, []);
  return { recording, seconds, start, stop, cancel };
}

export function RecordingBar({ seconds, onCancel, onSend }: { seconds: number; onCancel: () => void; onSend: () => void }) {
  const mm = String(Math.floor(seconds / 60)).padStart(1, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  return (
    <div className="flex items-center gap-2">
      <button onClick={onCancel} title="Descartar" className="rounded-lg p-2 text-red-500 hover:bg-red-50"><Trash2 size={20} /></button>
      <div className="flex flex-1 items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-sm">
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
        Gravando… <span className="font-mono">{mm}:{ss}</span>
      </div>
      <button onClick={onSend} title="Enviar áudio" className="rounded-lg bg-emerald-600 p-2 text-white hover:bg-emerald-700"><Mic size={20} /></button>
    </div>
  );
}

/* ---------------- Figurinhas ---------------- */

export function StickerPicker({ onSend, onClose }: { onSend: (s: Sticker) => void; onClose: () => void }) {
  const [list, setList] = useState<Sticker[] | null>(null);
  const [uploading, setUploading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { api<Sticker[]>('/api/stickers').then(setList).catch(() => setList([])); }, []);

  async function upload(files: File[]) {
    setUploading(true);
    try {
      for (const f of files) {
        const fd = new FormData();
        fd.set('file', f);
        const st = await api<Sticker>('/api/stickers', { form: fd });
        setList((l) => [st, ...(l ?? [])]);
      }
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setUploading(false);
    }
  }
  async function remove(st: Sticker) {
    if (!confirm('Remover esta figurinha da biblioteca?')) return;
    await api(`/api/stickers/${st.id}`, { method: 'DELETE' });
    setList((l) => (l ?? []).filter((x) => x.id !== st.id));
  }

  return (
    <div className="mb-2 rounded-xl border bg-surface p-2 shadow-sm">
      <div className="mb-2 flex items-center justify-between px-1">
        <span className="text-xs font-semibold text-slate-500">Figurinhas salvas</span>
        <div className="flex items-center gap-1">
          <button onClick={() => input.current?.click()} disabled={uploading} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-emerald-700 hover:bg-emerald-50">
            {uploading ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />} Adicionar
          </button>
          <button onClick={onClose} className="rounded p-1 text-slate-500 hover:bg-slate-100" aria-label="Fechar"><X size={15} /></button>
        </div>
        <input ref={input} type="file" hidden multiple accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ''; if (f.length) upload(f); }} />
      </div>
      {list === null ? (
        <div className="flex justify-center p-6 text-slate-400"><Loader2 className="animate-spin" /></div>
      ) : !list.length ? (
        <p className="p-4 text-center text-xs text-slate-400">Nenhuma figurinha ainda. Salve as que receber (botão de estrela na figurinha) ou adicione uma imagem.</p>
      ) : (
        <div className="grid max-h-56 grid-cols-4 gap-1 overflow-y-auto scroll-thin sm:grid-cols-6">
          {list.map((st) => (
            <div key={st.id} className="group relative">
              <button onClick={() => onSend(st)} className="flex aspect-square w-full items-center justify-center rounded-lg p-1 hover:bg-slate-100" title="Enviar">
                <img src={`/api/media/${st.path}`} alt="" className="max-h-full max-w-full object-contain" loading="lazy" />
              </button>
              <button onClick={() => remove(st)} className="absolute right-0.5 top-0.5 hidden rounded-full bg-slate-800/80 p-0.5 text-white group-hover:block" aria-label="Remover"><X size={11} /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
