'use client';
import { io, type Socket } from 'socket.io-client';

export async function api<T = any>(url: string, opts: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  const res = await fetch(url, {
    method: opts.method ?? (opts.body || opts.form ? 'POST' : 'GET'),
    headers: opts.form ? undefined : opts.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && typeof window !== 'undefined') window.location.href = '/login';
  if (!res.ok) throw new Error(data.error || `Erro ${res.status}`);
  return data as T;
}

type Handler = (...args: any[]) => void;

/**
 * Conexão de tempo real. O endereço vem do servidor (/api/auth/socket-token):
 * mesmo domínio no modo servidor único, ou o worker (que pode mudar de endereço) no modo Vercel.
 * Expõe só on/off; os handlers são religados se a conexão for recriada.
 */
class Realtime {
  private socket: Socket | null = null;
  private handlers = new Map<string, Set<Handler>>();
  private failures = 0;
  private starting = false;

  constructor() {
    this.connect();
  }

  private async session(): Promise<{ token?: string; url?: string | null }> {
    try {
      const r = await fetch('/api/auth/socket-token');
      return r.ok ? r.json() : {};
    } catch {
      return {};
    }
  }

  private async connect() {
    if (this.starting) return;
    this.starting = true;
    const first = await this.session();
    this.starting = false;
    if (!first.token) {
      setTimeout(() => this.connect(), 10000);
      return;
    }
    const url = first.url || undefined;
    this.socket?.disconnect();
    const sock = io(url as string, {
      path: '/socket.io',
      withCredentials: !url,
      auth: (cb) => {
        this.session().then((d) => cb({ token: d.token }));
      },
    });
    this.socket = sock;
    for (const [ev, set] of this.handlers) for (const h of set) sock.on(ev, h);
    sock.on('connect', () => (this.failures = 0));
    sock.on('connect_error', () => {
      // endereço do worker pode ter mudado (túnel reiniciado): busca de novo após algumas falhas
      if (++this.failures >= 4) {
        this.failures = 0;
        this.connect();
      }
    });
  }

  on(ev: string, h: Handler) {
    if (!this.handlers.has(ev)) this.handlers.set(ev, new Set());
    this.handlers.get(ev)!.add(h);
    this.socket?.on(ev, h);
    return this;
  }

  off(ev: string, h: Handler) {
    this.handlers.get(ev)?.delete(h);
    this.socket?.off(ev, h);
    return this;
  }
}

let realtime: Realtime | null = null;
export function getSocket() {
  if (!realtime) realtime = new Realtime();
  return realtime;
}

export function timeLabel(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'Ontem';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?';
}

export function beep() {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.08, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.35);
  } catch { /* navegador bloqueou áudio */ }
}
