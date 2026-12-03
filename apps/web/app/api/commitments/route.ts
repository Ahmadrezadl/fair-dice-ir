import { body, fail, json, limited } from '@/lib/http';
import { registerCommitment } from '@/lib/notary';

export const dynamic = 'force-dynamic';

const origin = (req: Request) => process.env.PUBLIC_URL || new URL(req.url).origin;

/** POST /api/commitments {hash, label?} - timestamp a commitment. The first registration wins. */
export async function POST(req: Request) {
  const tooMany = limited(req, 'commit', 60);
  if (tooMany) return tooMany;
  const b = await body<{ hash?: string; label?: string }>(req, 10_000);
  const hash = String(b?.hash ?? '').toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(hash)) return fail('hash must be 64 hex characters (SHA-256)');
  const label = typeof b?.label === 'string' && b.label.trim() ? b.label.trim().slice(0, 80) : null;
  const r = await registerCommitment(hash, label);
  return json({ hash: r.hash, label: r.label, registeredAt: r.registered_at.toISOString(), signature: r.signature, url: `${origin(req)}/c/${r.hash}` });
}
