'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Eye, RefreshCw, Trophy } from 'lucide-react';
import { fmt, fmtTime, useI18n } from '@/components/I18n';
import { Ball } from '@/components/Results';
import { CopyButton, HashBox } from '@/components/Copy';
import { CheckItem } from '@/components/Seal';
import { QR } from '@/components/QR';
import { computePicks, drawProofToken, groupOf, hashEntries, hashRange } from '@/lib/drawlogic';
import type { DrawDTO } from '@/lib/draws';

function Countdown({ to }: { to: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(i);
  }, []);
  const ms = Math.max(0, new Date(to).getTime() - now);
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const hh = String(Math.floor((s % 86400) / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return <div className="countdown">{d > 0 ? `${d}d ${hh}:${mm}:${ss}` : `${hh}:${mm}:${ss}`}</div>;
}

/** "2 d 3 h", "14 min 5 s" - the two largest units. */
function duration(ms: number, u: { d: string; h: string; m: string; s: string }) {
  const s = Math.max(0, Math.round(ms / 1000));
  const parts: [number, string][] = [
    [Math.floor(s / 86400), u.d],
    [Math.floor((s % 86400) / 3600), u.h],
    [Math.floor((s % 3600) / 60), u.m],
    [s % 60, u.s],
  ];
  const first = parts.findIndex(([v]) => v > 0);
  if (first < 0) return `0 ${u.s}`;
  return parts
    .slice(first, first + 2)
    .filter(([v]) => v > 0)
    .map(([v, unit]) => `${v} ${unit}`)
    .join(' ');
}

export function DrawView({ initial }: { initial: DrawDTO }) {
  const { t, locale } = useI18n();
  const [d, setD] = useState(initial);
  const [query, setQuery] = useState('');
  const [check, setCheck] = useState<null | 'running' | { ok: boolean; hashOk: boolean; picksOk: boolean }>(null);
  const entries = initial.entries ?? null;

  useEffect(() => {
    if (d.status === 'completed') return;
    const i = setInterval(async () => {
      if (Date.now() < new Date(d.drawAt).getTime() - 1500) return;
      const r = await fetch(`/api/draws/${d.id}?entries=0`, { cache: 'no-store' });
      if (r.ok) {
        const j = (await r.json()) as DrawDTO;
        if (j.status === 'completed') setD({ ...j, entries: d.entries });
      }
    }, 3000);
    return () => clearInterval(i);
  }, [d]);

  const nameOf = (pick: number) => (entries ? entries[pick] : String(pick));
  const label = (pick: number) => (entries ? `#${pick + 1}` : `#${pick}`);

  const recompute = async () => {
    setCheck('running');
    try {
      const r = await fetch(`/api/beacon/${d.beaconRound}`);
      const b = await r.json();
      const hash = entries ? hashEntries(entries, d.version) : hashRange(d.rangeStart!, d.rangeEnd!);
      const picks = computePicks({ ...d, entriesHash: hash }, b.output);
      const hashOk = hash === d.entriesHash;
      const picksOk = JSON.stringify(picks) === JSON.stringify(d.picks);
      setCheck({ ok: hashOk && picksOk && b.output === d.beaconOutput, hashOk, picksOk });
    } catch {
      setCheck({ ok: false, hashOk: false, picksOk: false });
    }
  };

  const filtered = useMemo(() => {
    if (!entries) return [];
    const q = query.trim().toLowerCase();
    const list = entries.map((e, i) => [e, i] as const);
    return (q ? list.filter(([e]) => e.toLowerCase().includes(q)) : list).slice(0, 300);
  }, [entries, query]);

  const winnersSet = useMemo(() => new Map((d.picks ?? []).map((p, i) => [p, i])), [d.picks]);
  const url = typeof window !== 'undefined' ? window.location.href : '';
  const due = new Date(d.drawAt).getTime() <= Date.now();

  return (
    <section className="section-tight">
      <div className="container">
        <div className="row row-between" style={{ marginBottom: 20 }}>
          <div style={{ minWidth: 0 }}>
            <span className="eyebrow">{t.nav.draws}</span>
            <h1 className="h2" style={{ margin: '10px 0 4px' }}>
              {d.title}
            </h1>
            <div className="muted small">
              {d.organizer && (
                <>
                  {t.common.by} <b>{d.organizer}</b> ·{' '}
                </>
              )}
              {fmt(t.draws.entriesCount, { n: d.entryCount.toLocaleString() })} · {t.draws.created} {fmtTime(d.createdAt, locale, { dateStyle: 'medium', timeStyle: 'short' })}
            </div>
          </div>
          <span className={`chip ${d.status === 'completed' ? 'chip-ok' : 'chip-gold'}`}>{d.status === 'completed' ? t.draws.completed : t.draws.scheduled}</span>
        </div>
        {d.description && <p className="lead" style={{ marginTop: -4 }}>{d.description}</p>}

        <div className="split">
          <div className="stack">
            {d.status === 'scheduled' ? (
              <div className="card card-ornate center">
                <img src="/art/page-draws.webp" alt="" width={1200} height={800} style={{ maxWidth: 380, margin: '0 auto', maskImage: 'radial-gradient(ellipse 70% 70% at 50% 50%, #000 50%, transparent 78%)' }} />
                <div className="muted" style={{ marginBottom: 8 }}>
                  {due ? fmt(t.draws.waitingBeacon, { round: d.beaconRound }) : t.draws.countdown}
                </div>
                {!due && <Countdown to={d.drawAt} />}
                <p className="small dim" style={{ marginTop: 12 }}>
                  {fmtTime(d.drawAt, locale)} · {t.draws.beaconRound} #{d.beaconRound}
                </p>
              </div>
            ) : (
              <div className="card card-ornate">
                <div className="row" style={{ marginBottom: 16 }}>
                  <Trophy color="var(--gold-2)" />
                  <h3 className="h3" style={{ margin: 0 }}>
                    {d.mode === 'winners' ? t.draws.winnersTitle : d.mode === 'order' ? t.draws.orderTitle : t.draws.groupsTitle}
                  </h3>
                </div>
                {d.mode === 'groups' ? (
                  <div className="grid grid-2">
                    {Array.from({ length: d.pick }, (_, g) => (
                      <div key={g} className="card card-flat">
                        <div className="label" style={{ marginBottom: 8 }}>
                          {t.results.group} {g + 1}
                        </div>
                        <div className="stack stack-sm">
                          {d.picks!
                            .map((p, pos) => [p, pos] as const)
                            .filter(([, pos]) => groupOf(pos, d.pick) === g)
                            .map(([p]) => (
                              <span key={p} className="small">
                                {nameOf(p)}
                              </span>
                            ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="stack stack-sm anim-pop">
                    {d.picks!.slice(0, 500).map((p, i) => (
                      <div key={i} className="row" style={{ flexWrap: 'nowrap' }}>
                        <Ball n={i + 1} size="sm" gold={i < 3} />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: i < 3 ? 18 : 15, overflow: 'hidden', textOverflow: 'ellipsis' }}>{nameOf(p)}</div>
                          {entries && <div className="tiny dim">{label(p)}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {entries && (
              <div className="card">
                <div className="row row-between">
                  <h3 className="h3" style={{ margin: 0 }}>
                    {t.draws.entries}
                  </h3>
                  <span className="chip chip-dim">{entries.length.toLocaleString()}</span>
                </div>
                <input className="input" style={{ marginTop: 12 }} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.draws.search} />
                <div style={{ maxHeight: 360, overflowY: 'auto', marginTop: 8 }}>
                  {filtered.map(([e, i]) => (
                    <div key={i} className="row row-between small" style={{ padding: '6px 4px', borderBottom: '1px solid rgba(154,168,199,.08)', flexWrap: 'nowrap' }}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        <span className="idx">#{i + 1}</span> {e}
                      </span>
                      {winnersSet.has(i) && d.mode === 'winners' && <span className="chip chip-gold">{t.results.winner} {winnersSet.get(i)! + 1}</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <aside className="stack sticky-side">
            <div className="card">
              <h3 className="h3">{t.draws.verifyTitle}</h3>
              <div className="stack small" style={{ marginTop: 8 }}>
                <p className="muted" style={{ margin: 0 }}>
                  {fmt(t.draws.verify1, { time: fmtTime(d.createdAt, locale), hash: d.entriesHash.slice(0, 12) + '...' })}
                </p>
                <p style={{ margin: 0 }}>
                  {fmt(t.draws.leadTime, { lead: duration(new Date(d.drawAt).getTime() - new Date(d.createdAt).getTime(), t.draws.units) })}
                </p>
                <p className="muted" style={{ margin: 0 }}>
                  {fmt(t.draws.verify2, { round: d.beaconRound, time: fmtTime(d.drawAt, locale) })}
                </p>
                <p className="muted" style={{ margin: 0 }}>
                  {fmt(d.version === 2 ? t.draws.verify3 : t.draws.verify3Legacy, { id: d.id, hash: d.entriesHash.slice(0, 8) + '...' })}
                </p>
                {d.version === 2 && entries && (
                  <p className="muted" style={{ margin: 0 }}>
                    {t.draws.sortedNote}
                  </p>
                )}
              </div>
              <div className="field" style={{ marginTop: 12 }}>
                <label>{t.draws.entriesHash}</label>
                <HashBox value={d.entriesHash} />
              </div>
              {d.beaconOutput && (
                <div className="field" style={{ marginTop: 12 }}>
                  <label>
                    <Link href={`/beacon/${d.beaconRound}`}>
                      {t.draws.beaconRound} #{d.beaconRound}
                    </Link>
                  </label>
                  <HashBox value={d.beaconOutput} />
                </div>
              )}
              {d.status === 'completed' && (
                <div className="stack stack-sm" style={{ marginTop: 16 }}>
                  <button className="btn btn-primary" onClick={recompute} disabled={check === 'running'}>
                    <RefreshCw /> {t.draws.verify4}
                  </button>
                  {check && check !== 'running' && (
                    <CheckItem state={check.ok ? 'ok' : 'bad'} title={check.ok ? t.draws.recomputeOk : t.draws.recomputeBad} />
                  )}
                  <a className="btn btn-ghost btn-sm" href={`/v/${drawProofToken(d, d.beaconOutput!, d.beaconRound)}`} target="_blank" rel="noopener">
                    <Eye /> {t.draws.openProof}
                  </a>
                </div>
              )}
            </div>
            <div className="card card-flat">
              <div className="label" style={{ marginBottom: 8 }}>
                {t.draws.share}
              </div>
              <div className="hash-box">
                <span className="hash">{url}</span>
                <CopyButton text={url} />
              </div>
              <div style={{ marginTop: 12 }}>{url && <QR value={url} />}</div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
