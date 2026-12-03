import { getDraw } from '@/lib/draws';
import { json } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const withEntries = new URL(req.url).searchParams.get('entries') !== '0';
  const d = await getDraw(id, withEntries);
  if (!d) return json({ error: 'Draw not found' }, 404);
  return json(d);
}
