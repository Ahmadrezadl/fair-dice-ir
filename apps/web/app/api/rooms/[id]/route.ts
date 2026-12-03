import { json } from '@/lib/http';
import { getRoom } from '@/lib/rooms';

export const dynamic = 'force-dynamic';

/** GET /api/rooms/<id>?after=<eventId> - room state and new events (poll it). */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const after = Math.max(0, Number(new URL(req.url).searchParams.get('after')) || 0);
  const room = await getRoom(id, after);
  if (!room) return json({ error: 'Room not found' }, 404);
  return json(room);
}
