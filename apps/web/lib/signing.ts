import 'server-only';
import { createPrivateKey, sign, type KeyObject } from 'node:crypto';
import { db, type Queryable } from './db';

let cached: { key: KeyObject; pub: string } | null = null;

async function load(r: Queryable = db()) {
  if (!cached) {
    const { rows } = await r.query<{ key: string; value: string }>("SELECT key, value FROM kv WHERE key IN ('signing_key', 'signing_pub')");
    const m = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    if (!m.signing_key) throw new Error('signing key missing; run npm run migrate');
    cached = { key: createPrivateKey({ key: Buffer.from(m.signing_key, 'base64'), format: 'der', type: 'pkcs8' }), pub: m.signing_pub };
  }
  return cached;
}

/** Ed25519 signature (hex) over the UTF-8 message. Pass the transaction's client when inside one. */
export async function signText(message: string, r?: Queryable): Promise<string> {
  const { key } = await load(r);
  return sign(null, Buffer.from(message, 'utf8'), key).toString('hex');
}

export async function publicKeyHex(): Promise<string> {
  return (await load()).pub;
}
