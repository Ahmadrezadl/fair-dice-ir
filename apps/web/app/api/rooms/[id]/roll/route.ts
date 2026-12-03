import { body, fail, json, limited } from '@/lib/http';
import { rollInRoom, type RollSpec } from '@/lib/rooms';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const tooMany = limited(req, 'roll', 120);
  if (tooMany) return tooMany;
  const { id } = await ctx.params;
  const b = await body<RollSpec & { actor?: string }>(req, 20_000);
  if (!b) return fail('Invalid JSON body');
  const r = await rollInRoom(id, b.actor, b);
  if ('sealing' in r) return json(r, 409);
  if ('error' in r && r.error) return fail(r.error, r.error === 'Room not found' ? 404 : 400);
  return json(r);
}
