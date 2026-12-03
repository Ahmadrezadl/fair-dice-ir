import type { Metadata } from 'next';
import { getDict } from '@/lib/locale';
import { PageHero } from '@/components/Seal';
import { VerifyForms } from './VerifyForms';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDict();
  return { title: t.verify.title, description: t.verify.subtitle };
}

export default async function VerifyPage() {
  const { t } = await getDict();
  return (
    <>
      <PageHero eyebrow={t.nav.verify} title={t.verify.title} lead={t.verify.subtitle} art="/art/page-verify.webp" />
      <section className="section-tight" style={{ paddingTop: 8 }}>
        <div className="container">
          <VerifyForms />
        </div>
      </section>
    </>
  );
}
