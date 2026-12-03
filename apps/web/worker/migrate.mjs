// Applies schema.sql and makes sure the Ed25519 signing key exists. Safe to run on every deploy.
import pg from 'pg';
import { readFileSync } from 'node:fs';
import { generateKeyPairSync } from 'node:crypto';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
await pool.query(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));

const { rows } = await pool.query("SELECT value FROM kv WHERE key = 'signing_key'");
if (rows.length === 0) {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const priv = privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64');
  const pub = publicKey.export({ type: 'spki', format: 'der' }).subarray(-32).toString('hex');
  await pool.query("INSERT INTO kv (key, value) VALUES ('signing_key', $1), ('signing_pub', $2) ON CONFLICT DO NOTHING", [priv, pub]);
  console.log('migrate: generated Ed25519 signing key', pub);
}
console.log('migrate: schema up to date');
await pool.end();
