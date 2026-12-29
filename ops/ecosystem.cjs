const fs = require('node:fs');
module.exports = (port, sha) => {
  const base = '/var/lib/globalreklam';
  const secrets = JSON.parse(fs.readFileSync(base + '/runtime-secrets.json', 'utf8'));
  const cwd = '/var/www/globalreklam/releases/' + sha;
  if (!/^301[01]$/.test(port) || !/^[0-9a-f]{40}$/.test(sha) ||
      !/^scrypt\$[\w-]{22}\$[\w-]{86}$/.test(secrets.ADMIN_PASSWORD_HASH) ||
      !/^\S+@\S+\.\S+$/.test(secrets.ADMIN_EMAIL)) throw Error('Invalid runtime configuration');
  return { apps: [{
    name: 'globalreklam-' + port, cwd, script: cwd + '/backend.js',
    interpreter: '/opt/globalreklam/bin/node', exec_mode: 'fork', instances: 1,
    autorestart: true, watch: false, max_memory_restart: '115M', restart_delay: 2000,
    env: {
      NODE_ENV: 'production', HOST: '127.0.0.1', PORT: port, RELEASE_SHA: sha,
      SITE_URL: 'https://globalreklam.az', TRUST_PROXY: '1',
      DATA_DIR: base + '/data', UPLOAD_DIR: base + '/uploads',
      ADMIN_EMAIL: secrets.ADMIN_EMAIL, ADMIN_PASSWORD_HASH: secrets.ADMIN_PASSWORD_HASH
    }
  }] };
};
