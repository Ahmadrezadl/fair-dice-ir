import type { Metadata } from 'next';
import { getDict } from '@/lib/locale';
import { Roller } from './Roller';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDict();
  return { title: t.roll.title, description: t.roll.subtitle };
}

export default async function RollPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { p } = await searchParams;
  return <Roller initial={p ?? 'backgammon'} />;
}
