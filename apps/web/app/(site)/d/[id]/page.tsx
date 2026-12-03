import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getDraw } from '@/lib/draws';
import { getDict } from '@/lib/locale';
import { DrawView } from './DrawView';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const { t } = await getDict();
  const d = await getDraw(id, false).catch(() => null);
  if (!d) return { title: t.draws.title };
  return { title: d.title, description: `${t.nav.draws} · ${d.entryCount} · fairdice.ir`, openGraph: { title: d.title, images: ['/og.jpg'] } };
}

export default async function DrawPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = await getDraw(id, true);
  if (!d) notFound();
  return <DrawView initial={d} />;
}
