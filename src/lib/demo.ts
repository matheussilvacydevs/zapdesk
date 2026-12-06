/**
 * Empresas de demonstração: dados fictícios, nada sai pelo WhatsApp e configurações ficam travadas.
 * Os ids delas e das conexões começam com "demo-" (os ids normais são cuid, sem hífen).
 */
export const isDemo = (id: string) => id.startsWith('demo-');

/** O que o visitante pode alterar (o resto é só leitura). Os dados são refeitos todo dia. */
export function demoAllows(method: string, pathname: string, contentType: string) {
  if (method === 'GET') return true;
  if (contentType.includes('multipart/form-data')) return false;
  if (/^\/api\/tickets\/[^/]+\/ai$/.test(pathname)) return false;
  return /^\/api\/(tickets|boards|cards|contacts|quick-replies)(\/|$)/.test(pathname);
}

/** Início do dia no horário de Brasília (o servidor roda em UTC). */
export const startOfDayBR = (now = new Date()) => new Date(`${new Date(+now - 3 * 3600_000).toISOString().slice(0, 10)}T00:00:00-03:00`);
