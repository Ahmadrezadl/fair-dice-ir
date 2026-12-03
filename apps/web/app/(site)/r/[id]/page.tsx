import type { Metadata } from 'next';
import { q } from '@/lib/db';
import { getDict } from '@/lib/locale';
import { RoomClient } from './RoomClient';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const { t } = await getDict();
  const rows = await q<{ name: string }>('SELECT name FROM rooms WHERE id = $1', [id]).catch(() => []);
  return { title: rows[0] ? `${rows[0].name} · ${t.nav.rooms}` : t.rooms.title, robots: { index: false } };
}

export default async function RoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RoomClient id={id} />;
}
