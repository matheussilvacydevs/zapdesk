// Roda um comando com as variáveis de banco normalizadas.
// Uso: tsx scripts/db-env.ts "<comando>"
import 'dotenv/config';
import { spawnSync } from 'node:child_process';
import { describeDbUrl, normalizeDbEnv } from '../src/lib/db-env';

const env = normalizeDbEnv({ ...process.env });
if (!env.DATABASE_URL) {
  console.error('\n❌ Nenhuma URL de banco encontrada. Conecte um banco (Storage na Vercel) ou defina DATABASE_URL.\n');
  process.exit(1);
}
console.log(`[db] app: ${describeDbUrl(env.DATABASE_URL)} | tabelas: ${describeDbUrl(env.DIRECT_URL)}`);
const r = spawnSync(process.argv.slice(2).join(' '), { stdio: 'inherit', env, shell: true });
process.exit(r.status ?? 1);
