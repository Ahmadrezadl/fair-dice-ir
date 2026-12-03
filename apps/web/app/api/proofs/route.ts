import { decodeToken, logCount } from 'fairdice-ir';
import { q } from '@/lib/db';
import { body, fail, json, limited } from '@/lib/http';
import { shortId } from '@/lib/ids';

export const dynamic = 'force-dynamic';

/** POST /api/proofs {token} -> {id, url}. Same token, same id. */
export async function POST(req: Request) {
  const tooMany = limited(req, 'proofs', 60);
  if (tooMany) return tooMany;
  const b = await body<{ token?: string }>(req, 200_000);
  const token = typeof b?.token === 'string' ? b.token.trim() : '';
  let proof;
  try {
    proof = decodeToken(token);
  } catch (e) {
    return fail(`Invalid proof token: ${(e as Error).message}`);
  }
  const origin = process.env.PUBLIC_URL || new URL(req.url).origin;
  const existing = await q<{ id: string }>('SELECT id FROM proofs WHERE token = $1', [token]);
  if (existing[0]) return json({ id: existing[0].id, url: `${origin}/p/${existing[0].id}` });
  const id = shortId(8);
  await q('INSERT INTO proofs (id, token, game, draws) VALUES ($1, $2, $3, $4) ON CONFLICT (token) DO NOTHING', [id, token, proof.g ?? null, logCount(proof.o)]);
  const row = await q<{ id: string }>('SELECT id FROM proofs WHERE token = $1', [token]);
  return json({ id: row[0].id, url: `${origin}/p/${row[0].id}` });
}
