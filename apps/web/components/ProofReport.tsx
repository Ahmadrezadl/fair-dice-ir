'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Download, Eye, Link2 } from 'lucide-react';
import { describeOp, parseBeaconSeed, verify, type VerifyResult } from 'fairdice';
import { fmt, fmtTime, useI18n } from './I18n';
import { ResultView } from './Results';
import { CopyButton, HashBox } from './Copy';
import { CheckItem } from './Seal';
import { CodeTabs } from './CodeTabs';
import { QR } from './QR';

interface Receipt {
  hash: string;
  registeredAt: string;
  label: string | null;
  signature: string;
}
interface BeaconRound {
  round: number;
  time: string;
  output: string;
}

function DiceStats({ v }: { v: VerifyResult }) {
  const { t } = useI18n();
  const dice = v.draws.filter((d) => d.code === 'd');
  if (dice.length < 5) return null;
  const sides = dice[0].params[0] as number;
  if (sides > 20 || dice.some((d) => d.params[0] !== sides)) return null;
  const counts = new Array(sides).fill(0) as number[];
  let total = 0;
  for (const d of dice) for (const x of d.result as number[]) {
    counts[x - 1]++;
    total++;
  }
  const expected = total / sides;
  const maxV = Math.max(...counts, expected) * 1.15;
  const pairs = dice.filter((d) => (d.result as number[]).length === 2);
  const doubles = pairs.filter((d) => (d.result as number[])[0] === (d.result as number[])[1]).length;
  const chi = counts.reduce((s, c) => s + (c - expected) ** 2 / expected, 0);
  return (
    <div className="card">
      <h3 className="h3">{t.verify.stats}</h3>
      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <div>
          <div className="small muted" style={{ marginBottom: 4 }}>
            {t.verify.distribution} (d{sides}, n = {total})
          </div>
          <div className="bars-wrap">
            <div className="bars" role="img" aria-label={`${t.verify.distribution}: ${counts.map((c, i) => `${i + 1}: ${c}`).join(', ')}`}>
              {counts.map((c, i) => (
                <div className="bar" key={i} title={`${i + 1}: ${c} (${((c / total) * 100).toFixed(1)}%) · ${t.verify.expected} ${expected.toFixed(1)}`}>
                  <div className="fill" style={{ height: `${(c / maxV) * 100}%` }} />
                </div>
              ))}
              <div className="expected" style={{ bottom: `${(expected / maxV) * 100}%` }} />
            </div>
            <div className="bar-labels">
              {counts.map((_, i) => (
                <span key={i}>{i + 1}</span>
              ))}
            </div>
          </div>
          <div className="legend">
            <span>
              <i /> {t.common.count}
            </span>
            <span>
              <i className="dash" /> {t.verify.expected} ({expected.toFixed(1)})
            </span>
            <span className="mono">χ² = {chi.toFixed(2)}</span>
          </div>
        </div>
        <div className="stack stack-sm">
          {pairs.length >= 5 && (
            <div className="row row-between">
              <span className="muted">{t.verify.doublesRate}</span>
              <span className="mono">
                {doubles} / {pairs.length} ({((doubles / pairs.length) * 100).toFixed(1)}% · {t.verify.expected} {(100 / sides).toFixed(1)}%)
              </span>
            </div>
          )}
          <div className="row row-between">
            <span className="muted">{t.results.total}</span>
            <span className="mono">{dice.reduce((s, d) => s + (d.result as number[]).reduce((a, b) => a + b, 0), 0)}</span>
          </div>
          <div className="row row-between">
            <span className="muted">{t.common.draws}</span>
            <span className="mono">{dice.length}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProofReport({ token }: { token: string }) {
  const { t, locale } = useI18n();
  const [limit, setLimit] = useState(100);
  const [receipt, setReceipt] = useState<Receipt | null | undefined>(undefined);
  const [beacon, setBeacon] = useState<BeaconRound | null | undefined>(undefined);
  const [expected, setExpected] = useState('');
  const [short, setShort] = useState('');

  const res = useMemo(() => {
    try {
      return { v: verify(token) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [token]);
  const v = res.v;
  const bseed = v ? parseBeaconSeed(v.proof.c) : null;

  useEffect(() => {
    if (!v) return;
    fetch(`/api/commitments/${v.commitment}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setReceipt)
      .catch(() => setReceipt(null));
    if (bseed) {
      fetch(`/api/beacon/${bseed.round}`)
        .then((r) => (r.ok ? r.json() : null))
        .then(setBeacon)
        .catch(() => setBeacon(null));
    }
  }, [v?.commitment]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!v) {
    return (
      <div className="card center">
        <img src="/art/seal-failed.webp" alt="" width={120} height={120} style={{ margin: '0 auto 12px', width: 120 }} />
        <h2 className="h3">{/too large/.test(res.error ?? '') ? t.verify.tooBig : t.verify.invalid}</h2>
        <p className="muted small mono">{res.error}</p>
        <Link href="/verify" className="btn btn-ghost">
          {t.nav.verify}
        </Link>
      </div>
    );
  }

  const url = typeof window !== 'undefined' ? window.location.origin + '/v/' + token : '/v/' + token;
  const beaconOk = beacon ? beacon.output === bseed?.output : false;
  const orderOk = beacon && receipt ? new Date(receipt.registeredAt) < new Date(beacon.time) : false;
  const exp = expected.trim().toLowerCase();

  const download = () => {
    const blob = new Blob([JSON.stringify({ proof: v.proof, commitment: v.commitment, draws: v.draws }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `fairdice-proof-${v.commitment.slice(0, 8)}.json`;
    a.click();
  };
  const makeShort = async () => {
    const r = await fetch('/api/proofs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }) });
    const j = await r.json();
    if (j.url) setShort(j.url);
  };

  const shortTok = token.length > 60 ? token.slice(0, 48) + '...' : token;
  const selfCheck = [
    {
      label: 'JavaScript',
      lang: 'js',
      code: `import { verify } from 'fairdice';   // or https://fairdice.ir/sdk/fairdice.mjs\n\nconst v = verify('${shortTok}');\nconsole.log(v.commitment);          // ${v.commitment.slice(0, 16)}...\nconsole.log(v.draws.map((d) => d.result));`,
    },
    {
      label: 'Python',
      lang: 'python',
      code: `import fairdice   # https://fairdice.ir/sdk/fairdice.py\n\nv = fairdice.verify("${shortTok}")\nprint(v["commitment"])             # ${v.commitment.slice(0, 16)}...\nprint([d["result"] for d in v["draws"]])`,
    },
    {
      label: 'Formula',
      lang: 'js',
      code: `commitment = SHA256("${v.proof.s.slice(0, 12)}...")            // hex text of the server seed\nbytes(nonce) = HMAC_SHA256(key = serverSeed,\n                           msg = "${v.proof.c.length > 24 ? v.proof.c.slice(0, 24) + '...' : v.proof.c}:" + nonce + ":" + block)\nint(n) = next uint32 (big-endian) x; reject x >= 2^32 - (2^32 mod n); return x mod n`,
    },
  ];

  return (
    <div className="split">
      <div className="stack">
        <div className="card card-ornate">
          <div className="row" style={{ gap: 18, alignItems: 'center' }}>
            <img src="/art/seal-verified.webp" alt="" width={84} height={84} />
            <div style={{ minWidth: 0 }}>
              <span className="chip chip-ok">{t.common.verified}</span>
              <h2 className="h3" style={{ margin: '8px 0 2px' }}>
                {v.proof.g || t.verify.reportTitle}
              </h2>
              <div className="muted small">
                {fmt(t.verify.summary, { count: v.count, from: v.firstNonce, to: v.firstNonce + v.count - 1 })}
                {v.proof.t ? ` · ${t.verify.created}: ${fmtTime(new Date(v.proof.t * 1000), locale)}` : ''}
              </div>
            </div>
          </div>
          {v.proof.m && (
            <div className="row" style={{ marginTop: 16 }}>
              <span className="tiny dim">{t.common.metadata}:</span>
              {Object.entries(v.proof.m).map(([k, val]) => (
                <span key={k} className="chip chip-dim ltr">
                  {k}: {String(val)}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h3 className="h3">{t.verify.allChecks}</h3>
          <div className="checks" style={{ marginTop: 12 }}>
            <CheckItem state="ok" title={t.verify.check1}>
              {t.verify.check1Body}
            </CheckItem>
            <CheckItem state="ok" title={t.verify.check2}>
              {t.verify.check2Body}
              <div style={{ marginTop: 8 }}>
                <HashBox value={v.commitment} />
              </div>
            </CheckItem>
            {receipt === undefined ? (
              <CheckItem state="pending" title={t.verify.check3}>
                {t.common.loading}
              </CheckItem>
            ) : receipt ? (
              <CheckItem state="ok" title={t.verify.check3}>
                {t.verify.check3Body} <b className="ltr">{fmtTime(receipt.registeredAt, locale)}</b>
                {receipt.label ? ` · ${receipt.label}` : ''}
              </CheckItem>
            ) : (
              <CheckItem state="pending" title={t.verify.check3}>
                {t.verify.check3Missing}
              </CheckItem>
            )}
            {bseed && (
              <CheckItem state={beacon === undefined ? 'pending' : beaconOk ? 'ok' : 'bad'} title={t.verify.check4}>
                {beacon === undefined
                  ? t.common.loading
                  : beaconOk
                    ? fmt(t.verify.check4Body, { round: bseed.round, time: fmtTime(beacon!.time, locale) })
                    : t.verify.check4Mismatch}
                {beaconOk && orderOk && <div style={{ marginTop: 6, color: 'var(--emerald)' }}>{t.verify.check4Order}</div>}
              </CheckItem>
            )}
          </div>
          <div className="sep" />
          <div className="field">
            <label>{t.verify.compareTitle}</label>
            <span className="hint">{t.verify.compareBody}</span>
            <input className="input mono" value={expected} onChange={(e) => setExpected(e.target.value)} placeholder={v.commitment.slice(0, 20) + '...'} />
            {exp.length >= 8 && (exp === v.commitment || (exp.length < 64 && v.commitment.startsWith(exp)) ? <div className="ok-box">{t.verify.compareOk}</div> : <div className="error-box">{t.verify.compareBad}</div>)}
          </div>
        </div>

        <DiceStats v={v} />

        <div className="card">
          <div className="row row-between">
            <h3 className="h3" style={{ margin: 0 }}>
              {t.common.results}
            </h3>
            <span className="chip chip-dim">{v.count}</span>
          </div>
          <div style={{ marginTop: 8 }}>
            {v.draws.slice(0, limit).map((d) => (
              <div key={d.index} className="draw-row">
                <div className="stack stack-sm" style={{ gap: 2 }}>
                  <span className="idx">#{d.index + 1}</span>
                  <span className="idx">n={d.nonce}</span>
                </div>
                <div className="stack stack-sm" style={{ minWidth: 0 }}>
                  <span className="tiny dim ltr" style={{ alignSelf: 'flex-start' }}>
                    {describeOp(d.code, d.params)}
                  </span>
                  <ResultView code={d.code} params={d.params} result={d.result} />
                </div>
              </div>
            ))}
          </div>
          {v.count > limit && (
            <button className="btn btn-ghost btn-block" style={{ marginTop: 12 }} onClick={() => setLimit(limit + 200)}>
              {t.common.showMore} ({v.count - limit})
            </button>
          )}
        </div>

        <div className="card">
          <h3 className="h3">{t.verify.howTo}</h3>
          <p className="muted small">{t.verify.howToBody}</p>
          <CodeTabs snippets={selfCheck} />
        </div>
      </div>

      <aside className="stack sticky-side">
        <div className="card">
          <dl className="stack" style={{ margin: 0 }}>
            <div className="field">
              <label>{t.common.serverSeed}</label>
              <HashBox value={v.proof.s} />
            </div>
            <div className="field">
              <label>{t.common.clientSeed}</label>
              <HashBox value={v.proof.c} />
            </div>
            <div className="row row-between small">
              <span className="muted">{t.common.firstNonce}</span>
              <span className="mono">{v.firstNonce}</span>
            </div>
          </dl>
        </div>
        <div className="card">
          <div className="stack stack-sm">
            <div className="hash-box">
              <span className="hash" style={{ maxHeight: 64, overflow: 'hidden' }}>
                {short || url}
              </span>
              <CopyButton text={short || url} />
            </div>
            <div className="row" style={{ alignItems: 'flex-start' }}>
              <QR value={short || url} />
              <div className="stack stack-sm" style={{ flex: 1 }}>
                {!short && (
                  <button className="btn btn-ghost btn-sm" onClick={makeShort}>
                    <Link2 /> {t.common.makeShortLink}
                  </button>
                )}
                <button className="btn btn-ghost btn-sm" onClick={download}>
                  <Download /> {t.verify.downloadJson}
                </button>
                <a className="btn btn-quiet btn-sm" href={`/c/${v.commitment}`}>
                  <Eye /> {t.common.commitmentShort}
                </a>
              </div>
            </div>
          </div>
        </div>
        <div className="card card-flat">
          <div className="label" style={{ marginBottom: 8 }}>
            {t.verify.embed}
          </div>
          <div className="hash-box">
            <span className="hash tiny">{`<iframe src="https://fairdice.ir/embed/v/${shortTok}" width="380" height="150" style="border:0"></iframe>`}</span>
            <CopyButton text={`<iframe src="https://fairdice.ir/embed/v/${token}" width="380" height="150" style="border:0;border-radius:16px" loading="lazy"></iframe>`} />
          </div>
        </div>
      </aside>
    </div>
  );
}
