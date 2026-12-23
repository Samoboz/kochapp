import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { promisify } from 'node:util';
import { estimate, isForgotten, isReplaced } from '../public/haltbar.js';

const derive = promisify(scrypt);
const COST = { N: 2 ** 16, r: 8, p: 2, maxmem: 2 ** 27 };
const DAY = 24 * 60 * 60 * 1000;
export const SESSION_DAYS = 90;
const MAX_PURCHASES = 3000;
const MAX_LEARNED = 5000;
const MAX_SAVED = 1000;
const MAX_LINES = 1000;
const MAX_STOCK = 3000;
const NO_FOOD = 'Kein Lebensmittel';

const SCHEMA = `
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    key TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    password TEXT NOT NULL,
    created INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    hash TEXT PRIMARY KEY,
    user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    seen INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS purchases (
    user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    shop TEXT,
    date TEXT NOT NULL,
    total INTEGER,
    items TEXT NOT NULL,
    created INTEGER NOT NULL,
    PRIMARY KEY (user, id)
  );
  CREATE TABLE IF NOT EXISTS learned (
    user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    key TEXT NOT NULL,
    name TEXT,
    PRIMARY KEY (user, key)
  );
  CREATE TABLE IF NOT EXISTS saved (
    user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recipe TEXT NOT NULL,
    created INTEGER NOT NULL,
    PRIMARY KEY (user, recipe)
  );
  CREATE TABLE IF NOT EXISTS lines (
    user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    line TEXT NOT NULL,
    gone INTEGER NOT NULL,
    at INTEGER NOT NULL,
    PRIMARY KEY (user, id)
  );
  CREATE TABLE IF NOT EXISTS stock (
    user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    entry TEXT NOT NULL,
    PRIMARY KEY (user, id)
  );
`;

let waiting = Promise.resolve();
const inTurn = (work) => {
  const result = waiting.then(work);
  waiting = result.catch(() => {});
  return result;
};

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await inTurn(() => derive(password.normalize('NFKC'), salt, 32, COST));
  return `${salt.toString('base64url')}.${key.toString('base64url')}`;
}

async function matches(password, stored) {
  const [salt, key] = stored.split('.').map((part) => Buffer.from(part, 'base64url'));
  return timingSafeEqual(await inTurn(() => derive(password.normalize('NFKC'), salt, 32, COST)), key);
}

const NOBODY = `${randomBytes(16).toString('base64url')}.${randomBytes(32).toString('base64url')}`;
const digest = (token) => createHash('sha256').update(token).digest('hex');
export const nameKey = (name) => name.normalize('NFKC').toLowerCase();

