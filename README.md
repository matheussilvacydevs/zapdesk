# ZapDesk — CRM de atendimento via WhatsApp para provedores

Plataforma multiempresa (SaaS) de atendimento multiagente pelo WhatsApp, com chatbot/URA e integração com ERP de provedor (IXC, SGP).

## Funcionalidades

- **Multiempresa**: cada provedor tem seus usuários, conexões, setores, contatos e atendimentos isolados. O super admin cria empresas em *Empresas*.
- **Conexões WhatsApp via QR code** (Baileys), várias por empresa, reconexão automática e sessão persistida.
- **Atendimento multiagente em tempo real** (Socket.io): abas Meus / Aguardando / No bot / Todos / Encerrados, aceitar, transferir (setor e/ou atendente), devolver à fila, encerrar com mensagem e protocolo, reabrir, notas internas, envio de anexos, respostas rápidas com `/`, histórico completo do contato, confirmação de leitura (✓✓), aviso sonoro.
- **Chatbot/URA** com árvore de menus editável: submenus, transferência para setor, mensagens informativas e ações de ERP. `0` volta ao menu e `#` chama um atendente. Depois de 3 respostas inválidas, transfere para um atendente.
- **Integração ERP** — o bot pede o CPF/CNPJ uma vez, valida e:
  - envia **2ª via** (vencimento, valor, linha digitável, **PIX copia e cola** e PDF do boleto, se o ERP fornecer);
  - faz o **desbloqueio de confiança**;
  - mostra a **situação do contrato**.
  - Suporta IXC Soft, SGP e modo **DEMO** (dados fictícios para testar).
- **Horário de atendimento**: fora do expediente, o cliente recebe um aviso ao ser transferido para um humano. O autoatendimento funciona 24h.
- **Perfis**: Atendente (vê só os setores dele), Supervisor (vê tudo), Administrador e Super admin.
- **Painel** com fila por setor, atendentes online e tempos médios.

## Rodando localmente

Requisitos: Node 22+ e PostgreSQL (ou o banco embutido de desenvolvimento).

```bash
npm install
cp .env.example .env          # ajuste DATABASE_URL e JWT_SECRET
npx prisma db push
npm run db:seed
npm run dev                   # http://localhost:3000
```

**Sem Postgres instalado?** Rode `npm run db:local` em outro terminal (PGlite, Postgres em WASM) e use no `.env`:
`DATABASE_URL="postgresql://postgres:postgres@localhost:54329/postgres?connection_limit=1&sslmode=disable&pgbouncer=true"`.
O PGlite aceita **uma conexão por vez**: serve só para desenvolvimento.

Logins do seed (senha `123456`): `super@zapdesk.local`, `admin@zapdesk.local`, `ana@zapdesk.local` (Suporte), `bruno@zapdesk.local` (Financeiro).

### Testar o chatbot sem WhatsApp

```bash
npx tsx scripts/simulate-bot.ts                   # roteiro padrão
npx tsx scripts/simulate-bot.ts "oi" "2" "1"      # roteiro próprio
```

## Deploy no Railway

1. Em railway.app: **New Project → Deploy from GitHub repo** → escolha este repositório.
2. No projeto: **+ New → Database → PostgreSQL**.
3. No serviço do app, aba **Variables**:
   - `DATABASE_URL` = `${{Postgres.DATABASE_URL}}`
   - `JWT_SECRET` = uma string aleatória longa
   - `SEED_PASSWORD` = senha inicial das contas (se omitida, uma aleatória aparece no log do 1º deploy)
   - `STORAGE_DIR` = `/data`
   - `COOKIE_SECURE` = `true`
4. Aba **Settings → Volumes**: adicione um volume montado em `/data` (guarda a sessão do WhatsApp e as mídias).
5. Aba **Settings → Networking → Generate Domain** para ganhar o link público.

Mantenha **1 réplica** (a sessão do WhatsApp não pode rodar em duas instâncias).

## Produção (Docker)

```bash
echo "JWT_SECRET=$(openssl rand -hex 32)" > .env
echo "SEED_PASSWORD=troque-esta-senha" >> .env
docker compose up -d --build
```

Coloque um proxy reverso com HTTPS (Nginx/Caddy) na frente e defina `COOKIE_SECURE=true`. O proxy precisa repassar WebSocket em `/socket.io`.

## Arquitetura

```
server.ts                 Servidor HTTP: Next.js + Socket.io + gerenciador do WhatsApp (mesmo processo)
src/server/whatsapp/      Sessões Baileys (QR, reconexão, recebimento/envio, mídia, LID→telefone)
src/server/services/      inbound (contato→ticket→bot), mensagens, tickets, permissões, horário
src/server/bot/engine.ts  Motor da URA (estado salvo no ticket)
src/server/erp/           Adaptadores IXC, SGP e DEMO (interface ErpProvider)
src/app/api/              API REST (route handlers do Next)
src/app/(app)/            Telas do painel
prisma/schema.prisma      Modelo de dados (todas as tabelas com companyId)
```

O estado compartilhado entre o `server.ts` e as rotas do Next (Prisma, Socket.io, WhatsApp) fica em `globalThis` (`src/server/registry.ts`), porque o Next empacota as rotas em módulos separados.

## Avisos importantes

- **Baileys não é a API oficial.** O número pode ser banido, principalmente com envio em massa ou muitas conversas iniciadas pela empresa. Use números dedicados e evite disparos. O schema já tem `provider: META_CLOUD` para plugar a API oficial depois.
- **Integrações ERP**: os endpoints de IXC e SGP seguem a documentação pública, mas **ainda não foram testados contra um ERP real**. Valide com a tela *Integração ERP → Testar consulta* antes de ativar o bot. IXC com certificado autoassinado precisa de `NODE_TLS_REJECT_UNAUTHORIZED=0` (ou de um certificado válido).
- Um único processo roda tudo. Para escalar horizontalmente será preciso Redis (adapter do Socket.io) e separar o worker do WhatsApp.

## Próximos passos sugeridos

- API oficial da Meta (Cloud API) como segundo provider
- MK-Auth, Hubsoft, Voalle
- Pesquisa de satisfação (NPS) ao encerrar
- Campanhas/disparos com fila e limite de envio
- Relatórios exportáveis, SLA por setor
- Agendamento de mensagens e lembrete de vencimento
