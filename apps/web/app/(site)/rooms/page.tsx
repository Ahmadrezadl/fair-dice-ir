import type { Metadata } from 'next';
import { CircleCheck } from 'lucide-react';
import { getDict } from '@/lib/locale';
import { PageHero } from '@/components/Seal';
import { CreateRoom } from './CreateRoom';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDict();
  return { title: t.rooms.title, description: t.rooms.subtitle };
}

export default async function RoomsPage() {
  const { t } = await getDict();
  return (
    <>
      <PageHero eyebrow={t.common.free} title={t.rooms.title} lead={t.rooms.subtitle} art="/art/page-rooms.webp" />
      <section className="section-tight" style={{ paddingTop: 8 }}>
        <div className="container split">
          <CreateRoom />
          <div className="card">
            <h3 className="h3">{t.rooms.howTitle}</h3>
            <ul className="ticks">
              {[t.rooms.how1, t.rooms.how2, t.rooms.how3].map((x) => (
                <li key={x}>
                  <CircleCheck />
                  <span>{x}</span>
                </li>
              ))}
            </ul>
            <p className="tiny dim">{t.rooms.expires}</p>
          </div>
        </div>
      </section>
    </>
  );
}
