// Normaliza as variáveis de banco para os nomes que o Prisma usa.
// Aceita os nomes criados pela integração Neon/Vercel Postgres.
function withPgbouncer(url) {
  if (!url || !/-pooler\./.test(url) || /pgbouncer=true/.test(url)) return url;
  return url + (url.includes('?') ? '&' : '?') + 'pgbouncer=true';
}
function normalizeDbEnv(env = process.env) {
  const pooled = env.DATABASE_URL || env.POSTGRES_PRISMA_URL || env.POSTGRES_URL;
  const direct = env.DIRECT_URL || env.DATABASE_URL_UNPOOLED || env.POSTGRES_URL_NON_POOLING || env.POSTGRES_URL_NO_SSL || pooled;
  if (pooled) env.DATABASE_URL = withPgbouncer(pooled);
  if (direct) env.DIRECT_URL = direct;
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
  const r = spawnSync(process.argv[2], process.argv.slice(3), { stdio: 'inherit', env, shell: true });
  process.exit(r.status ?? 1);
}
