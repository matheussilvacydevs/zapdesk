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

let socket: Socket | null = null;
export function getSocket() {
  if (!socket) {
    // Na Vercel o tempo real roda no worker (NEXT_PUBLIC_WORKER_URL); em servidor único, no mesmo domínio.
    const url = process.env.NEXT_PUBLIC_WORKER_URL || undefined;
    socket = io(url as string, {
      path: '/socket.io',
      withCredentials: !url,
      auth: (cb) => {
        fetch('/api/auth/socket-token')
          .then((r) => r.json())
          .then((d) => cb({ token: d.token }))
          .catch(() => cb({}));
      },
    });
  }
  return socket;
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
