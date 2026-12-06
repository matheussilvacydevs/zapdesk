import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { MANAGERS, route } from '@/lib/api';
import { ensureBoards } from '@/server/services/kanban';

export const GET = route(async (_req, s) => {
  await ensureBoards(s.companyId);
  return prisma.board.findMany({
    where: { companyId: s.companyId },
    orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    include: { columns: { orderBy: { position: 'asc' }, select: { id: true, name: true, color: true } } },
  });
});

export const POST = route(async (req, s) => {
  const b = z.object({ name: z.string().trim().min(1).max(60), columns: z.array(z.object({ name: z.string().trim().min(1).max(40), color: z.string().max(20).optional() })).min(1).max(20).optional() }).parse(await req.json());
  const cols = b.columns ?? [{ name: 'A fazer' }, { name: 'Em andamento' }, { name: 'Concluído', color: '#16a34a' }];
  const count = await prisma.board.count({ where: { companyId: s.companyId } });
  if (count >= 30) throw new Error('Limite de 30 quadros');
  return prisma.board.create({
    data: { companyId: s.companyId, name: b.name, position: count, columns: { create: cols.map((c, i) => ({ name: c.name, color: c.color ?? '#64748b', position: i })) } },
    include: { columns: { orderBy: { position: 'asc' } } },
  });
}, { roles: MANAGERS });
