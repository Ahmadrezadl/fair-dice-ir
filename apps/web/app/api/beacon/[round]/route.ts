import { getRound, roundTime } from '@/lib/beacon';
import { fail, json } from '@/lib/http';

export const dynamic = 'force-dynamic';

/** GET /api/beacon/latest or /api/beacon/<round> */
export async function GET(_req: Request, ctx: { params: Promise<{ round: string }> }) {
  const { round } = await ctx.params;
  const r = round === 'latest' ? 'latest' : Number(round);
  if (r !== 'latest' && (!Number.isSafeInteger(r) || r < 0)) return fail('round must be a number or "latest"');
  const data = await getRound(r);
  if (!data) {
    const due = typeof r === 'number' ? roundTime(r).toISOString() : null;
    return json({ error: 'Round not published yet', round: r, dueAt: due }, 404);
  }
  return json(data, 200, typeof r === 'number' ? { 'cache-control': 'public, max-age=86400, immutable' } : {});
}
