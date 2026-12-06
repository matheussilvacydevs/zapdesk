import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { HttpError, route } from '@/lib/api';
import { boardChanged, cardFields, cardFor, cardInclude, checkRefs, positionIn, toDate } from '@/server/services/kanban';

type P = { id: string };

export const PATCH = route<P>(async (req, s, { id }) => {
  const card = await cardFor(s.companyId, id);
  const b = z.object({
    ...Object.fromEntries(Object.entries(cardFields).map(([k, v]) => [k, v.optional()])) as { [K in keyof typeof cardFields]: z.ZodOptional<(typeof cardFields)[K]> },
    columnId: z.string().optional(),
    beforeId: z.string().nullable().optional(), // mover para antes deste card (null = fim da coluna)
  }).parse(await req.json());
  await checkRefs(s.companyId, b);
  const data: Record<string, unknown> = {};
  for (const k of ['title', 'value', 'contactId', 'assigneeId', 'notes'] as const) if (b[k] !== undefined) data[k] = b[k];
  if (b.dueDate !== undefined) data.dueDate = toDate(b.dueDate);
  if (b.columnId !== undefined || b.beforeId !== undefined) {
    const columnId = b.columnId ?? card.columnId;
    if (!(await prisma.boardColumn.findFirst({ where: { id: columnId, boardId: card.boardId } }))) throw new HttpError(400, 'Coluna inválida');
    data.columnId = columnId;
    data.position = await positionIn(columnId, b.beforeId, id);
  }
  const r = await prisma.card.update({ where: { id }, data, include: cardInclude });
  await boardChanged(s.companyId, card.boardId, [card.contactId, r.contactId]);
  return r;
});

export const DELETE = route<P>(async (_req, s, { id }) => {
  const card = await cardFor(s.companyId, id);
  await prisma.card.delete({ where: { id } });
  await boardChanged(s.companyId, card.boardId, [card.contactId]);
  return { ok: true };
});
