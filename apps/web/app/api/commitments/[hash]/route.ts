import { q } from '@/lib/db';
import { fail, json } from '@/lib/http';

export const dynamic = 'force-dynamic';

type Row = { hash: string; label: string | null; registered_at: Date; signature: string };

export async function GET(req: Request, ctx: { params: Promise<{ hash: string }> }) {
  const hash = (await ctx.params).hash.toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(hash)) return fail('hash must be 64 hex characters');
  const rows = await q<Row>('SELECT * FROM commitments WHERE hash = $1', [hash]);
  if (!rows[0]) return json({ error: 'Not registered', hash }, 404);
  const r = rows[0];
  const origin = process.env.PUBLIC_URL || new URL(req.url).origin;
  return json({ hash: r.hash, label: r.label, registeredAt: r.registered_at.toISOString(), signature: r.signature, url: `${origin}/c/${r.hash}` });
}
