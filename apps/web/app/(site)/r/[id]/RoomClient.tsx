'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Eye, Sparkles, Users } from 'lucide-react';
import { describeOp, type OpParams } from 'fairdice-ir';
import { fmt, fmtTime, useI18n } from '@/components/I18n';
import { ResultView } from '@/components/Results';
import { CopyButton, HashBox } from '@/components/Copy';
import { QR } from '@/components/QR';

interface Epoch {
  epoch: number;
  commitment: string;
  clientSeed: string | null;
  nextNonce: number;
  startedAt: string;
  beaconRound: number | null;
  sealed: boolean;
  readyAt: string | null;
  revealedAt: string | null;
  token: string | null;
}
interface Ev {
  id: number;
  epoch: number;
  kind: 'roll' | 'reveal';
  actor: string;
  nonce: number | null;
  code: string | null;
  params: OpParams | null;
  result: unknown;
  labels: string[] | null;
  time: string;
}
interface Room {
  id: string;
  name: string;
  preset: string;
  epoch: number;
  epochs: Epoch[];
  events: Ev[];
}

const QUICK = ['backgammon', 'd6', 'yatzy', 'd20', 'd100', 'coin'];

function SecondsLeft({ to }: { to: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(i);
  }, []);
  return <>{Math.max(0, Math.ceil((new Date(to).getTime() - now) / 1000))}</>;
}

