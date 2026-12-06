// Cria (ou reativa) um administrador global pelo terminal — útil no primeiro acesso ou se perder o acesso.
// Uso: npx tsx scripts/db-env.ts 'tsx scripts/create-global-admin.ts'
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import readline from 'node:readline';
import { prisma } from '../src/lib/prisma';

function ask(q: string, hidden = false): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (s) => { if (s.includes(q)) process.stdout.write(s); };
    rl.question(q, (a) => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(a.trim()); });
  });
}

const name = await ask('Nome: ');
const email = (await ask('E-mail: ')).toLowerCase();
const password = await ask('Senha (mín. 10 caracteres, não aparece): ', true);
if (!name || !/^\S+@\S+\.\S+$/.test(email) || password.length < 10) {
  console.error('Dados inválidos (confira o e-mail e use senha com 10+ caracteres).');
  process.exit(1);
}
const hash = await bcrypt.hash(password, 10);
const existing = await prisma.user.findUnique({ where: { email } });
const u = existing
  ? await prisma.user.update({ where: { email }, data: { name, role: 'SUPERADMIN', active: true, passwordHash: hash, sessionVersion: { increment: 1 } } })
  : await prisma.user.create({ data: { name, email, role: 'SUPERADMIN', companyId: null, passwordHash: hash } });
console.log(`✅ Administrador global ${existing ? 'atualizado' : 'criado'}: ${u.email}`);
await prisma.$disconnect();
