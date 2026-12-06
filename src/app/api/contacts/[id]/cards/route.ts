import { prisma } from '@/lib/prisma';
import { route } from '@/lib/api';

/** Cards do Kanban ligados ao contato (mostrados no painel da conversa). */
export const GET = route<{ id: string }>(async (_req, s, { id }) =>
  prisma.card.findMany({
    where: { companyId: s.companyId, contactId: id },
    orderBy: { updatedAt: 'desc' },
    include: { board: { select: { id: true, name: true } }, column: { select: { id: true, name: true, color: true } }, assignee: { select: { id: true, name: true } } },
  }));
