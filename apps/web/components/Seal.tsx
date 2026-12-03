export type SealState = 'ok' | 'bad' | 'pending' | 'warn';

const SRC: Record<SealState, string> = { ok: '/art/seal-verified.webp', bad: '/art/seal-failed.webp', pending: '/art/seal-pending.webp', warn: '/art/seal-pending.webp' };

export function CheckItem({ state, title, children }: { state: SealState; title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className={`check-item ${state === 'pending' ? '' : state}`}>
      <img src={SRC[state]} alt={state} width={52} height={52} />
      <div style={{ minWidth: 0 }}>
        <h4>{title}</h4>
        {children && <div className="muted small">{children}</div>}
      </div>
    </div>
  );
}

export function PageHero({ eyebrow, title, lead, art, children }: { eyebrow?: string; title: string; lead?: string; art?: string; children?: React.ReactNode }) {
  return (
    <section className="page-hero">
      <div className="container page-hero-grid">
        <div>
          {eyebrow && <span className="eyebrow">{eyebrow}</span>}
          <h1 className="h2" style={{ marginTop: eyebrow ? 14 : 0 }}>
            {title}
          </h1>
          {lead && <p className="lead">{lead}</p>}
          {children}
        </div>
        {art && (
          <div className="page-hero-art">
            <img src={art} alt="" width={1200} height={800} />
          </div>
        )}
      </div>
    </section>
  );
}
