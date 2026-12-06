// Banco PostgreSQL local para DESENVOLVIMENTO sem Docker (PGlite = Postgres em WASM).
// Uso: npm run db:local   (deixe rodando em outro terminal). Em produção use Postgres real (Neon, docker-compose...).
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

const db = await PGlite.create('./.pgdata');
const server = new PGLiteSocketServer({ db, port: 54329, host: '127.0.0.1', maxConnections: 20 });
await server.start();
console.log('PGlite rodando: postgresql://postgres:postgres@localhost:54329/postgres');
const stop = async () => { await server.stop(); await db.close(); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
