'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Stamp } from 'lucide-react';
import { commitmentOf } from 'fairdice-ir';
import { fmtTime, useI18n } from '@/components/I18n';
import { HashBox } from '@/components/Copy';
import { CheckItem } from '@/components/Seal';

interface Receipt {
  hash: string;
  label: string | null;
  registeredAt: string;
  signature: string;
}

export function CommitView({ hash, label, initialReceipt }: { hash: string | null; label: string | null; initialReceipt: Receipt | null }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [receipt, setReceipt] = useState(initialReceipt);
  const [seed, setSeed] = useState('');
  const [newHash, setNewHash] = useState('');
  const [newLabel, setNewLabel] = useState(label ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const register = async (h: string, l: string) => {
    setBusy(true);
    setError('');
    try {
      const r = await fetch('/api/commitments', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ hash: h, label: l || undefined }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      if (h === hash) setReceipt(j);
      else router.push(`/c/${h}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!hash) {
    const h = newHash.trim().toLowerCase();
    const isSeed = /^[0-9a-f]{64}$/.test(h);
    return (
      <form
        className="card card-ornate"
        onSubmit={(e) => {
          e.preventDefault();
          if (isSeed) register(h, newLabel);
        }}
      >
        <p className="muted">{t.commit.registerBody}</p>
        <div className="stack">
          <div className="field">
            <label>{t.common.commitment}</label>
            <input className="input mono" value={newHash} onChange={(e) => setNewHash(e.target.value)} placeholder="SHA-256, 64 hex" />
          </div>
          <div className="field">
            <label>
              {t.commit.label} <span className="dim">({t.common.optional})</span>
            </label>
            <input className="input" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder="Backgammon · match #1842" maxLength={80} />
          </div>
          {error && <div className="error-box">{error}</div>}
          <button className="btn btn-gold" disabled={!isSeed || busy}>
            <Stamp /> {t.commit.registerBtn}
          </button>
        </div>
      </form>
    );
  }

  const s = seed.trim().toLowerCase();
  return (
    <div className="stack">
      <div className="card card-ornate">
        <div className="field">
          <label>{t.common.commitment}</label>
          <HashBox value={hash} />
        </div>
        {(receipt?.label || label) && (
          <p className="muted small" style={{ marginTop: 12 }}>
            {t.commit.label}: <b>{receipt?.label || label}</b>
          </p>
        )}
        <div style={{ marginTop: 16 }}>
          {receipt ? (
            <CheckItem state="ok" title={t.commit.registered}>
              <b className="ltr">{fmtTime(receipt.registeredAt, locale)}</b>
              <div className="tiny dim" style={{ marginTop: 6 }}>
                {t.commit.signature}: <span className="hash tiny">{receipt.signature.slice(0, 48)}...</span>
              </div>
            </CheckItem>
          ) : (
            <CheckItem state="pending" title={t.commit.notRegistered}>
              {t.commit.registerBody}
              <div style={{ marginTop: 10 }}>
                <button className="btn btn-gold btn-sm" onClick={() => register(hash, label ?? '')} disabled={busy}>
                  <Stamp /> {t.commit.registerBtn}
                </button>
              </div>
            </CheckItem>
          )}
        </div>
        {error && <div className="error-box" style={{ marginTop: 12 }}>{error}</div>}
      </div>
      <div className="card">
        <h3 className="h3">{t.commit.what}</h3>
        <p className="muted">{t.commit.whatBody}</p>
        <div className="field" style={{ marginTop: 12 }}>
          <label>{t.commit.checkSeed}</label>
          <input className="input mono" value={seed} onChange={(e) => setSeed(e.target.value)} placeholder={t.common.serverSeed} />
          {s.length > 0 && (/^[0-9a-f]{64}$/.test(s) && commitmentOf(s) === hash ? <div className="ok-box">{t.commit.seedMatches}</div> : <div className="error-box">{t.commit.seedNoMatch}</div>)}
        </div>
      </div>
    </div>
  );
}
