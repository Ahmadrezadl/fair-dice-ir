'use client';
import type { DealResult, Item, OpCode, OpParams } from 'fairdice-ir';
import { useI18n } from './I18n';

const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

type Size = 'xs' | 'sm' | 'md' | 'lg' | undefined;

export function Die({ value, sides = 6, size, double }: { value: number; sides?: number; size?: Size; double?: boolean }) {
  const cls = size ? ` die-${size}` : '';
  if (sides === 6 && value >= 1 && value <= 6) {
    return (
      <div className={`die${cls}${double ? ' double' : ''}`} role="img" aria-label={`die ${value}`}>
        {Array.from({ length: 9 }, (_, i) => (
          <span key={i} className={PIPS[value].includes(i) ? 'pip' : ''} />
        ))}
      </div>
    );
  }
  return (
    <div className={`die-num${cls}`} role="img" aria-label={`d${sides}: ${value}`}>
      {value}
    </div>
  );
}

const SUIT: Record<string, [string, boolean]> = { S: ['\u2660\uFE0E', false], H: ['\u2665\uFE0E', true], D: ['\u2666\uFE0E', true], C: ['\u2663\uFE0E', false] };

export function PlayingCard({ code, size }: { code: string; size?: 'xs' | 'sm' | 'lg' }) {
  const { t } = useI18n();
  const cls = size ? ` pcard-${size}` : '';
  if (code === 'XR' || code === 'XB') {
    return (
      <div className={`pcard joker${cls}${code === 'XR' ? ' red' : ''}`} title={code}>
        <span className="su">{t.results.joker}</span>
      </div>
    );
  }
  const rank = code.slice(0, -1) === 'T' ? '10' : code.slice(0, -1);
  const [sym, red] = SUIT[code.slice(-1)] ?? ['?', false];
  return (
    <div className={`pcard${cls}${red ? ' red' : ''}`} title={code}>
      <span className="r">{rank}</span>
      <span className="su">{sym}</span>
    </div>
  );
}

export function Ball({ n, size, gold }: { n: number | string; size?: 'sm' | 'lg'; gold?: boolean }) {
  return (
    <div className={`ball${size ? ` ball-${size}` : ''}${gold ? ' gold' : ''}`}>
      <span>{n}</span>
    </div>
  );
}

export function Coin({ side, size }: { side: string; size?: 'sm' | 'lg' }) {
  const { t } = useI18n();
  return <div className={`coin${size ? ` coin-${size}` : ''}`}>{side === 'H' ? t.results.heads : t.results.tails}</div>;
}

export function Domino({ code }: { code: string }) {
  const [a, b] = code.split('-');
  return (
    <div className="domino" title={code}>
      <span className="half">{a}</span>
      <span className="half">{b}</span>
    </div>
  );
}

const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export function RouletteNum({ n, big }: { n: number | string; big?: boolean }) {
  const color = n === 0 || n === '00' ? 'green' : RED.has(Number(n)) ? 'red' : 'black';
  return (
    <div className={`rnum ${color}`} style={big ? ({ '--s': '84px' } as React.CSSProperties) : undefined}>
      {n}
    </div>
  );
}

function ItemView({ item, size }: { item: Item; size?: 'xs' | 'sm' | 'lg' }) {
  if (typeof item === 'number') return <span className="numchip">{item}</span>;
  if (/^\d+-\d+$/.test(item)) return <Domino code={item} />;
  return <PlayingCard code={item} size={size} />;
}

