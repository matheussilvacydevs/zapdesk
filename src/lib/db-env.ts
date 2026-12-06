// Normaliza as variáveis de banco para os nomes que o Prisma usa.
// Aceita os nomes criados pelas integrações Neon / Vercel Postgres / Prisma Postgres e garante
// que DATABASE_URL (app) e DIRECT_URL (criação de tabelas) apontem para o MESMO banco.

type Env = Record<string, string | undefined>;

function withPgbouncer(url: string) {
  if (!/-pooler\./.test(url) || /pgbouncer=true/.test(url)) return url;
  return url + (url.includes('?') ? '&' : '?') + 'pgbouncer=true';
}

function directFromPooled(url: string) {
  // No Neon, o host direto é o mesmo do pooler sem o sufixo "-pooler"
  try {
    const u = new URL(url);
    u.hostname = u.hostname.replace('-pooler.', '.');
    u.searchParams.delete('pgbouncer');
    return u.toString();
  } catch {
    return url.replace('-pooler.', '.');
  }
}

export function describeDbUrl(url?: string) {
  try {
    const u = new URL(url ?? '');
    return `${u.hostname}${u.pathname}`;
  } catch {
    return '(inválida)';
  }
}

export function normalizeDbEnv<T extends Env>(env: T = process.env as unknown as T): T {
  const e = env as Env;
  const pooled = e.DATABASE_URL || e.POSTGRES_PRISMA_URL || e.POSTGRES_URL;
  if (!pooled) return env;
  e.DATABASE_URL = withPgbouncer(pooled);
  // Com pooler do Neon deriva o endereço direto; sem pooler a própria URL já é direta.
  e.DIRECT_URL = /-pooler\./.test(pooled)
    ? directFromPooled(pooled)
    : /pgbouncer=true/.test(pooled)
      ? e.DIRECT_URL || e.DATABASE_URL_UNPOOLED || e.POSTGRES_URL_NON_POOLING || pooled
      : pooled;
  return env;
}
