'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { fmtTime, useI18n } from '@/components/I18n';
import { HashBox } from '@/components/Copy';

interface Round {
  round: number;
  time: string;
  output: string;
  chainValue: string;
  drandRound: number | null;
  drandRandomness: string | null;
}

export function BeaconLive({ initial }: { initial: Round | null }) {
  const { t, locale } = useI18n();
  const [r, setR] = useState(initial);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 500);
    const poll = setInterval(async () => {
      const res = await fetch('/api/beacon/latest', { cache: 'no-store' });
      if (res.ok) setR(await res.json());
    }, 5000);
    return () => {
      clearInterval(tick);
      clearInterval(poll);
    };
  }, []);
  const nextAt = (Math.floor(now / 60000) + 1) * 60000;
  const secs = Math.max(0, Math.ceil((nextAt - now) / 1000));
  if (!r) return <div className="callout turq">{t.beacon.starting}</div>;
  return (
    <div className="card card-ornate">
      <div className="row row-between">
        <div className="row">
          <span className="live-dot" />
          <h3 className="h3" style={{ margin: 0 }}>
            {t.beacon.latest} <span className="mono" style={{ color: 'var(--gold-2)' }}>#{r.round}</span>
          </h3>
        </div>
        <span className="chip chip-dim">
          {t.beacon.next}: {secs}
          {t.common.seconds}
        </span>
      </div>
      <p className="small muted">{fmtTime(r.time, locale)}</p>
      <div className="field" style={{ marginTop: 8 }}>
        <label>{t.beacon.output}</label>
        <div className="hash-box" style={{ padding: '18px 16px' }}>
          <span className="hash" style={{ fontSize: 16, color: 'var(--turq)' }}>
            {r.output}
          </span>
        </div>
      </div>
      <div className="grid grid-2" style={{ marginTop: 12 }}>
        <div className="field">
          <label>{t.beacon.chainValue}</label>
          <HashBox value={r.chainValue} />
        </div>
        <div className="field">
          <label>
            {t.beacon.drand} {r.drandRound ? `#${r.drandRound}` : ''}
          </label>
          <HashBox value={r.drandRandomness ?? t.beacon.noDrand} muted={!r.drandRandomness} />
        </div>
      </div>
      <div className="btn-row" style={{ marginTop: 16 }}>
        <Link href={`/beacon/${r.round}`} className="btn btn-primary btn-sm">
          <ShieldCheck /> {t.nav.verify}
        </Link>
      </div>
    </div>
  );
}