/** Renders the result of any FairDice op. */
export function ResultView({
  code,
  params,
  result,
  big,
  labels,
  animate,
}: {
  code: OpCode | string;
  params: OpParams;
  result: unknown;
  big?: boolean;
  labels?: string[] | null;
  animate?: boolean;
}) {
  const { t } = useI18n();
  const anim = animate ? ' anim-roll' : '';
  switch (code) {
    case 'd': {
      const r = result as number[];
      const sides = params[0] as number;
      const isDouble = r.length === 2 && r[0] === r[1];
      const size: Size = big ? (r.length > 3 ? 'md' : 'lg') : r.length > 6 ? 'xs' : 'sm';
      return (
        <div className="row" style={{ gap: big ? 18 : 8, justifyContent: big ? 'center' : undefined }}>
          <div className={`results${anim}`} style={{ gap: big ? 16 : 6 }}>
            {r.map((v, i) => (
              <Die key={i} value={v} sides={sides} size={size} double={isDouble && sides === 6 && !!big} />
            ))}
          </div>
          {r.length > 1 && (
            <span className={big ? 'chip chip-gold' : 'tiny dim'}>
              {isDouble && sides === 6 && r.length === 2 ? t.results.doubles : `${t.results.total} ${r.reduce((a, b) => a + b, 0)}`}
            </span>
          )}
        </div>
      );
    }
    case 'c':
      return (
        <div className={`results${anim}`} style={{ justifyContent: big ? 'center' : undefined }}>
          {(result as string[]).map((s, i) => (
            <Coin key={i} side={s} size={big ? 'lg' : 'sm'} />
          ))}
        </div>
      );
    case 'i':
    case 'f':
      return (
        <div className={`results${anim}`} style={{ justifyContent: big ? 'center' : undefined }}>
          {(result as number[]).map((v, i) => (
            <span key={i} className="numchip" style={big ? { fontSize: 34, height: 72, minWidth: 96, borderRadius: 18 } : undefined}>
              {code === 'f' ? v.toFixed(8) : v}
            </span>
          ))}
        </div>
      );
    case 's': {
      const r = result as Item[];
      return (
        <div className={`results${big ? ' anim-pop' : ''}`} style={{ gap: 6 }}>
          {r.map((it, i) => (
            <ItemView key={i} item={it} size={big ? 'sm' : 'xs'} />
          ))}
        </div>
      );
    }
    case 'dl': {
      const r = result as DealResult;
      return (
        <div className="stack stack-sm">
          {r.hands.map((h, i) => (
            <div key={i} className="hand">
              <span className="hand-label">
                {t.results.hand} {i + 1}
              </span>
              <div className="results" style={{ gap: 5 }}>
                {h.map((it, j) => (
                  <ItemView key={j} item={it} size={big ? 'sm' : 'xs'} />
                ))}
              </div>
            </div>
          ))}
          {r.rest.length > 0 && (
            <div className="hand">
              <span className="hand-label">
                {t.results.rest} ({r.rest.length})
              </span>
              <div className="results" style={{ gap: 5 }}>
                {r.rest.map((it, j) => (
                  <ItemView key={j} item={it} size="xs" />
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }
    case 'p': {
      const r = result as number[];
      if (labels) {
        return (
          <div className={`results${anim}`} style={{ justifyContent: big ? 'center' : undefined }}>
            {r.map((idx, i) => (
              <span key={i} className="chip chip-gold" style={big ? { fontSize: 22, padding: '10px 20px' } : undefined}>
                {labels[idx - (params[2] as number)] ?? idx}
              </span>
            ))}
          </div>
        );
      }
      if (r.length > 60) {
        return (
          <div className="results" style={{ gap: 5 }}>
            {r.map((v, i) => (
              <span key={i} className="numchip" style={{ minWidth: 36, height: 28, fontSize: 12 }}>
                {v}
              </span>
            ))}
          </div>
        );
      }
      return (
        <div className={`results${big ? ' anim-pop' : ''}`} style={{ justifyContent: big ? 'center' : undefined }}>
          {r.map((v, i) => (
            <Ball key={i} n={v} size={big ? 'lg' : 'sm'} gold={i % 3 === 2} />
          ))}
        </div>
      );
    }
    case 'w':
      return (
        <div className={`results${anim}`}>
          {(result as number[]).map((v, i) => (
            <span key={i} className="chip chip-gold" style={big ? { fontSize: 20, padding: '10px 18px' } : undefined}>
              {labels?.[v] ?? `#${v + 1}`}
            </span>
          ))}
        </div>
      );
    case 'r':
      return (
        <div className={`results${anim}`} style={{ justifyContent: big ? 'center' : undefined }}>
          {(result as (number | string)[]).map((v, i) => (
            <RouletteNum key={i} n={v} big={big} />
          ))}
        </div>
      );
    case 'b':
      return <span className="hash">{String(result)}</span>;
    default:
      return <span className="hash">{JSON.stringify(result)}</span>;
  }
}
