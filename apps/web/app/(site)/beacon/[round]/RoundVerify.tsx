'use client';
import { useEffect, useState } from 'react';
import { fromHex, sha256, toHex, utf8 } from 'fairdice-ir';
import { fmt, fmtTime, useI18n } from '@/components/I18n';
import { HashBox } from '@/components/Copy';
import { CheckItem, type SealState } from '@/components/Seal';
import type { BeaconRound } from '@/lib/beacon';

const H = (s: string) => toHex(sha256(utf8(s)));
// WebCrypto wants ArrayBuffer-backed views; copy to satisfy TS 5.7+ typing.
const buf = (u: Uint8Array): Uint8Array<ArrayBuffer> => new Uint8Array(u);

interface ChainInfo {
  id: number;
  announcedAt: string;
  status: 'ok' | 'late' | 'overlap' | 'unknown';
}

export function RoundVerify({
  round: r,
  prevChainValue,
  anchor,
  publicKey,
  chain,
}: {
  round: BeaconRound;
  prevChainValue: string | null;
  anchor: string | null;
  publicKey: string;
  chain: ChainInfo | null;
}) {
  const { t, locale } = useI18n();
  const [drand, setDrand] = useState<SealState>('pending');
  const [sig, setSig] = useState<SealState>('pending');

  const outputOk = H(`fairdice-beacon-v1|${r.round}|${r.chainValue}|${r.drandRandomness || 'none'}`) === r.output;
  const linkTarget = prevChainValue ?? anchor;
  const chainOk = linkTarget ? H(r.chainValue) === linkTarget : null;

  useEffect(() => {
    if (r.drandRound && r.drandRandomness) {
      fetch(`https://api.drand.sh/public/${r.drandRound}`)
        .then((x) => x.json())
        .then((j) => setDrand(j.randomness === r.drandRandomness ? 'ok' : 'bad'))
        .catch(() => setDrand('pending'));
    }
    (async () => {
      try {
        const key = await crypto.subtle.importKey('raw', buf(fromHex(publicKey)), { name: 'Ed25519' }, false, ['verify']);
        const ok = await crypto.subtle.verify({ name: 'Ed25519' }, key, buf(fromHex(r.signature)), buf(utf8(`fairdice-beacon-v1|${r.round}|${r.output}`)));
        setSig(ok ? 'ok' : 'bad');
      } catch {
        setSig('pending');
      }
    })();
  }, [r, publicKey]);

  return (
    <div className="stack">
      <div className="card card-ornate">
        <p className="muted small">{fmtTime(r.time, locale)}</p>
        <div className="field">
          <label>{t.beacon.output}</label>
          <HashBox value={r.output} />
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
        <div className="field" style={{ marginTop: 12 }}>
          <label>{t.beacon.signature}</label>
          <HashBox value={r.signature} />
        </div>
      </div>
      <div className="card">
        <h3 className="h3">{t.verify.allChecks}</h3>
        <div className="checks">
          <CheckItem state={outputOk ? 'ok' : 'bad'} title={t.beacon.checkOutput}>
            <span className="mono tiny ltr">{t.beacon.formula}</span>
          </CheckItem>
          {chainOk !== null && (
            <CheckItem state={chainOk ? 'ok' : 'bad'} title={t.beacon.checkChain}>
              {anchor && !prevChainValue ? `SHA-256(chainValue) = ${t.beacon.anchor}` : t.beacon.checkChainOk}
            </CheckItem>
          )}
          {chain && (
            <CheckItem state={chain.status === 'ok' ? 'ok' : 'bad'} title={t.beacon.checkAnnounced}>
              {chain.status === 'ok'
                ? fmt(t.beacon.checkAnnouncedOk, { id: chain.id, time: fmtTime(chain.announcedAt, locale) })
                : chain.status === 'overlap'
                  ? t.beacon.checkAnnouncedOverlap
                  : fmt(t.beacon.checkAnnouncedLate, { id: chain.id, time: fmtTime(chain.announcedAt, locale) })}
            </CheckItem>
          )}
          {r.drandRound ? (
            <CheckItem state={drand} title={t.beacon.checkDrand}>
              {drand === 'ok' ? t.beacon.checkDrandOk : `api.drand.sh/public/${r.drandRound}`}
            </CheckItem>
          ) : (
            <CheckItem state="bad" title={t.beacon.checkDrand}>
              {t.beacon.noDrand}
            </CheckItem>
          )}
          <CheckItem state={sig} title={t.beacon.checkSig}>
            {sig === 'ok' ? t.beacon.checkSigOk : 'Ed25519'}
          </CheckItem>
        </div>
        <div className="btn-row" style={{ marginTop: 16 }}>
          <a className="btn btn-ghost btn-sm" href={`/beacon/${r.round - 1}`}>
            #{r.round - 1}
          </a>
          <a className="btn btn-ghost btn-sm" href={`/beacon/${r.round + 1}`}>
            #{r.round + 1}
          </a>
          <a className="btn btn-quiet btn-sm" href={`/api/beacon/${r.round}`}>
            JSON
          </a>
        </div>
      </div>
    </div>
  );
}
