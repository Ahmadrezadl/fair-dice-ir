'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Eye, RotateCcw, Sparkles } from 'lucide-react';
import { FairDice, describeOp, type Draw, type OpCode, type OpParams, type ProofV1 } from 'fairdice-ir';
import { useI18n } from '@/components/I18n';
import { ResultView } from '@/components/Results';
import { CopyButton, HashBox } from '@/components/Copy';
import { QR } from '@/components/QR';
import { ROLLER_PRESETS, type RollerPreset } from '@/lib/rollerPresets';

const STORE = 'fairdice-roller-v1';

interface Saved {
  state: ProofV1;
  labels: Record<number, string[]>;
}

export function Roller({ initial }: { initial: string }) {
  const { t } = useI18n();
  const fdRef = useRef<FairDice | null>(null);
  const [, force] = useState(0);
  const rerender = () => force((x) => x + 1);
  const [presetId, setPresetId] = useState(ROLLER_PRESETS.some((p) => p.id === initial) ? initial : 'backgammon');
  const [diceCount, setDiceCount] = useState(3);
  const [diceSides, setDiceSides] = useState(6);
  const [min, setMin] = useState(1);
  const [max, setMax] = useState(100);
  const [names, setNames] = useState('');
  const [clientSeed, setClientSeed] = useState('');
  const [labels, setLabels] = useState<Record<number, string[]>>({});
  const [revealed, setRevealed] = useState<{ url: string; token: string } | null>(null);
  const [error, setError] = useState('');
  const [rollKey, setRollKey] = useState(0);

  const preset = ROLLER_PRESETS.find((p) => p.id === presetId) as RollerPreset;

  const newSession = () => {
    const fd = new FairDice({ game: 'FairDice roller' });
    fdRef.current = fd;
    setClientSeed(fd.clientSeed);
    setLabels({});
    setRevealed(null);
    localStorage.removeItem(STORE);
    rerender();
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE);
      if (raw) {
        const saved = JSON.parse(raw) as Saved;
        const fd = FairDice.restore(saved.state, { keepHistory: true });
        fdRef.current = fd;
        setClientSeed(fd.clientSeed);
        setLabels(saved.labels || {});
        rerender();
        return;
      }
    } catch {
      /* corrupted storage: start fresh */
    }
    newSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fd = fdRef.current;

  const resolveOp = (): { op: [OpCode, OpParams]; labels?: string[] } | { error: string } => {
    switch (preset.kind) {
      case 'op':
        return { op: preset.op!, labels: preset.labels };
      case 'customDice':
        return { op: ['d', [Math.max(2, diceSides), Math.max(1, Math.min(50, diceCount))]] };
      case 'number':
        return min <= max ? { op: ['i', [min, max, 1]] } : { error: 'min > max' };
      case 'pick': {
        const list = names.split('\n').map((s) => s.trim()).filter(Boolean);
        if (list.length < 2) return { error: t.roll.items };
        return { op: ['p', [list.length, 1, 0]], labels: list };
      }
    }
  };

  const roll = () => {
    if (!fd || fd.revealed) return;
    setError('');
    const r = resolveOp();
    if ('error' in r) return setError(r.error);
    try {
      if (fd.count === 0 && clientSeed !== fd.clientSeed) fd.setClientSeed(clientSeed.trim() || fd.clientSeed);
      const nonce = fd.nonce;
      fd.draw(r.op[0], r.op[1]);
      const nextLabels = r.labels ? { ...labels, [nonce]: r.labels } : labels;
      setLabels(nextLabels);
      localStorage.setItem(STORE, JSON.stringify({ state: fd.state(), labels: nextLabels } satisfies Saved));
      setRollKey((k) => k + 1);
      rerender();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const reveal = () => {
    if (!fd || fd.count === 0) return;
    const r = fd.reveal();
    setRevealed({ url: r.url, token: r.token });
    localStorage.removeItem(STORE);
  };

  const history: Draw[] = useMemo(() => (fd ? [...fd.history].reverse() : []), [fd, rollKey, revealed]); // eslint-disable-line react-hooks/exhaustive-deps
  const latest = history[0];

  return (
    <>
      <section className="page-hero">
        <div className="container page-hero-grid">
          <div>
            <span className="eyebrow">{t.common.free}</span>
            <h1 className="h2" style={{ marginTop: 14 }}>
              {t.roll.title}
            </h1>
            <p className="lead">{t.roll.subtitle}</p>
          </div>
          <div className="page-hero-art">
            <img src="/art/page-roller.webp" alt="" width={1200} height={800} />
          </div>
        </div>
      </section>

      <section className="section-tight" style={{ paddingTop: 8 }}>
        <div className="container split">
          <div className="stack">
            <div className="card">
              <h3 className="h3">{t.roll.choose}</h3>
              <div className="tiles tiles-compact" style={{ marginTop: 16 }}>
                {ROLLER_PRESETS.map((p) => (
                  <button key={p.id} className={`tile${p.id === presetId ? ' selected' : ''}`} onClick={() => setPresetId(p.id)} type="button">
                    <div className="arch">
                      <img src={`/art/${p.icon}.webp`} alt="" width={90} height={90} />
                    </div>
                    <span className="name">{(t.presets as Record<string, string>)[p.id] ?? p.id}</span>
                  </button>
                ))}
              </div>

              {preset.kind === 'customDice' && (
                <div className="grid grid-2" style={{ marginTop: 20 }}>
                  <div className="field">
                    <label>{t.roll.count}</label>
                    <input className="input" type="number" min={1} max={50} value={diceCount} onChange={(e) => setDiceCount(Number(e.target.value))} />
                  </div>
                  <div className="field">
                    <label>{t.roll.sides}</label>
                    <input className="input" type="number" min={2} max={1000000} value={diceSides} onChange={(e) => setDiceSides(Number(e.target.value))} />
                  </div>
                </div>
              )}
              {preset.kind === 'number' && (
                <div className="grid grid-2" style={{ marginTop: 20 }}>
                  <div className="field">
                    <label>{t.roll.min}</label>
                    <input className="input" type="number" value={min} onChange={(e) => setMin(Number(e.target.value))} />
                  </div>
                  <div className="field">
                    <label>{t.roll.max}</label>
                    <input className="input" type="number" value={max} onChange={(e) => setMax(Number(e.target.value))} />
                  </div>
                </div>
              )}
              {preset.kind === 'pick' && (
                <div className="field" style={{ marginTop: 20 }}>
                  <label>{t.roll.items}</label>
                  <textarea className="textarea" value={names} onChange={(e) => setNames(e.target.value)} placeholder={'Sara\nReza\nMina\nAli'} />
                </div>
              )}

              <div className="big-result" style={{ marginTop: 20 }} key={rollKey}>
                {latest ? (
                  <ResultView code={latest.code} params={latest.params} result={latest.result} big animate labels={labels[latest.nonce]} />
                ) : (
                  <div className="empty">
                    <img src="/art/empty-table.webp" alt="" width={140} height={140} />
                    <span>{t.roll.empty}</span>
                  </div>
                )}
              </div>
              {latest && (
                <p className="tiny dim center" style={{ marginTop: 8 }}>
                  {describeOp(latest.code, latest.params)} · {t.common.nonce} {latest.nonce}
                </p>
              )}
              {error && <div className="error-box" style={{ marginTop: 12 }}>{error}</div>}
              <div className="btn-row" style={{ marginTop: 16 }}>
                <button className="btn btn-primary btn-lg" style={{ flex: 1 }} onClick={roll} disabled={!fd || !!revealed}>
                  <Sparkles /> {fd && fd.count > 0 ? t.roll.rollAgain : t.roll.rollBtn}
                </button>
              </div>
            </div>

            <div className="card">
              <h3 className="h3">{t.roll.history}</h3>
              {history.length === 0 ? (
                <p className="muted">{t.roll.empty}</p>
              ) : (
                <div className="log">
                  {history.slice(0, 100).map((d) => (
                    <div key={d.nonce} className="log-item">
                      <div className="stack stack-sm" style={{ minWidth: 0 }}>
                        <span className="log-meta">
                          <span className="idx">#{d.nonce}</span> · {describeOp(d.code, d.params)}
                        </span>
                        <ResultView code={d.code} params={d.params} result={d.result} labels={labels[d.nonce]} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <aside className="stack sticky-side">
            {revealed ? (
              <div className="card card-gold">
                <h3 className="h3">{t.roll.revealedTitle}</h3>
                <p className="muted small">{t.roll.revealedBody}</p>
                <div className="hash-box" style={{ marginTop: 12 }}>
                  <span className="hash" style={{ maxHeight: 90, overflow: 'hidden' }}>
                    {revealed.url}
                  </span>
                  <CopyButton text={revealed.url} />
                </div>
                <div className="row" style={{ marginTop: 16, alignItems: 'flex-start' }}>
                  <QR value={revealed.url} />
                  <div className="stack stack-sm" style={{ flex: 1 }}>
                    <a className="btn btn-primary btn-sm" href={revealed.url} target="_blank" rel="noopener">
                      <Eye /> {t.common.open}
                    </a>
                    <button className="btn btn-ghost btn-sm" onClick={newSession}>
                      <RotateCcw /> {t.roll.newSession}
                    </button>
                  </div>
                </div>
              </div>
            ) : null}

            <div className="card">
              <h3 className="h3">{t.roll.seeds}</h3>
              {fd && (
                <div className="stack" style={{ marginTop: 12 }}>
                  <div className="field">
                    <label>{t.common.commitment}</label>
                    <HashBox value={fd.commitment} />
                  </div>
                  <div className="field">
                    <label>{t.common.serverSeed}</label>
                    <HashBox value={revealed ? fd.serverSeed : '•'.repeat(32)} muted={!revealed} />
                    <span className="hint">{t.roll.serverSeedNote}</span>
                  </div>
                  <div className="field">
                    <label>{t.common.clientSeed}</label>
                    <input className="input mono" value={clientSeed} disabled={fd.count > 0} onChange={(e) => setClientSeed(e.target.value.slice(0, 256))} />
                    <span className="hint">{fd.count > 0 ? t.roll.lockedSeed : t.roll.clientSeedNote}</span>
                  </div>
                  <div className="row row-between small">
                    <span className="muted">{t.common.nonce}</span>
                    <span className="mono">{fd.nonce}</span>
                  </div>
                  {!revealed && (
                    <button className="btn btn-gold" onClick={reveal} disabled={fd.count === 0}>
                      <Eye /> {t.roll.revealBtn}
                    </button>
                  )}
                  {!revealed && fd.count > 0 && (
                    <button className="btn btn-quiet btn-sm" onClick={newSession}>
                      <RotateCcw /> {t.roll.newSession}
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="callout turq small">
              {t.roll.note}{' '}
              <Link href="/rooms" style={{ fontWeight: 600 }}>
                {t.roll.openRoom}
              </Link>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
