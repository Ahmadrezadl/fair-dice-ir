import type { Metadata } from 'next';
import Link from 'next/link';
import { getDict } from '@/lib/locale';
import { listDraws } from '@/lib/draws';
import { PageHero } from '@/components/Seal';
import { CreateDraw } from './CreateDraw';
import { LocalTime } from '@/components/LocalTime';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDict();
  return { title: t.draws.title, description: t.draws.subtitle };
}

export default async function DrawsPage() {
  const { t } = await getDict();
  const draws = await listDraws(20).catch(() => []);
  return (
    <>
      <PageHero eyebrow={t.common.free} title={t.draws.title} lead={t.draws.subtitle} art="/art/page-draws.webp" />
      <section className="section-tight" style={{ paddingTop: 8 }}>
        <div className="container split">
          <CreateDraw />
          <div className="card">
            <h3 className="h3">{t.draws.recent}</h3>
            {draws.length === 0 ? (
              <div className="empty">
                <img src="/art/icon-draws.webp" alt="" width={120} height={120} />
                <span>{t.draws.noneYet}</span>
              </div>
            ) : (
              <div className="log">
                {draws.map((d) => (
                  <Link key={d.id} href={`/d/${d.id}`} className="log-item" style={{ color: 'var(--text)' }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.title}</div>
                      <div className="tiny dim">
                        {d.entryCount.toLocaleString()} · <LocalTime iso={d.drawAt} />
                      </div>
                    </div>
                    <span className={`chip ${d.status === 'completed' ? 'chip-ok' : 'chip-gold'}`}>{d.status === 'completed' ? t.draws.completed : t.draws.scheduled}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
