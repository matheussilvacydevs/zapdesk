import type { Company } from '@prisma/client';

export type BusinessHours = {
  enabled: boolean;
  /** chave = dia da semana (0 = domingo) */
  days: Record<string, { active: boolean; open: string; close: string }>;
};

export type CompanySettings = {
  businessHours?: BusinessHours;
  outOfHoursMessage?: string;
  signMessages?: boolean;
  timezone?: string;
};

export const defaultSettings: Required<CompanySettings> = {
  businessHours: {
    enabled: false,
    days: Object.fromEntries(
      [0, 1, 2, 3, 4, 5, 6].map((d) => [String(d), { active: d >= 1 && d <= 5, open: '08:00', close: '18:00' }]),
    ),
  },
  outOfHoursMessage: 'Nosso horário de atendimento humano é de segunda a sexta, das 08h às 18h. Sua mensagem ficou registrada e responderemos assim que possível.',
  signMessages: true,
  timezone: 'America/Sao_Paulo',
};

export function companySettings(c: Pick<Company, 'settings'>): Required<CompanySettings> {
  const s = (c.settings ?? {}) as CompanySettings;
  return { ...defaultSettings, ...s, businessHours: { ...defaultSettings.businessHours, ...(s.businessHours ?? {}) } };
}

export function isOpenNow(settings: Required<CompanySettings>, now = new Date()) {
  const bh = settings.businessHours;
  if (!bh.enabled) return true;
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: settings.timezone, weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  const hm = `${get('hour').replace('24', '00')}:${get('minute')}`;
  const d = bh.days[String(day)];
  return !!d?.active && hm >= d.open && hm < d.close;
}