export function openAccounts(file) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(SCHEMA);
  const sql = (text) => db.prepare(text);
  const q = {
    findUser: sql('SELECT * FROM users WHERE key = ?'),
    addUser: sql('INSERT INTO users (key, name, password, created) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING'),
    setPassword: sql('UPDATE users SET password = ? WHERE id = ?'),
    dropUser: sql('DELETE FROM users WHERE id = ?'),
    addSession: sql('INSERT INTO sessions (hash, user, seen) VALUES (?, ?, ?)'),
    findSession: sql('SELECT sessions.hash, sessions.seen, users.* FROM sessions JOIN users ON users.id = sessions.user WHERE sessions.hash = ? AND sessions.seen > ?'),
    touchSession: sql('UPDATE sessions SET seen = ? WHERE hash = ?'),
    dropSession: sql('DELETE FROM sessions WHERE hash = ?'),
    dropOthers: sql('DELETE FROM sessions WHERE user = ? AND hash <> ?'),
    countOthers: sql('SELECT count(*) AS count FROM sessions WHERE user = ? AND hash <> ? AND seen > ?'),
    dropOld: sql('DELETE FROM sessions WHERE seen <= ?'),
    purchases: sql('SELECT id, shop, date, total, items FROM purchases WHERE user = ? ORDER BY date DESC, created DESC'),
    countPurchases: sql('SELECT count(*) AS count FROM purchases WHERE user = ?'),
    addPurchase: sql('INSERT INTO purchases (user, id, shop, date, total, items, created) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING'),
    dropPurchase: sql('DELETE FROM purchases WHERE user = ? AND id = ?'),
    learned: sql('SELECT key, name FROM learned WHERE user = ?'),
    countLearned: sql('SELECT count(*) AS count FROM learned WHERE user = ?'),
    learn: sql('INSERT INTO learned (user, key, name) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET name = excluded.name'),
    saved: sql('SELECT recipe FROM saved WHERE user = ? ORDER BY created DESC, rowid DESC'),
    countSaved: sql('SELECT count(*) AS count FROM saved WHERE user = ?'),
    keep: sql('INSERT INTO saved (user, recipe, created) VALUES (?, ?, ?) ON CONFLICT DO NOTHING'),
    unkeep: sql('DELETE FROM saved WHERE user = ? AND recipe = ?'),
    lines: sql('SELECT line FROM lines WHERE user = ? AND gone = 0'),
    countLines: sql('SELECT count(*) AS count FROM lines WHERE user = ? AND gone = 0'),
    write: sql('INSERT INTO lines (user, id, line, gone, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET line = excluded.line, gone = excluded.gone, at = excluded.at WHERE excluded.at >= lines.at'),
    dropGone: sql('DELETE FROM lines WHERE gone = 1 AND at < ?'),
    stock: sql('SELECT entry FROM stock WHERE user = ? ORDER BY rowid'),
    countStock: sql('SELECT count(*) AS count FROM stock WHERE user = ?'),
    putStock: sql('INSERT INTO stock (user, id, entry) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET entry = excluded.entry'),
    dropStock: sql('DELETE FROM stock WHERE user = ? AND id = ?'),
  };
  const oldest = () => Date.now() - SESSION_DAYS * DAY;
  q.dropOld.run(oldest());
  q.dropGone.run(oldest());

  const together = (work) => {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  };

  const putStock = (user, entries) => {
    for (const entry of entries) q.putStock.run(user.id, entry.id, JSON.stringify(entry));
    if (q.countStock.get(user.id).count > MAX_STOCK) throw new RangeError('stock full');
  };

  const readStock = (user) => q.stock.all(user.id).map(({ entry }) => JSON.parse(entry));

  function stockUp(user, { id, date, items }) {
    const foods = new Map();
    items.forEach(({ label, name, group, count }, place) => {
      if (group === NO_FOOD) return;
      const same = foods.get(name);
      const until = estimate(name, group, date, label);
      if (same) Object.assign(same, { count: Math.min(99, same.count + count), until: until && same.until ? [until, same.until].sort()[0] : same.until });
      else foods.set(name, { id: `${id}-${place}`, name, group, count, until, sure: false, frozen: false, bought: date, purchase: id });
    });
    const fresh = [...foods.values()].filter((entry) => !isForgotten(entry));
    for (const old of readStock(user)) if (fresh.some((entry) => isReplaced(old, entry))) q.dropStock.run(user.id, old.id);
    putStock(user, fresh);
  }

  const stock = (user) => {
    const entries = readStock(user);
    const old = entries.filter((entry) => isForgotten(entry));
    old.forEach(({ id }) => q.dropStock.run(user.id, id));
    return old.length ? entries.filter((entry) => !old.includes(entry)) : entries;
  };

  return {
    async create(name, password) {
      if (q.findUser.get(nameKey(name))) return null;
      const added = q.addUser.run(nameKey(name), name, await hashPassword(password), Date.now());
      return added.changes ? q.findUser.get(nameKey(name)) : null;
    },
    async check(name, password) {
      const user = q.findUser.get(nameKey(name));
      const right = await matches(password, user?.password ?? NOBODY);
      return user && right ? user : null;
    },
    async setPassword(user, password, keep = '') {
      const hash = await hashPassword(password);
      together(() => {
        q.setPassword.run(hash, user.id);
        q.dropOthers.run(user.id, keep);
      });
    },
    find: (name) => q.findUser.get(nameKey(name)) ?? null,
    remove: (user) => q.dropUser.run(user.id),
    startSession(user) {
      const token = randomBytes(32).toString('base64url');
      q.dropOld.run(oldest());
      q.addSession.run(digest(token), user.id, Date.now());
      return token;
    },
    readSession(token) {
      const user = q.findSession.get(digest(token), oldest());
      if (!user) return null;
      const renewed = Date.now() - user.seen > DAY;
      if (renewed) q.touchSession.run(Date.now(), user.hash);
      return { ...user, renewed };
    },
    endSession: (user) => q.dropSession.run(user.hash),
    endOthers: (user) => q.dropOthers.run(user.id, user.hash),
    everything: (user) => ({
      user: { name: user.name, since: user.created, others: q.countOthers.get(user.id, user.hash, oldest()).count },
      purchases: q.purchases.all(user.id).map((entry) => ({ ...entry, items: JSON.parse(entry.items) })),
      learned: Object.fromEntries(q.learned.all(user.id).map(({ key, name }) => [key, name])),
      saved: q.saved.all(user.id).map(({ recipe }) => recipe),
      list: q.lines.all(user.id).map(({ line }) => JSON.parse(line)),
      stock: stock(user),
    }),
    save: (user, purchases, learned) =>
      together(() => {
        if (q.countPurchases.get(user.id).count + purchases.length > MAX_PURCHASES) return false;
        if (q.countLearned.get(user.id).count + learned.length > MAX_LEARNED) return false;
        for (const purchase of purchases) {
          const { id, shop, date, total, items } = purchase;
          if (q.addPurchase.run(user.id, id, shop, date, total, JSON.stringify(items), Date.now()).changes) stockUp(user, purchase);
        }
        for (const [key, name] of learned) q.learn.run(user.id, key, name);
        return true;
      }),
    dropPurchase: (user, id) =>
      together(() => {
        for (const entry of readStock(user)) if (entry.purchase === id && !entry.sure && !entry.frozen) q.dropStock.run(user.id, entry.id);
        return q.dropPurchase.run(user.id, id).changes > 0;
      }),
    stock,
    putStock: (user, entries) => together(() => putStock(user, entries)),
    dropStock: (user, id) => q.dropStock.run(user.id, id),
    saved: (user) => q.saved.all(user.id).map(({ recipe }) => recipe),
    keep: (user, recipe) => q.countSaved.get(user.id).count < MAX_SAVED && Boolean(q.keep.run(user.id, recipe, Date.now())),
    unkeep: (user, recipe) => q.unkeep.run(user.id, recipe),
    write: (user, lines) =>
      together(() => {
        for (const line of lines) q.write.run(user.id, line.id, JSON.stringify(line), Number(line.gone), line.at);
        if (q.countLines.get(user.id).count > MAX_LINES) throw new RangeError('list full');
      }),
    close: () => db.close(),
  };
}
