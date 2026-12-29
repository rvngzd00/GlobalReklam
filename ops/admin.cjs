const fs = require('node:fs');
const { randomBytes, scryptSync } = require('node:crypto');
const [email, password] = fs.readFileSync(0, 'utf8').split('\n');
if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 16) throw Error('Invalid credentials');
const salt = randomBytes(16).toString('base64url');
const hash = scryptSync(password, salt, 64).toString('base64url');
const file = '/var/lib/globalreklam/runtime-secrets.json';
fs.writeFileSync(file + '.new', JSON.stringify({
  ADMIN_EMAIL: email, ADMIN_PASSWORD_HASH: `scrypt$${salt}$${hash}`
}), { mode: 0o600, flag: 'wx' });
fs.renameSync(file + '.new', file);
