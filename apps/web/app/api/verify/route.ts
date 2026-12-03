import { describeOp, verify } from 'fairdice-ir';
import { body, fail, json, limited } from '@/lib/http';

export const dynamic = 'force-dynamic';

function run(token: string, expected?: string) {
  try {
    const v = verify(token, { expectedCommitment: expected || undefined, maxWork: 2_000_000 });
    return json({
      valid: true,
      commitment: v.commitment,
      commitmentMatches: v.commitmentMatches ?? null,
      serverSeed: v.proof.s,
      clientSeed: v.proof.c,
      game: v.proof.g ?? null,
      meta: v.proof.m ?? null,
      count: v.count,
      draws: v.draws.slice(0, 5000).map((d) => ({ index: d.index, nonce: d.nonce, op: describeOp(d.code, d.params), code: d.code, params: d.params, result: d.result })),
      truncated: v.count > 5000,
    });
  } catch (e) {
    return fail(`Invalid proof: ${(e as Error).message}`);
  }
}

/** GET /api/verify?token=...&commitment=...  or  POST {token, commitment} */
export async function GET(req: Request) {
  const tooMany = limited(req, 'verify', 120);
  if (tooMany) return tooMany;
  const u = new URL(req.url);
  return run(u.searchParams.get('token') ?? '', u.searchParams.get('commitment') ?? undefined);
}

export async function POST(req: Request) {
  const tooMany = limited(req, 'verify', 120);
  if (tooMany) return tooMany;
  const b = await body<{ token?: string; commitment?: string }>(req, 500_000);
  return run(String(b?.token ?? ''), b?.commitment);
}
