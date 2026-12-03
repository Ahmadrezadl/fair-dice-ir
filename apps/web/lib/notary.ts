import 'server-only';
import { db, type Queryable } from './db';
import { signText } from './signing';

export interface CommitmentRow {
  hash: string;
  label: string | null;
  registered_at: Date;
  signature: string;
}

/**
 * Timestamps a commitment (64 hex). Idempotent: the first registration of a hash wins.
 * Signature: Ed25519 over "fairdice-commitment-v1|<hash>|<registeredAt ISO, whole seconds>".
 */
export async function registerCommitment(hash: string, label: string | null, r: Queryable = db()): Promise<CommitmentRow> {
  const find = async () => (await r.query<CommitmentRow>('SELECT * FROM commitments WHERE hash = $1', [hash])).rows[0];
  const existing = await find();
  if (existing) return existing;
  const at = new Date();
  at.setMilliseconds(0);
  const iso = at.toISOString();
  const signature = await signText(`fairdice-commitment-v1|${hash}|${iso}`, r);
  await r.query('INSERT INTO commitments (hash, label, registered_at, signature) VALUES ($1, $2, $3, $4) ON CONFLICT (hash) DO NOTHING', [hash, label, iso, signature]);
  return (await find())!;
}
