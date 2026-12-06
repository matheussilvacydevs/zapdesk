import { PrismaClient } from '@prisma/client';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { normalizeDbEnv } = require('../../scripts/db-env.cjs') as { normalizeDbEnv: () => void };

normalizeDbEnv();

// Compartilhado via globalThis: o servidor customizado (tsx) e as rotas do Next
// (empacotadas) rodam no mesmo processo, mas carregam módulos separados.
const g = globalThis as unknown as { __prisma?: PrismaClient };
export const prisma = g.__prisma ?? (g.__prisma = new PrismaClient());
