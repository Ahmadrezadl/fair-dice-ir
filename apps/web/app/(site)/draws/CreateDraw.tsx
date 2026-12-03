'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock } from 'lucide-react';
import { useI18n } from '@/components/I18n';

type Mode = 'winners' | 'order' | 'groups';

export function CreateDraw() {
  const { t } = useI18n();
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [organizer, setOrganizer] = useState('');
  const [description, setDescription] = useState('');
  const [source, setSource] = useState<'list' | 'range'>('list');
  const [entries, setEntries] = useState('');
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(1000);
  const [mode, setMode] = useState<Mode>('winners');
  const [pick, setPick] = useState(3);
  const [when, setWhen] = useState<'now' | 'later'>('now');
  const [at, setAt] = useState('');
  const [listed, setListed] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const count = source === 'list' ? entries.split('\n').filter((s) => s.trim()).length : Math.max(0, to - from + 1);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body = {
        title,
        organizer,
        description,
        mode,
        pick: mode === 'order' ? 0 : pick,
        ...(source === 'list' ? { entries } : { rangeStart: from, rangeEnd: to }),
        drawAt: when === 'later' && at ? new Date(at).toISOString() : undefined,
        listed,
      };
      const r = await fetch('/api/draws', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      router.push(`/d/${j.id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <form className="card card-ornate" onSubmit={submit}>
      <h3 className="h3">{t.draws.createTitle}</h3>
      <div className="stack" style={{ marginTop: 12 }}>
        <div className="field">
          <label>{t.draws.drawTitle}</label>
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t.draws.drawTitlePh} required maxLength={120} />
        </div>
        <div className="grid grid-2">
          <div className="field">
            <label>
              {t.draws.organizer} <span className="dim">({t.common.optional})</span>
            </label>
            <input className="input" value={organizer} onChange={(e) => setOrganizer(e.target.value)} placeholder={t.draws.organizerPh} maxLength={80} />
          </div>
          <div className="field">
            <label>
              {t.draws.description} <span className="dim">({t.common.optional})</span>
            </label>
            <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} />
          </div>
        </div>

        <div className="field">
          <label>
            {t.draws.entries} <span className="chip chip-dim">{count.toLocaleString()}</span>
          </label>
          <div className="seg">
            <button type="button" className={source === 'list' ? 'on' : ''} onClick={() => setSource('list')}>
              {t.draws.entriesList}
            </button>
            <button type="button" className={source === 'range' ? 'on' : ''} onClick={() => setSource('range')}>
              {t.draws.entriesRange}
            </button>
          </div>
          {source === 'list' ? (
            <textarea className="textarea" value={entries} onChange={(e) => setEntries(e.target.value)} placeholder={t.draws.entriesPh} rows={8} />
          ) : (
            <div className="grid grid-2">
              <input className="input" type="number" min={0} value={from} onChange={(e) => setFrom(Number(e.target.value))} aria-label={t.draws.rangeFrom} />
              <input className="input" type="number" min={0} value={to} onChange={(e) => setTo(Number(e.target.value))} aria-label={t.draws.rangeTo} />
            </div>
          )}
        </div>

        <div className="field">
          <label>{t.draws.mode}</label>
          <div className="seg">
            {(['winners', 'order', 'groups'] as Mode[]).map((m) => (
              <button type="button" key={m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>
                {m === 'winners' ? t.draws.modeWinners : m === 'order' ? t.draws.modeOrder : t.draws.modeGroups}
              </button>
            ))}
          </div>
          {mode !== 'order' && (
            <div className="row" style={{ flexWrap: 'nowrap' }}>
              <span className="muted small" style={{ whiteSpace: 'nowrap' }}>
                {mode === 'winners' ? t.draws.winners : t.draws.groups}
              </span>
              <input className="input" type="number" min={mode === 'groups' ? 2 : 1} value={pick} onChange={(e) => setPick(Number(e.target.value))} style={{ maxWidth: 140 }} />
            </div>
          )}
        </div>

        <div className="field">
          <label>{t.draws.when}</label>
          <div className="seg">
            <button type="button" className={when === 'now' ? 'on' : ''} onClick={() => setWhen('now')}>
              {t.draws.whenNow}
            </button>
            <button type="button" className={when === 'later' ? 'on' : ''} onClick={() => setWhen('later')}>
              {t.draws.whenLater}
            </button>
          </div>
          {when === 'later' && <input className="input ltr" type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} required />}
        </div>

        <label className="check">
          <input type="checkbox" checked={listed} onChange={(e) => setListed(e.target.checked)} /> {t.draws.listed}
        </label>
        <div className="callout small">{t.draws.publicNote}</div>
        {error && <div className="error-box">{error}</div>}
        <button className="btn btn-gold btn-lg" disabled={busy || count === 0 || !title}>
          <Lock /> {t.draws.createBtn}
        </button>
      </div>
    </form>
  );
}
