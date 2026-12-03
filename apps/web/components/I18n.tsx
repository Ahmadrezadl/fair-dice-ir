'use client';
import { createContext, useContext } from 'react';
import { dicts, fmt, type Dict, type Locale } from '@/lib/i18n';

const Ctx = createContext<{ locale: Locale; t: Dict }>({ locale: 'en', t: dicts.en });

export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <Ctx.Provider value={{ locale, t: dicts[locale] }}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);
export { fmt };

export function setLocale(l: Locale) {
  document.cookie = `lang=${l}; path=/; max-age=31536000; samesite=lax`;
  window.location.reload();
}

/** Locale-aware date-time string. */
export function fmtTime(iso: string | Date, locale: Locale, opts: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'medium' }) {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  try {
    return new Intl.DateTimeFormat(locale === 'fa' ? 'fa-IR' : 'en-GB', opts).format(d);
  } catch {
    return d.toISOString();
  }
}
