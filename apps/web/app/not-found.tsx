import Link from 'next/link';
import { getDict } from '@/lib/locale';

import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';

async function Inner() {
  const { t } = await getDict();
  return (
    <section className="section">
      <div className="container container-narrow center">
        <img src="/art/page-404.webp" alt="" width={320} height={320} style={{ margin: '0 auto', width: 320, borderRadius: 32, maskImage: 'radial-gradient(circle, #000 45%, transparent 72%)' }} />
        <h1 className="h2">{t.notFound.title}</h1>
        <p className="lead">{t.notFound.body}</p>
        <Link href="/" className="btn btn-primary btn-lg">
          {t.notFound.home}
        </Link>
      </div>
    </section>
  );
}

export default function NotFound() {
  return (
    <>
      <Header />
      <main>
        <Inner />
      </main>
      <Footer />
    </>
  );
}
