import { randomBytes } from 'node:crypto';

const ALPHABET = '23456789abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';

/** Short, unambiguous random id (no 0/O/1/l/I). */
export function shortId(len = 8): string {
  const bytes = randomBytes(len * 2);
  let out = '';
  for (let i = 0; out.length < len && i < bytes.length; i++) {
    const b = bytes[i];
    if (b < 256 - (256 % ALPHABET.length)) out += ALPHABET[b % ALPHABET.length];
  }
  return out.length === len ? out : shortId(len);
}

export const isShortId = (s: string) => /^[2-9a-zA-Z]{6,16}$/.test(s);
