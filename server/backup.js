'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync, backup } = require('node:sqlite');
async function run() {
  const dir = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
  const destination = process.env.BACKUP_DIR || path.join(dir, 'backups');
  fs.mkdirSync(destination, { recursive: true, mode: 0o700 });
  const file = path.join(
    destination,
    'globalreklam-' + new Date().toISOString().replaceAll(':', '-') + '.sqlite',
  );
  const db = new DatabaseSync(path.join(dir, 'globalreklam.sqlite'), { readOnly: true });
  try {
    await backup(db, file);
  } finally {
    db.close();
  }
  const copy = new DatabaseSync(file, { readOnly: true });
  try {
    if (copy.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') throw Error('Backup failed');
    console.log(file);
  } finally {
    copy.close();
  }
}
run().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
