'use strict';
const fs = require('node:fs');
const path = require('node:path');
const origin = process.env.NODE_ORIGIN;
if (
  !origin ||
  !/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(origin) ||
  new URL(origin).origin !== origin ||
  origin === process.env.URL
) {
  throw new Error('NODE_ORIGIN must be the separate HTTPS Node origin without a trailing slash.');
}
const out = path.join(__dirname, '..', '.netlify-public');
fs.mkdirSync(out, { recursive: true });
const redirects = fs.readFileSync(path.join(__dirname, '..', '_redirects'), 'utf8');
fs.writeFileSync(path.join(out, '_redirects'), redirects.replace('__NODE_ORIGIN__', origin));
fs.copyFileSync(path.join(__dirname, '..', '_headers'), path.join(out, '_headers'));
