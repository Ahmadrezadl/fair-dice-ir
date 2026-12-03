import Link from 'next/link';
import { getDict } from '@/lib/locale';

export async function Footer() {
  const { t } = await getDict();
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <Link href="/" className="brand">
              <img src="/art/logo-mark.webp" alt="" width={38} height={38} />
              <span>
                FairDice<span className="tld">.ir</span>
              </span>
            </Link>
            <p className="muted small" style={{ marginTop: 14, maxWidth: 320 }}>
              {t.footer.about}
            </p>
          </div>
          <div>
            <h4>{t.footer.product}</h4>
            <Link href="/roll">{t.nav.roll}</Link>
            <Link href="/rooms">{t.nav.rooms}</Link>
            <Link href="/draws">{t.nav.draws}</Link>
            <Link href="/verify">{t.nav.verify}</Link>
            <Link href="/beacon">{t.nav.beacon}</Link>
          </div>
          <div>
            <h4>{t.footer.developers}</h4>
            <Link href="/docs">{t.nav.docs}</Link>
            <Link href="/docs#protocol">{t.footer.spec}</Link>
            <Link href="/docs#api">{t.footer.api}</Link>
            <a href="/sdk/test-vectors.json">{t.footer.vectors}</a>
            <a href="https://github.com/Ahmadrezadl/fair-dice-ir" rel="noopener">
              {t.footer.github}
            </a>
          </div>
          <div>
            <h4>FairDice</h4>
            <Link href="/how-it-works">{t.nav.how}</Link>
            <a href="/api/beacon/info">Beacon info</a>
            <a href="/api/health">Status</a>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} fairdice.ir · {t.footer.rights}</span>
          <span>{t.common.free}</span>
        </div>
      </div>
    </footer>
  );
}
