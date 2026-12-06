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

Para simular o modo Vercel localmente: `npm run dev:worker` (com `PORT=4000 WORKER_SECRET=... APP_URL=http://localhost:3000`) e, em outro terminal, `npx next dev` com `WORKER_URL`, `NEXT_PUBLIC_WORKER_URL` e `WORKER_SECRET`.

**Sem Postgres instalado?** Rode `npm run db:local` em outro terminal (PGlite, Postgres em WASM) e use no `.env`:
`DATABASE_URL="postgresql://postgres:postgres@localhost:54329/postgres?connection_limit=1&sslmode=disable&pgbouncer=true"`.
O PGlite aceita **uma conexão por vez**: serve só para desenvolvimento.

Logins do seed (senha `123456`): `super@zapdesk.local`, `admin@zapdesk.local`, `ana@zapdesk.local` (Suporte), `bruno@zapdesk.local` (Financeiro).

### Testar o chatbot sem WhatsApp

```bash
npx tsx scripts/simulate-bot.ts                   # roteiro padrão
npx tsx scripts/simulate-bot.ts "oi" "2" "1"      # roteiro próprio
```

## Deploy: painel na Vercel + worker do WhatsApp

A Vercel não mantém processos ligados, então o projeto roda em duas partes:

| Parte | Onde | O que faz |
|---|---|---|
| Painel (`next build`) | **Vercel** | Telas e API REST |
| Banco | **Neon** (Postgres, integração da Vercel) | Dados |
| Worker (`worker.ts`) | **Railway** (ou Render pago, Fly, VPS) | Conexão WhatsApp (Baileys), chatbot, tempo real (Socket.io), arquivos de mídia |

O painel chama o worker por HTTP (`/internal/*`, protegido por `WORKER_SECRET`) e o navegador abre o Socket.io direto no worker.

### 1. Banco (Neon)
Na Vercel: **Storage → Create Database → Neon**. Copie as duas URLs:
- `DATABASE_URL` (pooled) → acrescente `&pgbouncer=true` no final
- `DIRECT_URL` (unpooled)

### 2. Worker

**No seu servidor (grátis):** veja [`deploy/worker/README.md`](deploy/worker/README.md) — Docker + HTTPS automático.

**Ou no Railway:**
1. **New Project → Deploy from GitHub repo →** este repositório.
2. **Variables:**
   - `APP_MODE` = `worker`
   - `DATABASE_URL` e `DIRECT_URL` = as mesmas do Neon
   - `JWT_SECRET` = string aleatória longa (**igual à da Vercel**)
   - `WORKER_SECRET` = outra string aleatória longa (**igual à da Vercel**)
   - `APP_URL` = URL do painel na Vercel (ex.: `https://zapdesk.vercel.app`)
   - `SEED_PASSWORD` = senha inicial das contas
   - `STORAGE_DIR` = `/data`
3. **Settings → Volumes**: volume montado em `/data`.
4. **Settings → Networking → Generate Domain** → essa é a `WORKER_URL`.

O worker cria as tabelas e o seed na primeira subida. Mantenha **1 réplica**.

### 3. Painel (Vercel)
1. **Add New → Project →** importe este repositório (framework Next.js, sem mudar nada).
2. **Environment Variables:**
   - `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `WORKER_SECRET` (iguais às do worker)
   - `WORKER_URL` = URL do worker
   - `NEXT_PUBLIC_WORKER_URL` = URL do worker
   - `COOKIE_SECURE` = `true`
3. **Deploy.** O build da Vercel (`vercel-build`) cria as tabelas e o seed. Se mudar `NEXT_PUBLIC_WORKER_URL` depois, faça um novo deploy (ela entra no build).

Limite: na Vercel, anexos enviados pelo atendente têm até **4MB**. Mídias recebidas não têm esse limite.

## Worker no seu servidor (Pterodactyl / sem Docker, grátis)

O worker do WhatsApp pode rodar em qualquer servidor com Node 20+ (inclusive um container Pterodactyl, sem root).
Ele abre sozinho um túnel público gratuito (cloudflared) e grava o endereço no banco
(`SystemSetting.worker_url`), então a Vercel encontra o worker **sem precisar de `WORKER_URL`**.

```bash
cd zapdesk && npm install
bash deploy/ptero/setup-worker.sh     # pede DATABASE_URL, JWT_SECRET, WORKER_SECRET e APP_URL
```

- Os valores ficam em `~/zapdesk-data/worker.env` (permissão 600, fora do repositório).
- Reiniciar: `bash deploy/ptero/start-worker.sh` · Log: `tail -f ~/zapdesk-data/worker.log`
- `JWT_SECRET` e `WORKER_SECRET` precisam ser **iguais** aos da Vercel.
- Binário do cloudflared: `CLOUDFLARED_BIN` (padrão `/home/container/bin/cloudflared`).
  Para URL fixa, use um túnel nomeado e defina `PUBLIC_URL=https://...` + `TUNNEL=off` no `worker.env`.

