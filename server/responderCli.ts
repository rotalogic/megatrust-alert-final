// Gives or takes away the responder role. Run on the server, so only whoever controls it can do this:
//   npm run responder -- add nama@instansi.go.id
//   npm run responder -- remove nama@instansi.go.id
//   npm run responder -- list
// The person registers in the app first; this looks the account up by its email.
import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { createStore } from './store';

const dataDir = process.env.DATA_DIR?.trim() || path.join(path.dirname(fileURLToPath(import.meta.url)), 'data');
const [command, email] = process.argv.slice(2);

const authDb = new Database(path.join(dataDir, 'auth.db'), { readonly: true, fileMustExist: true });
const store = createStore(path.join(dataDir, 'megatrust.db'));

const find = (address: string) =>
  authDb.prepare('SELECT id, email FROM user WHERE lower(email) = lower(?)').get(address) as { id: string; email: string } | undefined;

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

if (command === 'list') {
  const ids = store.listResponderIds();
  if (!ids.length) console.log('Belum ada responder.');
  for (const id of ids) {
    const row = authDb.prepare('SELECT email FROM user WHERE id = ?').get(id) as { email: string } | undefined;
    console.log(row?.email ?? `(akun ${id} sudah tidak ada)`);
  }
} else if (command === 'add' || command === 'remove') {
  if (!email) fail(`Pemakaian: npm run responder -- ${command} <email>`);
  const user = find(email);
  if (!user) fail(`Tidak ada akun dengan email ${email}. Minta orangnya mendaftar di aplikasi dulu.`);
  if (command === 'add') {
    store.addResponder(user.id, Date.now());
    console.log(`${user.email} sekarang responder.`);
  } else {
    console.log(store.removeResponder(user.id) ? `${user.email} bukan lagi responder.` : `${user.email} memang bukan responder.`);
  }
} else {
  fail('Perintah: add <email> | remove <email> | list');
}
