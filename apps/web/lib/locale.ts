import 'server-only';
import { cookies, headers } from 'next/headers';
import { dicts, type Locale } from './i18n';

/** Locale from the `lang` cookie, else from Accept-Language (Persian speakers get fa). */
export async function getLocale(): Promise<Locale> {
  const c = (await cookies()).get('lang')?.value;
  if (c === 'fa' || c === 'en') return c;
  const al = (await headers()).get('accept-language') || '';
  return /^\s*fa\b/i.test(al) || /(^|,)\s*fa(-IR)?\b/i.test(al.split(',')[0] ?? '') ? 'fa' : 'en';
}

export async function getDict() {
  const locale = await getLocale();
  return { locale, t: dicts[locale] };
}
