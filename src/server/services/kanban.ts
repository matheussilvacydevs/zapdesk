import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { HttpError } from '@/lib/api';
import { emit } from '../registry';

/** Quadro criado automaticamente na primeira visita, como exemplo. */
const DEFAULT_BOARD = {
  name: 'Comercial',
  columns: [
    { name: 'Novo lead', color: '#64748b' },
    { name: 'Viabilidade', color: '#0ea5e9' },
    { name: 'Proposta enviada', color: '#f59e0b' },
    { name: 'Instalação agendada', color: '#8b5cf6' },
    { name: 'Cliente ativo', color: '#16a34a' },
  ],
};

export async function ensureBoards(companyId: string) {
  if (await prisma.board.count({ where: { companyId } })) return;
  await prisma.board.create({
    data: { companyId, name: DEFAULT_BOARD.name, columns: { create: DEFAULT_BOARD.columns.map((c, i) => ({ ...c, position: i })) } },
  });
}

export const cardInclude = {
  contact: { select: { id: true, name: true, number: true, avatarUrl: true, tickets: { where: { status: { not: 'CLOSED' as const } }, select: { id: true }, take: 1 } } },
  assignee: { select: { id: true, name: true } },
} as const;

export async function boardFor(companyId: string, id: string) {
  const b = await prisma.board.findFirst({ where: { id, companyId } });
  if (!b) throw new HttpError(404, 'Quadro não encontrado');
  return b;
}

export async function cardFor(companyId: string, id: string) {
  const c = await prisma.card.findFirst({ where: { id, companyId } });
  if (!c) throw new HttpError(404, 'Card não encontrado');
  return c;
}

/** Posição para inserir antes de `beforeId` (ou no fim da coluna, se não houver). */
export async function positionIn(columnId: string, beforeId: string | null | undefined, movingId?: string) {
  const cards = await prisma.card.findMany({ where: { columnId, id: movingId ? { not: movingId } : undefined }, orderBy: { position: 'asc' }, select: { id: true, position: true } });
  if (!beforeId) return (cards.at(-1)?.position ?? 0) + 1;
  const i = cards.findIndex((c) => c.id === beforeId);
  if (i < 0) return (cards.at(-1)?.position ?? 0) + 1;
  const prev = i > 0 ? cards[i - 1].position : cards[i].position - 2;
  return (prev + cards[i].position) / 2;
}

/** Avisa quem está com o quadro aberto (e o painel do contato) para recarregar. */
export async function boardChanged(companyId: string, boardId: string, contactIds: (string | null | undefined)[] = []) {
  await emit(companyId, 'board:update', { boardId, contactIds: contactIds.filter(Boolean) });
}

export const cardFields = {
  title: z.string().trim().min(1).max(120),
  value: z.number().min(0).max(1e9),
  contactId: z.string().nullable(),
  assigneeId: z.string().nullable(),
  dueDate: z.string().datetime({ offset: true }).nullable().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).nullable(),
  notes: z.string().max(5000),
};

export async function checkRefs(companyId: string, b: { contactId?: string | null; assigneeId?: string | null }) {
  if (b.contactId && !(await prisma.contact.findFirst({ where: { id: b.contactId, companyId } }))) throw new HttpError(400, 'Contato inválido');
  if (b.assigneeId && !(await prisma.user.findFirst({ where: { id: b.assigneeId, companyId } }))) throw new HttpError(400, 'Responsável inválido');
}

export const toDate = (d: string | null | undefined) => (d === undefined ? undefined : d ? new Date(d.length === 10 ? `${d}T12:00:00` : d) : null);

