import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import type { Role } from '@prisma/client';
import { getSession, type Session } from './auth';
import { DEMO_COMPANY_ID, demoAllows } from './demo';

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

type Ctx<P> = { params: Promise<P> };

/** Envolve um route handler: exige login, checa papel e converte erros em JSON. */
export function route<P = Record<string, string>>(
  fn: (req: Request, s: Session, params: P) => Promise<unknown>,
  opts: { roles?: Role[] } = {},
) {
  return async (req: Request, ctx: Ctx<P>) => {
    try {
      const s = await getSession();
      if (!s) throw new HttpError(401, 'Não autenticado');
      if (opts.roles && !opts.roles.includes(s.role)) throw new HttpError(403, 'Sem permissão');
      if (s.blocked && !/^\/api\/(billing|auth|push|settings$)/.test(new URL(req.url).pathname))
        throw new HttpError(402, 'Assinatura pendente. Regularize em Assinatura para continuar usando o ZapDesk.');
      if (s.companyId === DEMO_COMPANY_ID && s.role !== 'SUPERADMIN' && !demoAllows(req.method, new URL(req.url).pathname, req.headers.get('content-type') ?? ''))
        throw new HttpError(403, 'Conta de demonstração: esta ação fica desativada aqui.');
      const result = await fn(req, s, (await ctx?.params) ?? ({} as P));
      if (result instanceof Response) return result;
      return NextResponse.json(result ?? { ok: true });
    } catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
      if (e instanceof ZodError) return NextResponse.json({ error: e.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') }, { status: 400 });
      console.error(e);
      return NextResponse.json({ error: (e as Error).message || 'Erro interno' }, { status: 500 });
    }
  };
}

export const ADMINS: Role[] = ['ADMIN', 'SUPERADMIN'];
export const MANAGERS: Role[] = ['ADMIN', 'SUPERADMIN', 'SUPERVISOR'];
