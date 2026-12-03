import { q } from '@/lib/db';
import { body, fail, json, limited } from '@/lib/http';
import { signText } from '@/lib/signing';

export const dynamic = 'force-dynamic';

type Row = { hash: string; label: string | null; registered_at: Date; signature: string };
const origin = (req: Request) => process.env.PUBLIC_URL || new URL(req.url).origin;

/** POST /api/commitments {hash, label?} - timestamp a commitment. The first registration wins. */
export async function POST(req: Request) {
  const tooMany = limited(req, 'commit', 60);
  if (tooMany) return tooMany;
  const b = await body<{ hash?: string; label?: string }>(req, 10_000);
  const hash = String(b?.hash ?? '').toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(hash)) return fail('hash must be 64 hex characters (SHA-256)');
  const label = typeof b?.label === 'string' && b.label.trim() ? b.label.trim().slice(0, 80) : null;

  let rows = await q<Row>('SELECT * FROM commitments WHERE hash = $1', [hash]);
  if (!rows[0]) {
    const at = new Date();
    at.setMilliseconds(0);
    const iso = at.toISOString();
    const signature = await signText(`fairdice-commitment-v1|${hash}|${iso}`);
    await q('INSERT INTO commitments (hash, label, registered_at, signature) VALUES ($1, $2, $3, $4) ON CONFLICT (hash) DO NOTHING', [hash, label, iso, signature]);
    rows = await q<Row>('SELECT * FROM commitments WHERE hash = $1', [hash]);
  }
  const r = rows[0];
  return json({ hash: r.hash, label: r.label, registeredAt: r.registered_at.toISOString(), signature: r.signature, url: `${origin(req)}/c/${r.hash}` });
}