export function RoomClient({ id }: { id: string }) {
  const { t, locale } = useI18n();
  const [room, setRoom] = useState<Room | null>(null);
  const [events, setEvents] = useState<Ev[]>([]);
  const [missing, setMissing] = useState(false);
  const [online, setOnline] = useState(true);
  const [name, setName] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [custom, setCustom] = useState({ count: 2, sides: 6 });
  const [pickNames, setPickNames] = useState('');
  const lastId = useRef(0);

  useEffect(() => {
    const n = localStorage.getItem('fairdice-name') || '';
    setName(n);
    setNameInput(n);
  }, []);

  const poll = useCallback(async () => {
    try {
      const r = await fetch(`/api/rooms/${id}?after=${lastId.current}`, { cache: 'no-store' });
      if (r.status === 404) return setMissing(true);
      const j = (await r.json()) as Room;
      setRoom(j);
      if (j.events.length) {
        lastId.current = j.events[j.events.length - 1].id;
        setEvents((prev) => {
          const seen = new Set(prev.map((e) => e.id));
          return [...prev, ...j.events.filter((e) => !seen.has(e.id))].slice(-500);
        });
      }
      setOnline(true);
    } catch {
      setOnline(false);
    }
  }, [id]);

  useEffect(() => {
    poll();
    let timer: ReturnType<typeof setTimeout>;
    const loop = () => {
      timer = setTimeout(async () => {
        await poll();
        loop();
      }, document.hidden ? 5000 : 1200);
    };
    loop();
    return () => clearTimeout(timer);
  }, [poll]);

  const saveName = (e: React.FormEvent) => {
    e.preventDefault();
    const n = nameInput.trim().slice(0, 32);
    if (!n) return;
    localStorage.setItem('fairdice-name', n);
    setName(n);
  };

  const send = async (body: object) => {
    if (!name) return setError(t.rooms.yourName);
    setBusy(true);
    setError('');
    try {
      const r = await fetch(`/api/rooms/${id}/roll`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ actor: name, ...body }) });
      const j = await r.json();
      if (r.status === 409 && j.sealing) return void (await poll());
      if (!r.ok) throw new Error(j.error);
      await poll();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const reveal = async () => {
    if (!confirm(t.rooms.revealConfirm)) return;
    setBusy(true);
    try {
      await fetch(`/api/rooms/${id}/reveal`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ actor: name || 'Player' }) });
      await poll();
    } finally {
      setBusy(false);
    }
  };

  if (missing) {
    return (
      <section className="section">
        <div className="container container-narrow center">
          <img src="/art/page-404.webp" alt="" width={260} height={260} style={{ margin: '0 auto', width: 260 }} />
          <h1 className="h2">{t.rooms.notFound}</h1>
          <Link href="/rooms" className="btn btn-primary">
            {t.rooms.createBtn}
          </Link>
        </div>
      </section>
    );
  }

  const current = room?.epochs.find((e) => e.epoch === room.epoch);
  const sealing = !!current && !current.sealed;
  const locked = busy || !room || !name || sealing;
  const latestRoll = [...events].reverse().find((e) => e.kind === 'roll');
  const actors = Array.from(new Set(events.filter((e) => e.kind === 'roll').map((e) => e.actor))).slice(-12);
  const invite = typeof window !== 'undefined' ? `${window.location.origin}/r/${id}` : `/r/${id}`;
  const presetName = (p: string) => (t.presets as Record<string, string>)[p] ?? p;

  return (
    <section className="section-tight">
      <div className="container">
        <div className="row row-between" style={{ marginBottom: 20 }}>
          <div>
            <span className="eyebrow">{t.nav.rooms}</span>
            <h1 className="h2" style={{ margin: '10px 0 0' }}>
              {room?.name ?? '...'}
            </h1>
          </div>
          <span className={`chip ${online ? 'chip-ok' : 'chip-bad'}`}>
            {online && <span className="live-dot" />} {online ? t.rooms.connected : t.rooms.reconnecting}
          </span>
        </div>

        <div className="split">
          <div className="stack">
            <div className="card card-ornate">
              {!name ? (
                <form className="row" onSubmit={saveName} style={{ marginBottom: 16, flexWrap: 'nowrap' }}>
                  <input className="input" value={nameInput} onChange={(e) => setNameInput(e.target.value)} placeholder={t.rooms.yourNamePh} maxLength={32} autoFocus />
                  <button className="btn btn-primary">{t.rooms.join}</button>
                </form>
              ) : (
                <div className="row row-between small" style={{ marginBottom: 12 }}>
                  <span className="muted">
                    {t.rooms.rollAs} <b style={{ color: 'var(--text)' }}>{name}</b>
                  </span>
                  <button className="btn btn-quiet btn-sm" onClick={() => setName('')}>
                    {t.common.new}
                  </button>
                </div>
              )}

              <div className="big-result" key={latestRoll?.id ?? 0} style={{ minHeight: 190 }}>
                {latestRoll ? (
                  <div className="stack" style={{ alignItems: 'center' }}>
                    <ResultView code={latestRoll.code!} params={latestRoll.params!} result={latestRoll.result} labels={latestRoll.labels} big animate />
                    <span className="small muted">
                      <b style={{ color: 'var(--gold-2)' }}>{latestRoll.actor}</b> · {describeOp(latestRoll.code as never, latestRoll.params!)}
                    </span>
                  </div>
                ) : (
                  <div className="empty">
                    <img src="/art/empty-table.webp" alt="" width={140} height={140} />
                    <span>{t.rooms.empty}</span>
                  </div>
                )}
              </div>

              {error && <div className="error-box" style={{ marginTop: 12 }}>{error}</div>}
              {sealing && current?.readyAt && (
                <div className="warn-box" style={{ marginTop: 12 }}>
                  {fmt(t.rooms.sealing, { round: current.beaconRound ?? '' })} <span className="mono"><SecondsLeft to={current.readyAt} />s</span>
                </div>
              )}

              <button className="btn btn-primary btn-lg btn-block" style={{ marginTop: 16 }} disabled={locked} onClick={() => send({ preset: room!.preset })}>
                <Sparkles /> {t.rooms.rollBtn} · {room ? presetName(room.preset) : ''}
              </button>

              <div className="row" style={{ marginTop: 12, gap: 8 }}>
                {QUICK.filter((p) => p !== room?.preset).map((p) => (
                  <button key={p} className="btn btn-ghost btn-sm" disabled={locked} onClick={() => send({ preset: p })}>
                    {presetName(p)}
                  </button>
                ))}
              </div>

              <div className="sep" />
              <div className="grid grid-2">
                <div className="field">
                  <label>{t.presets.custom}</label>
                  <div className="row" style={{ flexWrap: 'nowrap', gap: 8 }}>
                    <input className="input" type="number" min={1} max={20} value={custom.count} onChange={(e) => setCustom({ ...custom, count: Number(e.target.value) })} aria-label={t.roll.count} />
                    <span className="muted">d</span>
                    <input className="input" type="number" min={2} max={1000} value={custom.sides} onChange={(e) => setCustom({ ...custom, sides: Number(e.target.value) })} aria-label={t.roll.sides} />
                    <button className="btn btn-ghost" disabled={locked} onClick={() => send({ dice: custom })}>
                      {t.rooms.rollBtn}
                    </button>
                  </div>
                </div>
                <div className="field">
                  <label>{t.rooms.who}</label>
                  <div className="row" style={{ flexWrap: 'nowrap', gap: 8 }}>
                    <input className="input" value={pickNames} onChange={(e) => setPickNames(e.target.value)} placeholder={actors.length ? actors.join(', ') : 'Sara, Reza'} />
                    <button
                      className="btn btn-ghost"
                      disabled={locked}
                      onClick={() => send({ pick: (pickNames || actors.join(',')).split(/[,\n،]/).map((s) => s.trim()).filter(Boolean) })}
                    >
                      <Users />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="card">
              <h3 className="h3">{t.rooms.log}</h3>
              {events.length === 0 ? (
                <p className="muted">{t.rooms.empty}</p>
              ) : (
                <div className="log">
                  {[...events].reverse().map((e) =>
                    e.kind === 'roll' ? (
                      <div key={e.id} className="log-item">
                        <div className="stack stack-sm" style={{ minWidth: 0 }}>
                          <span className="log-meta">
                            <b style={{ color: 'var(--text)' }}>{e.actor}</b> {t.rooms.rolled} <span className="ltr">{describeOp(e.code as never, e.params!)}</span>
                          </span>
                          <ResultView code={e.code!} params={e.params!} result={e.result} labels={e.labels} />
                        </div>
                        <div className="stack stack-sm" style={{ alignItems: 'flex-end', gap: 2 }}>
                          <span className="idx">
                            {fmt(t.rooms.epoch, { n: e.epoch })} · n={e.nonce}
                          </span>
                          <span className="tiny dim">{fmtTime(e.time, locale, { timeStyle: 'medium' })}</span>
                        </div>
                      </div>
                    ) : (
                      <div key={e.id} className="log-item">
                        <span className="log-meta">
                          <b style={{ color: 'var(--gold-2)' }}>{e.actor}</b> {fmt(t.rooms.revealedEvent, { n: e.epoch })}
                        </span>
                        <Link className="btn btn-ghost btn-sm" href={`/v/${(e.result as { token: string }).token}`} target="_blank">
                          <Eye /> {fmt(t.rooms.proof, { n: e.epoch })}
                        </Link>
                      </div>
                    ),
                  )}
                </div>
              )}
            </div>
          </div>

          <aside className="stack sticky-side">
            <div className="card">
              <div className="label" style={{ marginBottom: 8 }}>
                {t.rooms.invite}
              </div>
              <div className="hash-box">
                <span className="hash">{invite}</span>
                <CopyButton text={invite} />
              </div>
              <div style={{ marginTop: 12 }}>
                <QR value={invite} />
              </div>
            </div>
            {current && (
              <div className="card">
                <div className="row row-between">
                  <h3 className="h3" style={{ margin: 0 }}>
                    {fmt(t.rooms.epoch, { n: current.epoch })}
                  </h3>
                  <span className="chip chip-dim">
                    {current.nextNonce} {t.common.draws}
                  </span>
                </div>
                <div className="stack" style={{ marginTop: 12 }}>
                  <div className="field">
                    <label>{t.common.commitment}</label>
                    <HashBox value={current.commitment} />
                  </div>
                  {current.beaconRound !== null && (
                    <div className="row row-between small">
                      <span className="muted">{t.rooms.beaconRound}</span>
                      <Link href={`/beacon/${current.beaconRound}`} className="mono">
                        #{current.beaconRound}
                      </Link>
                    </div>
                  )}
                  <div className="field">
                    <label>{t.common.clientSeed}</label>
                    <HashBox value={current.clientSeed ?? t.rooms.clientSeedPending} muted={!current.clientSeed} />
                  </div>
                  <div className="field">
                    <label>{t.common.serverSeed}</label>
                    <HashBox value={t.common.hidden} muted />
                  </div>
                  <button className="btn btn-gold" onClick={reveal} disabled={busy || current.nextNonce === 0}>
                    <Eye /> {t.rooms.revealBtn}
                  </button>
                </div>
              </div>
            )}
            {room && room.epochs.filter((e) => e.token).length > 0 && (
              <div className="card card-flat">
                <div className="stack stack-sm">
                  {room.epochs
                    .filter((e) => e.token)
                    .reverse()
                    .map((e) => (
                      <Link key={e.epoch} href={`/v/${e.token}`} className="row row-between small" target="_blank">
                        <span>{fmt(t.rooms.proof, { n: e.epoch })}</span>
                        <span className="chip chip-ok">{e.nextNonce}</span>
                      </Link>
                    ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>
    </section>
  );
}
