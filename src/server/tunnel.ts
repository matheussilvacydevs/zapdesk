import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { prisma } from '@/lib/prisma';
import { WORKER_URL_KEY } from './registry';

async function publish(url: string) {
  await prisma.systemSetting.upsert({ where: { key: WORKER_URL_KEY }, create: { key: WORKER_URL_KEY, value: url }, update: { value: url } });
  console.log(`[tunnel] endereço público do worker: ${url}`);
}

/**
 * Publica o endereço do worker para o painel (Vercel) encontrar:
 *  - PUBLIC_URL definido  -> usa ele (ex.: domínio próprio / túnel nomeado)
 *  - senão, com cloudflared disponível -> abre um túnel rápido (trycloudflare.com) e grava o endereço
 */
export async function startPublicEndpoint(port: number) {
  if (process.env.PUBLIC_URL) return publish(process.env.PUBLIC_URL.replace(/\/$/, ''));
  if (process.env.TUNNEL === 'off') return console.log('[tunnel] desativado (TUNNEL=off) e sem PUBLIC_URL');
  const bin = process.env.CLOUDFLARED_BIN || '/home/container/bin/cloudflared';
  if (!existsSync(bin)) return console.log(`[tunnel] cloudflared não encontrado em ${bin}; defina PUBLIC_URL`);

  let child: ChildProcess | null = null;
  const run = () => {
    child = spawn(bin, ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${port}`], { stdio: ['ignore', 'pipe', 'pipe'] });
    const onData = (buf: Buffer) => {
      const m = buf.toString().match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
      if (m) publish(m[0]).catch((e) => console.error('[tunnel] falha ao gravar endereço', e));
    };
    child.stdout?.on('data', onData);
    child.stderr?.on('data', onData);
    child.on('exit', (code) => {
      console.log(`[tunnel] cloudflared saiu (${code}); reabrindo em 5s`);
      setTimeout(run, 5000);
    });
  };
  run();
  const stop = () => child?.kill();
  process.on('exit', stop);
  process.on('SIGTERM', () => { stop(); process.exit(0); });
  process.on('SIGINT', () => { stop(); process.exit(0); });
}
