import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { q } from '@/lib/db';
import { getDict } from '@/lib/locale';
import { PageHero } from '@/components/Seal';
import { CommitView } from './CommitView';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDict();
  return { title: t.commit.title, description: t.commit.subtitle, robots: { index: false } };
}

export default async function CommitPage({ params, searchParams }: { params: Promise<{ hash: string }>; searchParams: Promise<{ g?: string }> }) {
  const { hash: raw } = await params;
  const { g } = await searchParams;
  const { t } = await getDict();
  const hash = raw.toLowerCase();
  if (hash !== 'new' && !/^[0-9a-f]{64}$/.test(hash)) notFound();
  let receipt = null;
  if (hash !== 'new') {
    const rows = await q<{ hash: string; label: string | null; registered_at: Date; signature: string }>('SELECT * FROM commitments WHERE hash = $1', [hash]);
    if (rows[0]) receipt = { hash: rows[0].hash, label: rows[0].label, registeredAt: rows[0].registered_at.toISOString(), signature: rows[0].signature };
  }
  return (
    <>
      <PageHero eyebrow={t.home.svcNotary} title={t.commit.title} lead={t.commit.subtitle} art="/art/how-commit.webp" />
      <section className="section-tight" style={{ paddingTop: 8 }}>
        <div className="container container-narrow">
          <CommitView hash={hash === 'new' ? null : hash} label={g ?? null} initialReceipt={receipt} />
        </div>
      </section>
    </>
  );
}
