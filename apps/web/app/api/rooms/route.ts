import { body, fail, json, limited } from '@/lib/http';
import { createRoom } from '@/lib/rooms';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const tooMany = limited(req, 'rooms', 30, 3600_000);
  if (tooMany) return tooMany;
  const b = await body<{ name?: string; preset?: string }>(req, 10_000);
  if (!b) return fail('Invalid JSON body');
  return json(await createRoom(b.name, b.preset), 201);
}
