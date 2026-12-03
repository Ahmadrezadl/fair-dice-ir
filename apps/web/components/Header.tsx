'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Languages, Menu, X } from 'lucide-react';
import { setLocale, useI18n } from './I18n';

export function Header() {
  const { t, locale } = useI18n();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const links = [
    ['/roll', t.nav.roll],
    ['/rooms', t.nav.rooms],
    ['/draws', t.nav.draws],
    ['/verify', t.nav.verify],
    ['/beacon', t.nav.beacon],
    ['/docs', t.nav.docs],
  ] as const;
  const active = (href: string) => path === href || path.startsWith(href + '/') || (href === '/rooms' && path.startsWith('/r/')) || (href === '/draws' && path.startsWith('/d/')) || (href === '/verify' && path.startsWith('/v/'));
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="brand" aria-label="FairDice home">
          <img src="/art/logo-mark.webp" alt="" width={38} height={38} />
          <span>
            FairDice<span className="tld">.ir</span>
          </span>
        </Link>
        <nav className="nav" aria-label="Main">
          {links.map(([href, label]) => (
            <Link key={href} href={href} className={active(href) ? 'active' : ''}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          <button className="btn btn-quiet" onClick={() => setLocale(locale === 'fa' ? 'en' : 'fa')} aria-label="Switch language">
            <Languages size={18} /> {t.nav.switchLang}
          </button>
          <Link href="/docs" className="btn btn-ghost btn-sm btn-cta">
            SDK
          </Link>
          <button className="btn btn-quiet menu-btn" onClick={() => setOpen(!open)} aria-label={t.nav.menu} aria-expanded={open}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
      <nav className={`mobile-nav ${open ? 'open' : ''}`} aria-label="Mobile">
        {links.map(([href, label]) => (
          <Link key={href} href={href} onClick={() => setOpen(false)}>
            {label}
          </Link>
        ))}
        <Link href="/how-it-works" onClick={() => setOpen(false)}>
          {t.nav.how}
        </Link>
      </nav>
    </header>
  );
}
