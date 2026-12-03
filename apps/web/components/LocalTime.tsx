'use client';
import { useEffect, useState } from 'react';
import { fmtTime, useI18n } from './I18n';

/** Renders a time in the visitor's own timezone (after hydration, to avoid mismatches). */
export function LocalTime({ iso, opts }: { iso: string; opts?: Intl.DateTimeFormatOptions }) {
  const { locale } = useI18n();
  const [s, setS] = useState(iso.slice(0, 16).replace('T', ' ') + ' UTC');
  useEffect(() => setS(fmtTime(iso, locale, opts ?? { dateStyle: 'medium', timeStyle: 'short' })), [iso, locale, opts]);
  return (
    <time dateTime={iso} className="ltr">
      {s}
    </time>
  );
}
