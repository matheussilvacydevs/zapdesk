import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { HttpError, MANAGERS, route } from '@/lib/api';
import { boardChanged, boardFor } from '@/server/services/kanban';

/** Substitui a lista de colunas do quadro (na ordem enviada). Colunas com cards não podem ser removidas. */
export const PUT = route<{ id: string }>(async (req, s, { id }) => {
  await boardFor(s.companyId, id);
  const { columns } = z.object({
    columns: z.array(z.object({ id: z.string().optional(), name: z.string().trim().min(1).max(40), color: z.string().max(20) })).min(1).max(20),
  }).parse(await req.json());
  const current = await prisma.boardColumn.findMany({ where: { boardId: id }, include: { _count: { select: { cards: true } } } });
  const keep = new Set(columns.map((c) => c.id).filter(Boolean));
  for (const c of columns) if (c.id && !current.some((x) => x.id === c.id)) throw new HttpError(400, 'Coluna inválida');
  const removed = current.filter((c) => !keep.has(c.id));
  const busy = removed.find((c) => c._count.cards > 0);
  if (busy) throw new HttpError(400, `A coluna "${busy.name}" tem ${busy._count.cards} card(s). Mova-os antes de remover.`);
  await prisma.$transaction([
    prisma.boardColumn.deleteMany({ where: { id: { in: removed.map((c) => c.id) } } }),
    ...columns.map((c, i) =>
      c.id
        ? prisma.boardColumn.update({ where: { id: c.id }, data: { name: c.name, color: c.color, position: i } })
        : prisma.boardColumn.create({ data: { boardId: id, name: c.name, color: c.color, position: i } }),
    ),
  ]);
  await boardChanged(s.companyId, id);
  return prisma.boardColumn.findMany({ where: { boardId: id }, orderBy: { position: 'asc' } });
}, { roles: MANAGERS });
