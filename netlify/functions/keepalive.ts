import { keepAliveDatabase } from '../../server/keepalive.ts';

export default async (_req: any, _context: any) => {
  const success = await keepAliveDatabase();
  return new Response(
    JSON.stringify({ ok: success, timestamp: new Date().toISOString() }),
    { headers: { 'Content-Type': 'application/json' } }
  );
};

export const config = {
  schedule: '@daily',
};
