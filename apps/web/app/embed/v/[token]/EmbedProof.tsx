'use client';
import { useMemo } from 'react';
import { verify } from 'fairdice-ir';
import { useI18n } from '@/components/I18n';
import { ResultView } from '@/components/Results';

export function EmbedProof({ token }: { token: string }) {
  const { t } = useI18n();
  const v = useMemo(() => {
    try {
      return verify(token);
    } catch {
      return null;
    }
  }, [token]);
  const last = v?.draws[v.draws.length - 1];
  return (
    <a
      href={`/v/${token}`}
      target="_blank"
      rel="noopener"
      className="card"
      style={{ display: 'flex', gap: 14, alignItems: 'center', padding: 16, margin: 4, color: 'var(--text)', boxShadow: 'none' }}
    >
      <img src={v ? '/art/seal-verified.webp' : '/art/seal-failed.webp'} alt="" width={64} height={64} />
      <div style={{ minWidth: 0, flex: 1 }}>
        <div className="row" style={{ gap: 8 }}>
          <strong>{v?.proof.g ?? 'FairDice'}</strong>
          <span className={`chip ${v ? 'chip-ok' : 'chip-bad'}`}>{v ? t.common.verified : t.common.failed}</span>
        </div>
        {v && (
          <>
            <div className="tiny dim" style={{ margin: '4px 0 6px' }}>
              {v.count} {t.common.draws} · <span className="mono">{v.commitment.slice(0, 16)}...</span>
            </div>
            {last && <ResultView code={last.code} params={last.params} result={last.result} />}
          </>
        )}
        <div className="tiny" style={{ color: 'var(--turq)', marginTop: 6 }}>
          {t.embed.verifiedBy}
        </div>
      </div>
    </a>
  );
}
