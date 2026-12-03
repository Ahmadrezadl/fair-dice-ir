import type { Metadata } from 'next';
import { decodeToken, logCount } from 'fairdice-ir';
import { getDict } from '@/lib/locale';
import { ProofReport } from '@/components/ProofReport';

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  const { t } = await getDict();
  try {
    const p = decodeToken(token);
    const title = `${t.common.verified}: ${p.g ?? 'FairDice'} · ${logCount(p.o)} ${t.common.draws}`;
    return { title, description: t.verify.check1Body, robots: { index: false }, openGraph: { title, images: ['/og.jpg'] } };
  } catch {
    return { title: t.verify.title, robots: { index: false } };
  }
}

export default async function ProofPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { t } = await getDict();
  return (
    <section className="section-tight">
      <div className="container">
        <div className="row" style={{ marginBottom: 20 }}>
          <span className="eyebrow">{t.verify.reportTitle}</span>
        </div>
        <ProofReport token={decodeURIComponent(token)} />
      </div>
    </section>
  );
}
