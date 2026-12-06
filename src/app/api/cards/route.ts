import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { HttpError, route } from '@/lib/api';
import { boardChanged, boardFor, cardFields, cardInclude, checkRefs, toDate } from '@/server/services/kanban';

export const POST = route(async (req, s) => {
  const b = z.object({ boardId: z.string(), columnId: z.string(), ...cardFields, value: cardFields.value.optional(), contactId: cardFields.contactId.optional(), assigneeId: cardFields.assigneeId.optional(), dueDate: cardFields.dueDate.optional(), notes: cardFields.notes.optional() }).parse(await req.json());
  await boardFor(s.companyId, b.boardId);
  if (!(await prisma.boardColumn.findFirst({ where: { id: b.columnId, boardId: b.boardId } }))) throw new HttpError(400, 'Coluna inválida');
  await checkRefs(s.companyId, b);
  // novos cards entram no topo da coluna
  const first = await prisma.card.findFirst({ where: { columnId: b.columnId }, orderBy: { position: 'asc' }, select: { position: true } });
  const card = await prisma.card.create({
    data: {
      companyId: s.companyId, boardId: b.boardId, columnId: b.columnId, title: b.title, value: b.value ?? 0,
      contactId: b.contactId ?? null, assigneeId: b.assigneeId === undefined ? s.userId : b.assigneeId, dueDate: toDate(b.dueDate) ?? null, notes: b.notes ?? '',
      position: (first?.position ?? 1) - 1,
    },
    include: cardInclude,
  });
  await boardChanged(s.companyId, b.boardId, [card.contactId]);
  return card;
});
