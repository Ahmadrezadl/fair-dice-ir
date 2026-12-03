# Deploying fairdice.ir

The site runs from `/opt/fair-dice-ir` as two pm2 processes behind nginx:

| pm2 name | what | listens |
|---|---|---|
| `fairdice-web` | Next.js site and API | 127.0.0.1:3700 |
| `fairdice-beacon` | publishes one signed beacon round per minute (lottery draws complete from these rounds) | - |

Both read `apps/web/.env.local`.

## First-time setup

```sh
# 1. code
git clone https://github.com/Ahmadrezadl/fair-dice-ir.git /opt/fair-dice-ir

# 2. database (its own role and database)
PW=$(openssl rand -hex 24)
sudo -u postgres psql -c "CREATE ROLE fairdice LOGIN PASSWORD '$PW'"
sudo -u postgres psql -c "CREATE DATABASE fairdice OWNER fairdice"
cat > /opt/fair-dice-ir/apps/web/.env.local <<EOF
DATABASE_URL=postgres://fairdice:$PW@127.0.0.1:5432/fairdice
PUBLIC_URL=https://fairdice.ir
EOF
chmod 600 /opt/fair-dice-ir/apps/web/.env.local

# 3. build, migrate (creates the Ed25519 signing key), start
bash /opt/fair-dice-ir/deploy/deploy.sh

# 4. nginx + TLS
cp /opt/fair-dice-ir/deploy/nginx/fairdice.ir.conf /etc/nginx/sites-available/fairdice.ir
ln -s /etc/nginx/sites-available/fairdice.ir /etc/nginx/sites-enabled/fairdice.ir
nginx -t && systemctl reload nginx
certbot --nginx -d fairdice.ir -d www.fairdice.ir --redirect
```

## Updating

```sh
bash /opt/fair-dice-ir/deploy/deploy.sh
```

It resets the checkout to `origin/main`, runs `npm ci`, the SDK tests and the build, applies
`apps/web/worker/schema.sql` (idempotent), reloads both pm2 processes and checks `/api/health`.

## Keys and backups

- The Ed25519 signing key lives in the `kv` table (`signing_key`, `signing_pub`). Losing it does not
  break old proofs (they don't depend on it) but old beacon signatures can then only be checked against
  the published public key. Back up the database.
- The beacon hash-chain seed lives in `beacon_chains.secret_seed`. Never publish it: the chain values
  for future rounds can be derived from it.
