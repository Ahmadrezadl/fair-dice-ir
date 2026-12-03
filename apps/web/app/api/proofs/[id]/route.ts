import { q } from '@/lib/db';
import { json } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const rows = await q<{ token: string; created_at: Date }>('SELECT token, created_at FROM proofs WHERE id = $1', [id]);
  if (!rows[0]) return json({ error: 'Not found' }, 404);
  const origin = process.env.PUBLIC_URL || new URL(req.url).origin;
  return json({ id, token: rows[0].token, url: `${origin}/v/${rows[0].token}`, createdAt: rows[0].created_at.toISOString() });
}
