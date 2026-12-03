import { q } from '@/lib/db';
import { json } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const r = await q<{ r: string | null }>('SELECT max(round) AS r FROM beacon_rounds');
    const latest = r[0]?.r ? Number(r[0].r) : null;
    const lagRounds = latest === null ? null : Math.floor(Date.now() / 60000) - latest;
    return json({ ok: true, beaconLatest: latest, beaconLagRounds: lagRounds });
  } catch (e) {
    return json({ ok: false, error: (e as Error).message }, 503);
  }
}
