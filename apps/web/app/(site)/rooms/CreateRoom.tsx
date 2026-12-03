'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { DoorOpen } from 'lucide-react';
import { useI18n } from '@/components/I18n';

export const ROOM_TILES: [string, string][] = [
  ['backgammon', 'game-backgammon'],
  ['d6', 'game-ludo'],
  ['yatzy', 'game-yatzy'],
  ['d20', 'game-d20'],
  ['d100', 'game-number'],
  ['coin', 'game-coin'],
];

export function CreateRoom() {
  const { t } = useI18n();
  const router = useRouter();
  const [name, setName] = useState('');
  const [preset, setPreset] = useState('backgammon');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await fetch('/api/rooms', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: name || t.rooms.namePh, preset }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      router.push(`/r/${j.id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <form className="card card-ornate" onSubmit={create}>
      <h3 className="h3">{t.rooms.createTitle}</h3>
      <div className="stack" style={{ marginTop: 12 }}>
        <div className="field">
          <label>{t.rooms.name}</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t.rooms.namePh} maxLength={32} />
        </div>
        <div className="field">
          <label>{t.rooms.defaultRoll}</label>
          <div className="tiles tiles-compact">
            {ROOM_TILES.map(([id, icon]) => (
              <button type="button" key={id} className={`tile${preset === id ? ' selected' : ''}`} onClick={() => setPreset(id)}>
                <div className="arch">
                  <img src={`/art/${icon}.webp`} alt="" width={90} height={90} />
                </div>
                <span className="name">{(t.presets as Record<string, string>)[id]}</span>
              </button>
            ))}
          </div>
        </div>
        {error && <div className="error-box">{error}</div>}
        <button className="btn btn-primary btn-lg" disabled={busy}>
          <DoorOpen /> {t.rooms.createBtn}
        </button>
      </div>
    </form>
  );
}
