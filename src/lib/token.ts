import { SignJWT, jwtVerify } from 'jose';
import type { Role } from '@prisma/client';
import { jwtSecret } from './env';

export const COOKIE = 'zd_token';

/**
 * companyId = empresa que está sendo vista agora. Para o administrador global ela muda
 * quando ele "entra" em outra empresa. sv = versão da sessão (ver User.sessionVersion).
 */
export type Session = { userId: string; companyId: string; role: Role; name: string; sv?: number; /** assinatura vencida: só a cobrança fica liberada */ blocked?: boolean };

export async function signSession(s: Session) {
  return new SignJWT(s as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(jwtSecret());
}

export async function verifyToken(token?: string | null): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, jwtSecret());
    return payload as unknown as Session;
  } catch {
    return null;
  }
}

export function parseCookie(header: string | undefined, name: string) {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
}


/** Token curto para o navegador abrir o Socket.io no worker (outro domínio). */
export async function signSocketToken(s: Session) {
  return new SignJWT({ ...s, typ: 'socket' } as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('12h')
    .sign(jwtSecret());
}
