import { createDraw, listDraws, type CreateDrawInput } from '@/lib/draws';
import { body, fail, json, limited } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function GET() {
  return json({ draws: await listDraws(30) });
}

/** POST /api/draws - create a draw (see /docs#api). */
export async function POST(req: Request) {
  const tooMany = limited(req, 'draws', 20, 3600_000);
  if (tooMany) return tooMany;
  const b = await body<CreateDrawInput>(req, 5_000_000);
  if (!b) return fail('Invalid JSON body');
  const r = await createDraw(b);
  if (r.error) return fail(r.error);
  const origin = process.env.PUBLIC_URL || new URL(req.url).origin;
  return json({ ...r.draw, url: `${origin}/d/${r.draw!.id}` }, 201);
}
