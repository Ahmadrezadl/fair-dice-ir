import { listRounds } from '@/lib/beacon';
import { json } from '@/lib/http';

export const dynamic = 'force-dynamic';

/** GET /api/beacon?before=<round>&limit=<1..100> - recent rounds, newest first. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const before = Number(u.searchParams.get('before')) || null;
  const limit = Math.min(100, Math.max(1, Number(u.searchParams.get('limit')) || 20));
  return json({ rounds: await listRounds(before, limit) });
}
