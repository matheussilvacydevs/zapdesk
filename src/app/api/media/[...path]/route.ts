import fs from 'node:fs/promises';
import path from 'node:path';
import { getSession } from '@/lib/auth';
import { MEDIA_DIR } from '@/lib/env';
import { prisma } from '@/lib/prisma';
import { isRemote, workerFetch } from '@/server/registry';

export async function GET(_req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const s = await getSession();
  if (!s) return new Response('Não autenticado', { status: 401 });
  const parts = (await ctx.params).path;
  if (parts[0] !== s.companyId || parts.some((p) => p.includes('..'))) return new Response('Proibido', { status: 403 });
  const rel = parts.join('/');
  const file = path.join(MEDIA_DIR, rel);
  try {
    const buf = isRemote()
      ? Buffer.from(await (await workerFetch(`/internal/media/${rel.split('/').map(encodeURIComponent).join('/')}`)).arrayBuffer())
      : await fs.readFile(file);
    const msg = await prisma.message.findFirst({ where: { mediaPath: rel }, select: { mediaMime: true, fileName: true } });
    return new Response(new Uint8Array(buf), {
      headers: {
        'Content-Type': msg?.mediaMime ?? 'application/octet-stream',
        'Cache-Control': 'private, max-age=86400',
        ...(msg?.fileName ? { 'Content-Disposition': `inline; filename="${encodeURIComponent(msg.fileName)}"` } : {}),
      },
    });
  } catch {
    return new Response('Não encontrado', { status: 404 });
  }
}
