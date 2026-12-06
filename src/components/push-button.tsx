'use client';
import { Bell, BellOff, BellRing } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';

type State = 'unsupported' | 'denied' | 'off' | 'on' | 'busy';

function b64ToBytes(b64: string) {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

/** Liga/desliga as notificações deste aparelho. */
export function PushButton() {
  const [state, setState] = useState<State>('busy');
  useEffect(() => {
    (async () => {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return setState('unsupported');
      const reg = await navigator.serviceWorker.register('/sw.js').catch(() => null);
      if (!reg) return setState('unsupported');
      if (Notification.permission === 'denied') return setState('denied');
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        api('/api/push', { body: sub.toJSON() }).catch(() => {}); // garante que está ligada ao usuário atual
        return setState('on');
      }
      setState('off');
    })();
  }, []);

  async function toggle() {
    const reg = await navigator.serviceWorker.ready;
    if (state === 'on') {
      setState('busy');
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await api('/api/push', { method: 'DELETE', body: { endpoint: sub.endpoint } }).catch(() => {});
        await sub.unsubscribe();
      }
      return setState('off');
    }
    if (state === 'denied') return alert('As notificações foram bloqueadas neste navegador. Libere nas configurações do site (ícone de cadeado na barra de endereço).');
    setState('busy');
    try {
      if ((await Notification.requestPermission()) !== 'granted') return setState('denied');
      const { publicKey } = await api<{ publicKey: string }>('/api/push');
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) });
      await api('/api/push', { body: sub.toJSON() });
      setState('on');
    } catch (e) {
      alert(`Não foi possível ativar: ${(e as Error).message}`);
      setState('off');
    }
  }

  if (state === 'unsupported') return null;
  const Icon = state === 'on' ? BellRing : state === 'denied' ? BellOff : Bell;
  const title = state === 'on' ? 'Notificações ativadas neste aparelho (clique para desativar)' : state === 'denied' ? 'Notificações bloqueadas' : 'Ativar notificações neste aparelho';
  return (
    <button onClick={toggle} disabled={state === 'busy'} title={title} className={`relative rounded p-1 hover:bg-zinc-800 ${state === 'on' ? 'text-emerald-400' : ''}`}>
      <Icon size={16} />
      {state === 'off' && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-amber-400" />}
    </button>
  );
}
