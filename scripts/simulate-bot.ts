// Simula um cliente conversando com o chatbot, sem WhatsApp real.
// Uso: npx tsx scripts/simulate-bot.ts   (com o banco rodando; o servidor pode estar parado)
import 'dotenv/config';
import { prisma } from '../src/lib/prisma';
import { registry } from '../src/server/registry';
import { handleIncoming } from '../src/server/services/inbound';

registry.wa = {
  send: async (_c: string, _jid: string, p: { text?: string; media?: { fileName: string } }) => {
    console.log(`\x1b[35m🤖 BOT:\x1b[0m ${p.text ?? `[arquivo ${p.media?.fileName}]`}\n`);
  },
} as never;

const company = await prisma.company.findFirstOrThrow({ where: { name: 'Provedor Demo' } });
const conn = await prisma.connection.findFirstOrThrow({ where: { companyId: company.id } });
const jid = `5511${Math.floor(900000000 + Math.random() * 99999999)}@s.whatsapp.net`;
let n = 0;
async function client(text: string) {
  console.log(`\x1b[32m👤 CLIENTE:\x1b[0m ${text}`);
  await handleIncoming({ connectionId: conn.id, companyId: company.id, jid, pushName: process.env.SIM_NAME || 'Maria Teste', fromMe: false, waId: `SIM${Date.now()}${n++}`, type: 'text', body: text, timestamp: new Date() });
}

const script = process.argv.slice(2).length ? process.argv.slice(2) : ['Oi, boa tarde', '1', '1', '123', '52998224725', '0', '1', '2', '9', 'x', '2', '3'];
for (const t of script) await client(t);

const t = await prisma.ticket.findFirstOrThrow({ where: { contact: { jid } }, include: { queue: true, contact: true } });
console.log(`\nTicket ${t.protocol}: status=${t.status} setor=${t.queue?.name ?? '-'} cpf=${t.contact.document} erpId=${t.contact.erpClientId}`);
console.log(`Mensagens gravadas: ${await prisma.message.count({ where: { ticketId: t.id } })}`);
await prisma.$disconnect();
