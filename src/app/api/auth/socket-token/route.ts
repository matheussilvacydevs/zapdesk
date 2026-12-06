import { route } from '@/lib/api';
import { signSocketToken } from '@/lib/token';

export const GET = route(async (_req, s) => ({ token: await signSocketToken(s) }));
