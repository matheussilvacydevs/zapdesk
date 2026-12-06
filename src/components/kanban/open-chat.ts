import { api } from '@/lib/client';

/** Abre a conversa do contato: usa o atendimento aberto ou inicia um novo. */
export async function openChat(contact: { number: string; name: string; tickets?: { id: string }[] }) {
  let id = contact.tickets?.[0]?.id;
  if (!id) {
    if (!confirm(`Iniciar um atendimento com ${contact.name}?`)) return;
    try {
      id = (await api<{ id: string }>('/api/tickets', { body: { number: contact.number, name: contact.name } })).id;
    } catch (e) {
      return alert((e as Error).message);
    }
  }
  window.location.href = `/atendimentos?ticket=${id}`;
}
