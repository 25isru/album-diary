// Puts the members' email hashes into firestore.rules.
// Members come from ROTATION_MEMBERS in .env.local ("a@gmail.com,b@gmail.com"),
// plus the local emulator's two test accounts (left out with --prod). Only hashes are written, never the addresses.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const env = existsSync('.env.local') ? readFileSync('.env.local', 'utf8') : '';
const line = env.split(/\r?\n/).find((l) => l.startsWith('ROTATION_MEMBERS='));
const emails = (line ? line.slice('ROTATION_MEMBERS='.length) : '')
  .split(',')
  .map((s) => s.split('=')[0].trim().toLowerCase())
  .filter(Boolean);
const prod = process.argv.includes('--prod');
const test = prod ? [] : ['alex@rotation.test', 'deandra@rotation.test'];
if (prod && emails.length < 2) throw new Error('ROTATION_MEMBERS in .env.local needs both addresses');
const hashes = [...new Set([...emails, ...test])].map((e) => createHash('sha256').update(e).digest('hex'));

const rules = readFileSync('firestore.rules', 'utf8');
const next = rules.replace(
  /(\/\/ members:start)[\s\S]*?(\n[ \t]*\/\/ members:end)/,
  `$1\n${hashes.map((h) => `        '${h}'`).join(',\n')}$2`
);
if (next === rules && !rules.includes('members:start')) throw new Error('firestore.rules has no members:start / members:end markers');
writeFileSync('firestore.rules', next);
console.log(`firestore.rules: ${emails.length} member${emails.length === 1 ? '' : 's'}${test.length ? ` + ${test.length} test accounts` : ''}`);
