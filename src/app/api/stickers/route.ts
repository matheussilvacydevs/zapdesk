import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { HttpError, route } from '@/lib/api';
import { storeMedia } from '@/server/services/messages';
import { isRemote } from '@/server/registry';

export const GET = route(async (_req, s) =>
  prisma.sticker.findMany({ where: { companyId: s.companyId }, orderBy: { createdAt: 'desc' }, take: 300 }),
);

/** Salva figurinha: JSON { messageId } (de uma mensagem recebida) ou multipart { file } (upload de imagem). */
export const POST = route(async (req, s) => {
  if ((req.headers.get('content-type') ?? '').includes('multipart/form-data')) {
    const file = (await req.formData()).get('file');
    if (!(file instanceof File) || !file.size) throw new HttpError(400, 'Envie uma imagem');
    if (!/^image\/(png|jpe?g|webp|gif)$/.test(file.type)) throw new HttpError(400, 'Use PNG, JPG, GIF ou WebP');
    const max = isRemote() ? 4 * 1024 * 1024 : 10 * 1024 * 1024;
    if (file.size > max) throw new HttpError(400, `Imagem maior que ${max / 1024 / 1024}MB`);
    const ext = file.type.split('/')[1].replace('jpeg', 'jpg');
    const p = await storeMedia(s.companyId, Buffer.from(await file.arrayBuffer()), ext);
    return prisma.sticker.create({ data: { companyId: s.companyId, path: p, mime: file.type } });
  }
  const { messageId } = z.object({ messageId: z.string() }).parse(await req.json());
  const m = await prisma.message.findFirst({ where: { id: messageId, companyId: s.companyId } });
  if (!m?.mediaPath || !(m.type === 'sticker' || m.type === 'image')) throw new HttpError(400, 'Essa mensagem não tem figurinha/imagem');
  const exists = await prisma.sticker.findFirst({ where: { companyId: s.companyId, path: m.mediaPath } });
  if (exists) return exists;
  return prisma.sticker.create({ data: { companyId: s.companyId, path: m.mediaPath, mime: m.mediaMime || 'image/webp' } });
});
