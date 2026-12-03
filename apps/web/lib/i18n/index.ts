import { en, type Dict } from './en';
import { fa } from './fa';

export type Locale = 'en' | 'fa';
export const LOCALES: Locale[] = ['en', 'fa'];
export const dicts: Record<Locale, Dict> = { en, fa };
export type { Dict };

/** Replace {name} placeholders. */
export function fmt(s: string, vars: Record<string, string | number>): string {
  return s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}
