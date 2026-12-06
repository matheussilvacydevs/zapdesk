# Worker do WhatsApp no seu servidor

Requisitos: Linux com Docker (`curl -fsSL https://get.docker.com | sh`), portas **80** e **443** abertas.

```bash
git clone https://github.com/matheussilvacydevs/zapdesk.git
cd zapdesk/deploy/worker
cp .env.example .env
nano .env                      # preencha (veja os comentários)
docker compose up -d --build
docker compose logs -f worker  # deve aparecer "Worker ZapDesk na porta 4000"
```

Teste: abra `https://SEU_WORKER_DOMAIN/health` → `{"ok":true,...}`

Depois, na Vercel (Settings → Environment Variables) defina
`WORKER_URL` e `NEXT_PUBLIC_WORKER_URL` = `https://SEU_WORKER_DOMAIN` e faça **Redeploy**.

Atualizar: `git pull && docker compose up -d --build`
