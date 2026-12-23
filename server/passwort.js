import { randomInt } from 'node:crypto';
import { DATA } from '../server.js';
import { openAccounts } from './konten.js';

const name = process.argv.slice(2).join(' ').trim();
const accounts = openAccounts(DATA);
const user = name ? accounts.find(name) : null;
if (!user) {
  console.log(name ? `Ein Konto mit dem Namen „${name}“ gibt es nicht.` : 'So geht es: npm run passwort -- Name');
  process.exitCode = 1;
} else {
  const signs = 'abcdefghjkmnpqrstuvwxyz23456789';
  const password = Array.from({ length: 3 }, () => Array.from({ length: 4 }, () => signs[randomInt(signs.length)]).join('')).join('-');
  await accounts.setPassword(user, password);
  console.log(`Neues Passwort für ${user.name}: ${password}`);
  console.log('Alle Geräte sind abgemeldet. Ändere das Passwort nach dem Anmelden unter „Konto“.');
}
accounts.close();
