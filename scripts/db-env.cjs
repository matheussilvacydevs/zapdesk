// Normaliza as variáveis de banco para os nomes que o Prisma usa.
// Aceita os nomes criados pela integração Neon/Vercel Postgres e garante que
// DATABASE_URL (app) e DIRECT_URL (criação de tabelas) apontem para o MESMO banco.
function withPgbouncer(url) {
  if (!url || !/-pooler\./.test(url) || /pgbouncer=true/.test(url)) return url;
  return url + (url.includes('?') ? '&' : '?') + 'pgbouncer=true';
}
function directFromPooled(url) {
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
function describe(url) {
  try {
    const u = new URL(url);
    return `${u.hostname}${u.pathname}`;
  } catch {
    return '(inválida)';
  }
}
function normalizeDbEnv(env = process.env) {
  const pooled = env.DATABASE_URL || env.POSTGRES_PRISMA_URL || env.POSTGRES_URL;
  if (!pooled) return env;
  env.DATABASE_URL = withPgbouncer(pooled);
  // Com pooler do Neon deriva o endereço direto; sem pooler a própria URL já é direta.
  // (DIRECT_URL só é respeitada se a URL usar outro tipo de pooler, ex.: pgbouncer=true manual)
  env.DIRECT_URL = /-pooler\./.test(pooled)
    ? directFromPooled(pooled)
    : /pgbouncer=true/.test(pooled)
      ? env.DIRECT_URL || env.DATABASE_URL_UNPOOLED || env.POSTGRES_URL_NON_POOLING || pooled
      : pooled;
  return env;
}
module.exports = { normalizeDbEnv };
if (require.main === module) {
  // uso: node scripts/db-env.cjs <comando...>  (roda o comando com as variáveis normalizadas)
  try { require('dotenv').config(); } catch {}
  const { spawnSync } = require('node:child_process');
  const env = normalizeDbEnv({ ...process.env });
  if (!env.DATABASE_URL) {
    console.error('\n❌ Nenhuma URL de banco encontrada. Conecte um banco (Storage → Neon) ou defina DATABASE_URL.\n');
    process.exit(1);
  }
  console.log(`[db] app: ${describe(env.DATABASE_URL)} | tabelas: ${describe(env.DIRECT_URL)}`);
  const r = spawnSync(process.argv[2], process.argv.slice(3), { stdio: 'inherit', env, shell: true });
  process.exit(r.status ?? 1);
}
