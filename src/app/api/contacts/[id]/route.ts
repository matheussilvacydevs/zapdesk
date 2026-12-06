import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ADMINS, HttpError, route } from '@/lib/api';
import { onlyDigits } from '@/lib/utils';
import { emit } from '@/server/registry';

type P = { id: string };
const own = async (companyId: string, id: string) => {
  if (!(await prisma.contact.findFirst({ where: { id, companyId } }))) throw new HttpError(404, 'Contato não encontrado');
};

export const PATCH = route<P>(async (req, s, { id }) => {
  await own(s.companyId, id);
  const b = z.object({
    name: z.string().min(1).optional(),
    email: z.string().nullable().optional(),
    document: z.string().nullable().optional(),
    notes: z.string().nullable().optional(),
    tagIds: z.array(z.string()).optional(),
  }).parse(await req.json());
  if (b.tagIds) {
    const tags = await prisma.tag.findMany({ where: { id: { in: b.tagIds }, companyId: s.companyId } });
    await prisma.contactTag.deleteMany({ where: { contactId: id } });
    await prisma.contactTag.createMany({ data: tags.map((t) => ({ contactId: id, tagId: t.id })) });
  }
  const c = await prisma.contact.update({
    where: { id },
    data: { name: b.name, email: b.email, notes: b.notes, ...(b.document !== undefined ? { document: b.document ? onlyDigits(b.document) : null } : {}) },
    include: { tags: { include: { tag: true } } },
  });
  await emit(s.companyId, 'contact:update', c);
  return c;
});

export const DELETE = route<P>(async (_req, s, { id }) => {
  await own(s.companyId, id);
  await prisma.contact.delete({ where: { id } });
  return { ok: true };
}, { roles: ADMINS });