## Domínio próprio

1. Compre o domínio (ex.: Registro.br para `.com.br`).
2. Na Vercel: projeto → **Settings › Domains** → *Add* → digite `painel.seudominio.com.br` (ou o domínio raiz).
3. No painel do domínio, crie o registro DNS que a Vercel mostrar:
   - subdomínio (`painel`): **CNAME** → `cname.vercel-dns.com`
   - domínio raiz: **A** → `76.76.21.21`
4. Espere o “Valid Configuration” (o HTTPS é automático).
5. (Opcional) Defina `APP_URL=https://painel.seudominio.com.br` nas variáveis da Vercel e no `~/zapdesk-data/worker.env` — usado nos links de compartilhamento. O worker já aceita qualquer endereço do painel.

Para o worker ter endereço fixo (em vez do `trycloudflare.com` que muda), crie um túnel nomeado no Cloudflare apontando `worker.seudominio.com.br` para `http://localhost:4000` e coloque `PUBLIC_URL=https://worker.seudominio.com.br` e `TUNNEL=off` no `worker.env`.

## Marca

- Símbolo e logo: `src/components/brand.tsx` (acompanham a paleta escolhida).
- Ícones: `src/app/icon.svg`, `src/app/apple-icon.png`, `public/icon-*.png`; imagem de compartilhamento: `src/app/opengraph-image.png`.
- O painel pode ser instalado como app (“Adicionar à tela inicial” / “Instalar app”).

## Deploy em servidor único (Railway/VPS sem Vercel)

Use o mesmo `Dockerfile` sem `APP_MODE`: `server.ts` sobe painel + WhatsApp + tempo real juntos. Defina `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `SEED_PASSWORD`, `STORAGE_DIR=/data`, `COOKIE_SECURE=true` e um volume em `/data`.

## Produção (Docker)

```bash
echo "JWT_SECRET=$(openssl rand -hex 32)" > .env
echo "SEED_PASSWORD=troque-esta-senha" >> .env
docker compose up -d --build
```

Coloque um proxy reverso com HTTPS (Nginx/Caddy) na frente e defina `COOKIE_SECURE=true`. O proxy precisa repassar WebSocket em `/socket.io`.

## Arquitetura

```
server.ts                 Modo servidor único: Next.js + Socket.io + WhatsApp no mesmo processo
worker.ts                 Modo Vercel: WhatsApp + Socket.io + API interna (/internal/*) para o painel
src/server/whatsapp/      Sessões Baileys (QR, reconexão, recebimento/envio, mídia, LID→telefone)
src/server/services/      inbound (contato→ticket→bot), mensagens, tickets, permissões, horário
src/server/bot/engine.ts  Motor da URA (estado salvo no ticket)
src/server/erp/           Adaptadores IXC, SGP e DEMO (interface ErpProvider)
src/app/api/              API REST (route handlers do Next)
src/app/(app)/            Telas do painel
prisma/schema.prisma      Modelo de dados (todas as tabelas com companyId)
```

`src/server/registry.ts` decide onde cada coisa roda: com `server.ts`/`worker.ts` o WhatsApp e o Socket.io estão no próprio processo; na Vercel (`WORKER_URL` definida) as chamadas `wa()`, `emit()` e de mídia viram requisições HTTP ao worker.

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
