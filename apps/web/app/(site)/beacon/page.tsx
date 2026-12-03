import type { Metadata } from 'next';
import Link from 'next/link';
import { getDict } from '@/lib/locale';
import { beaconInfo, listRounds } from '@/lib/beacon';
import { PageHero } from '@/components/Seal';
import { HashBox } from '@/components/Copy';
import { LocalTime } from '@/components/LocalTime';
import { BeaconLive } from './BeaconLive';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDict();
  return { title: t.beacon.title, description: t.beacon.subtitle };
}

export default async function BeaconPage() {
  const { t } = await getDict();
  const [rounds, info] = await Promise.all([listRounds(null, 30).catch(() => []), beaconInfo().catch(() => null)]);
  return (
    <>
      <PageHero eyebrow={t.nav.beacon} title={t.beacon.title} lead={t.beacon.subtitle} art="/art/page-beacon.webp" />
      <section className="section-tight" style={{ paddingTop: 8 }}>
        <div className="container stack" style={{ gap: 24 }}>
          <BeaconLive initial={rounds[0] ?? null} />

          <div className="grid grid-3">
            {[
              [t.beacon.how1Title, t.beacon.how1, 'icon-history'],
              [t.beacon.how2Title, t.beacon.how2, 'icon-beacon'],
              [t.beacon.how3Title, t.beacon.how3, 'icon-verify'],
            ].map(([title, body, icon]) => (
              <div key={title} className="card">
                <img className="feature-icon" src={`/art/${icon}.webp`} alt="" width={72} height={72} style={{ width: 72, height: 72 }} />
                <h3>{title}</h3>
                <p className="muted small">{body}</p>
              </div>
            ))}
          </div>

          <div className="card">
            <h3 className="h3">{t.beacon.history}</h3>
            <div className="table-wrap" style={{ marginTop: 12 }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>{t.common.round}</th>
                    <th>{t.common.time}</th>
                    <th>{t.beacon.output}</th>
                    <th>drand</th>
                  </tr>
                </thead>
                <tbody>
                  {rounds.map((r) => (
                    <tr key={r.round}>
                      <td>
                        <Link href={`/beacon/${r.round}`} className="mono">
                          #{r.round}
                        </Link>
                      </td>
                      <td className="small">
                        <LocalTime iso={r.time} opts={{ timeStyle: 'short', dateStyle: 'short' }} />
                      </td>
                      <td>
                        <span className="hash tiny">{r.output.slice(0, 24)}...</span>
                      </td>
                      <td>{r.drandRound ? <span className="chip chip-ok">#{r.drandRound}</span> : <span className="chip chip-dim">-</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {info && (
            <div className="card">
              <h3 className="h3">{t.beacon.useIt}</h3>
              <p className="muted small">{t.beacon.useItBody}</p>
              <div className="grid grid-2" style={{ marginTop: 12 }}>
                <div className="field">
                  <label>{t.beacon.publicKey} (Ed25519)</label>
                  <HashBox value={info.publicKey} />
                </div>
                {info.chains.slice(-1).map((c) => (
                  <div className="field" key={c.id}>
                    <label>
                      {t.beacon.anchor} #{c.id} ({t.common.round} {c.startRound} - {c.startRound + c.length - 1})
                    </label>
                    <HashBox value={c.anchor} />
                  </div>
                ))}
              </div>
              <p className="tiny dim mono ltr" style={{ marginTop: 12 }}>
                {t.beacon.formula}
              </p>
              <div className="btn-row">
                <a className="btn btn-ghost btn-sm" href="/api/beacon/info">
                  /api/beacon/info
                </a>
                <a className="btn btn-ghost btn-sm" href="/api/beacon/latest">
                  /api/beacon/latest
                </a>
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
