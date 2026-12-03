import type { Metadata } from 'next';
import { getDict } from '@/lib/locale';
import { beaconInfo, chainStatus, getRound, roundTime } from '@/lib/beacon';
import { RoundVerify } from './RoundVerify';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ round: string }> }): Promise<Metadata> {
  const { round } = await params;
  const { t } = await getDict();
  return { title: `${t.beacon.title} #${round}` };
}

export default async function RoundPage({ params }: { params: Promise<{ round: string }> }) {
  const { round: raw } = await params;
  const { t } = await getDict();
  const round = Number(raw);
  const r = Number.isSafeInteger(round) ? await getRound(round).catch(() => null) : null;
  const prev = r ? await getRound(round - 1).catch(() => null) : null;
  const info = await beaconInfo().catch(() => null);
  const chain = r && info ? info.chains.find((c) => c.id === r.chainId) : null;
  return (
    <section className="section-tight">
      <div className="container container-narrow">
        <span className="eyebrow">{t.nav.beacon}</span>
        <h1 className="h2" style={{ marginTop: 12 }}>
          {t.common.round} <span className="mono" style={{ color: 'var(--gold-2)' }}>#{raw}</span>
        </h1>
        {!r ? (
          <div className="card center">
            <img src="/art/seal-pending.webp" alt="" width={110} height={110} style={{ margin: '0 auto', width: 110 }} />
            <p className="muted">{t.beacon.notYet}</p>
            {Number.isSafeInteger(round) && <p className="small dim">{roundTime(round).toISOString()}</p>}
          </div>
        ) : (
          <RoundVerify
            round={r}
            prevChainValue={prev && prev.chainId === r.chainId ? prev.chainValue : null}
            anchor={chain && chain.startRound === r.round ? chain.anchor : null}
            publicKey={info?.publicKey ?? ''}
            chain={chain ? { id: chain.id, announcedAt: chain.announcedAt, status: chainStatus(r.round, r.chainId, info!.chains) } : null}
          />
        )}
      </div>
    </section>
  );
}
