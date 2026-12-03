// pm2 process file for fairdice.ir
//   pm2 startOrReload ecosystem.config.cjs --update-env && pm2 save
// Both processes read apps/web/.env.local (DATABASE_URL, PUBLIC_URL).
const path = require('node:path');

const web = path.join(__dirname, 'apps', 'web');
const next = path.join(__dirname, 'node_modules', 'next', 'dist', 'bin', 'next');

module.exports = {
  apps: [
    {
      name: 'fairdice-web',
      cwd: web,
      script: next,
      args: 'start -H 127.0.0.1 -p 3700',
      env: { NODE_ENV: 'production' },
      max_memory_restart: '600M',
      kill_timeout: 5000,
      time: true,
    },
    {
      // Publishes one signed beacon round every minute. Exactly one instance.
      name: 'fairdice-beacon',
      cwd: web,
      script: 'worker/beacon.mjs',
      node_args: '--env-file=.env.local',
      instances: 1,
      exec_mode: 'fork',
      env: { NODE_ENV: 'production' },
      max_memory_restart: '200M',
      restart_delay: 5000,
      time: true,
    },
  ],
};
