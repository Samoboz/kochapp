const EASY = new Set(['12345678', '123456789', '1234567890', 'passwort', 'password', 'passwort1', 'password1', 'passwort123', 'password123', 'qwertzui', 'qwertyui', 'qwertz123', '11111111', '00000000', 'kochapp1', 'hallo123', 'iloveyou']);
const UNITS = new Set(['g', 'ml', 'Stück']);

const isText = (value, max) => typeof value === 'string' && value.length > 0 && value.length <= max && !/\p{Cc}/u.test(value);
const isCents = (value) => Number.isInteger(value) && Math.abs(value) < 10_000_000;
const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const isDate = (value) => typeof value === 'string' && /^20\d\d-\d\d-\d\d$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value);

const isStockId = (value) => typeof value === 'string' && /^[\w-]{8,44}$/.test(value);

export const readName = (value) => {
  const name = typeof value === 'string' ? value.normalize('NFKC').trim().replace(/\s+/g, ' ') : '';
  return /^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._-]{1,29}$/u.test(name) ? name : null;
};

export function passwordProblem(password, name) {
  if (typeof password !== 'string' || password.length < 8) return 'Das Passwort braucht mindestens 8 Zeichen.';
  if (password.length > 200) return 'Das Passwort darf höchstens 200 Zeichen haben.';
  const low = password.toLowerCase();
  if (EASY.has(low) || new Set(low).size < 3 || low === name.toLowerCase()) return 'Dieses Passwort ist zu leicht zu erraten.';
  return null;
}

function readItem(item) {
  if (!isObject(item)) return null;
  const { label, name, group, count, size, price } = item;
  if (!isText(label, 200) || !isText(name, 60) || !isText(group, 40)) return null;
  if (!Number.isInteger(count) || count < 1 || count > 99) return null;
  if (price !== null && !isCents(price)) return null;
  if (size !== null && !(isObject(size) && Number.isFinite(size.value) && size.value > 0 && size.value < 1e6 && UNITS.has(size.unit))) return null;
  return { label, name, group, count, size: size && { value: size.value, unit: size.unit }, price };
}

function readPurchase(entry) {
  if (!isObject(entry)) return null;
  const { id, shop, date, total, items } = entry;
  if (typeof id !== 'string' || !/^[\w-]{8,40}$/.test(id) || !isDate(date)) return null;
  if (shop !== null && !isText(shop, 60)) return null;
  if (total !== null && !isCents(total)) return null;
  if (!Array.isArray(items) || !items.length || items.length > 300) return null;
  const read = items.map(readItem);
  return read.includes(null) ? null : { id, shop, date, total, items: read };
}

export const readRecipeId = (value) => (typeof value === 'string' && /^(?:kw-\d{1,9}|eigen-[a-z0-9-]{1,80})$/.test(value) ? value : null);

function readLine(line) {
  if (!isObject(line)) return null;
  const { id, text, name, count, unit, recipe, heading, portions, place, done, gone, at } = line;
  if (typeof id !== 'string' || !/^[\w-]{8,40}$/.test(id) || !isText(text, 260)) return null;
  if (name !== null && !isText(name, 60)) return null;
  if (count !== null && !(Number.isFinite(count) && count > 0 && count < 1e6)) return null;
  if (unit !== null && !isText(unit, 30)) return null;
  if (recipe !== null && !readRecipeId(recipe)) return null;
  if (heading !== null && !isText(heading, 200)) return null;
  if (portions !== null && !(Number.isInteger(portions) && portions > 0 && portions <= 200)) return null;
  if (![place, at].every((value) => Number.isSafeInteger(value) && value >= 0) || typeof done !== 'boolean' || typeof gone !== 'boolean') return null;
  return { id, text, name, count, unit, recipe, heading, portions, place, done, gone, at: Math.min(at, Date.now()) };
}

function readStockEntry(entry) {
  if (!isObject(entry)) return null;
  const { id, name, group, count, until, sure, frozen, bought, purchase } = entry;
  if (!isStockId(id) || !isText(name, 60) || !isText(group, 40)) return null;
  if (!Number.isInteger(count) || count < 1 || count > 99 || typeof sure !== 'boolean' || typeof frozen !== 'boolean') return null;
  if (!isDate(bought) || (until !== null && !isDate(until))) return null;
  if (purchase !== null && !(typeof purchase === 'string' && /^[\w-]{8,40}$/.test(purchase))) return null;
  return { id, name, group, count, until, sure, frozen, bought, purchase };
}

export function readStock(body) {
  const entries = isObject(body) && Array.isArray(body.entries) && body.entries.length && body.entries.length <= 300 ? body.entries.map(readStockEntry) : [null];
  return entries.includes(null) ? null : entries;
}

export function readLines(body) {
  const lines = isObject(body) && Array.isArray(body.lines) && body.lines.length <= 500 ? body.lines.map(readLine) : [null];
  return lines.includes(null) ? null : lines;
}

export function readSave(body) {
  const { purchases = [], learned = {} } = isObject(body) ? body : {};
  if (!Array.isArray(purchases) || purchases.length > 200 || !isObject(learned)) return null;
  const entries = Object.entries(learned);
  if (entries.length > 1000 || !entries.every(([key, name]) => isText(key, 200) && (name === null || isText(name, 60)))) return null;
  const read = purchases.map(readPurchase);
  if (read.includes(null) || (!read.length && !entries.length)) return null;
  return { purchases: read, learned: entries };
}
