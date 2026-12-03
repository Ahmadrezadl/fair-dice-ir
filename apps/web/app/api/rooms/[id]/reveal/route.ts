import { body, fail, json, limited } from '@/lib/http';
import { revealRoom } from '@/lib/rooms';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const tooMany = limited(req, 'reveal', 20);
  if (tooMany) return tooMany;
  const { id } = await ctx.params;
  const b = await body<{ actor?: string }>(req, 10_000);
  const r = await revealRoom(id, b?.actor);
  if ('sealing' in r) return json(r, 409);
  if ('error' in r && r.error) return fail(r.error, 404);
  return json(r);
}
