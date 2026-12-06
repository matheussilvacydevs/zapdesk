import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { MANAGERS, route } from '@/lib/api';
import { boardChanged, boardFor, cardInclude } from '@/server/services/kanban';

type P = { id: string };

export const GET = route<P>(async (_req, s, { id }) => {
  await boardFor(s.companyId, id);
  return prisma.board.findUniqueOrThrow({
    where: { id },
    include: {
      columns: { orderBy: { position: 'asc' } },
      cards: { orderBy: { position: 'asc' }, include: cardInclude },
    },
  });
});

export const PATCH = route<P>(async (req, s, { id }) => {
  await boardFor(s.companyId, id);
  const b = z.object({ name: z.string().trim().min(1).max(60) }).parse(await req.json());
  const r = await prisma.board.update({ where: { id }, data: b });
  await boardChanged(s.companyId, id);
  return r;
}, { roles: MANAGERS });

export const DELETE = route<P>(async (_req, s, { id }) => {
  await boardFor(s.companyId, id);
  await prisma.board.delete({ where: { id } });
  await boardChanged(s.companyId, id);
  return { ok: true };
}, { roles: MANAGERS });
