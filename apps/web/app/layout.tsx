import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/inter';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource-variable/vazirmatn';
import './globals.css';
import { I18nProvider } from '@/components/I18n';
import { getDict } from '@/lib/locale';

const SITE = process.env.PUBLIC_URL || 'https://fairdice.ir';

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getDict();
  const title = locale === 'fa' ? 'FairDice - تاس و قرعه‌کشی اثبات‌پذیر' : 'FairDice - provably fair dice, cards & lottery draws';
  return {
    metadataBase: new URL(SITE),
    title: { default: title, template: '%s | FairDice' },
    description: t.home.subtitle,
    applicationName: 'FairDice',
    openGraph: { type: 'website', siteName: 'FairDice', title, description: t.home.subtitle, images: ['/og.jpg'] },
    twitter: { card: 'summary_large_image', title, description: t.home.subtitle, images: ['/og.jpg'] },
    alternates: { canonical: '/' },
  };
}

export const viewport: Viewport = { themeColor: '#050914', colorScheme: 'dark' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, t } = await getDict();
  return (
    <html lang={locale} dir={t.dir}>
      <body>
        <I18nProvider locale={locale}>{children}</I18nProvider>
      </body>
    </html>
  );
}
