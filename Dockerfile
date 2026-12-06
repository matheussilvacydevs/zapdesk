FROM node:24-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci --include=dev
COPY . .
# APP_MODE=worker => só WhatsApp + tempo real (painel na Vercel); sem build do Next
ARG APP_MODE=full
ENV APP_MODE=$APP_MODE
RUN if [ "$APP_MODE" != "worker" ]; then npx next build; fi
ENV NODE_ENV=production STORAGE_DIR=/data
EXPOSE 3000
CMD ["sh", "-c", "npx tsx scripts/db-env.ts 'npx prisma db push --skip-generate && npx tsx prisma/seed.ts' && if [ \"$APP_MODE\" = worker ]; then npx tsx worker.ts; else npx tsx server.ts; fi"]
