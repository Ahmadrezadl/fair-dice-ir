'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { commitmentOf, computeDraw, extractToken, type OpCode, type OpParams } from 'fairdice-ir';
import { useI18n } from '@/components/I18n';
import { ResultView } from '@/components/Results';
import { HashBox } from '@/components/Copy';

const TYPES: [OpCode, string, string][] = [
  ['d', 'Dice [sides, count]', '[6, 2]'],
  ['c', 'Coin [count]', '[1]'],
  ['i', 'Integers [min, max, count]', '[1, 100, 1]'],
  ['f', 'Floats [count]', '[1]'],
  ['s', 'Shuffle [deck]', '["std52"]'],
  ['dl', 'Deal [deck, hands, perHand]', '["std52", 4, 13]'],
  ['p', 'Pick [n, k, offset]', '[49, 6, 1]'],
  ['w', 'Weighted [weights, count]', '[[60, 30, 9, 1], 1]'],
  ['r', 'Roulette [variant, count]', '["eu", 1]'],
  ['b', 'Bytes [length]', '[32]'],
];

export function VerifyForms() {
  const { t } = useI18n();
  const router = useRouter();
  const [input, setInput] = useState('');
  const [server, setServer] = useState('');
  const [client, setClient] = useState('');
  const [nonce, setNonce] = useState(0);
  const [code, setCode] = useState<OpCode>('d');
  const [params, setParams] = useState('[6, 2]');
  const [out, setOut] = useState<{ result?: unknown; params?: OpParams; commitment?: string; error?: string } | null>(null);

  useEffect(() => {
    const h = window.location.hash.slice(1);
    if (h.length > 20) router.replace(`/v/${h}`);
  }, [router]);

  const go = (e: React.FormEvent) => {
    e.preventDefault();
    const tok = extractToken(input);
    if (tok) router.push(`/v/${tok}`);
  };
  const compute = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const p = JSON.parse(params) as OpParams;
      const s = server.trim().toLowerCase();
      setOut({ result: computeDraw(s, client, nonce, code, p), params: p, commitment: commitmentOf(s) });
    } catch (err) {
      setOut({ error: (err as Error).message });
    }
  };

  return (
    <div className="stack" style={{ gap: 24 }}>
      <form className="card card-ornate" onSubmit={go}>
        <div className="field">
          <label htmlFor="tok">{t.verify.paste}</label>
          <div className="row" style={{ flexWrap: 'nowrap' }}>
            <input id="tok" className="input mono" value={input} onChange={(e) => setInput(e.target.value)} placeholder={t.verify.placeholder} />
            <button className="btn btn-primary" type="submit">
              <ShieldCheck /> {t.verify.verifyBtn}
            </button>
          </div>
        </div>
      </form>

      <form className="card" onSubmit={compute}>
        <h3 className="h3">{t.verify.manualTitle}</h3>
        <p className="muted small">{t.verify.manualSub}</p>
        <div className="grid grid-2">
          <div className="field">
            <label>{t.common.serverSeed}</label>
            <input className="input mono" value={server} onChange={(e) => setServer(e.target.value)} placeholder="64 hex" required />
          </div>
          <div className="field">
            <label>{t.common.clientSeed}</label>
            <input className="input mono" value={client} onChange={(e) => setClient(e.target.value)} required />
          </div>
          <div className="field">
            <label>{t.common.nonce}</label>
            <input className="input mono" type="number" min={0} value={nonce} onChange={(e) => setNonce(Number(e.target.value))} />
          </div>
          <div className="field">
            <label>{t.verify.drawType}</label>
            <select
              className="select"
              value={code}
              onChange={(e) => {
                const c = e.target.value as OpCode;
                setCode(c);
                setParams(TYPES.find((x) => x[0] === c)![2]);
              }}
            >
              {TYPES.map(([c, label]) => (
                <option key={c} value={c}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>{t.verify.params}</label>
            <input className="input mono" value={params} onChange={(e) => setParams(e.target.value)} />
          </div>
        </div>
        <div className="btn-row" style={{ marginTop: 16 }}>
          <button className="btn btn-gold" type="submit">
            {t.verify.compute}
          </button>
        </div>
        {out?.error && <div className="error-box" style={{ marginTop: 16 }}>{out.error}</div>}
        {out && !out.error && (
          <div className="stack" style={{ marginTop: 20 }}>
            <div className="big-result">
              <ResultView code={code} params={out.params!} result={out.result} big animate />
            </div>
            <div className="field">
              <label>{t.common.commitment}</label>
              <HashBox value={out.commitment!} />
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
