import { newId } from './hilfen.js';

export const data = { user: null, purchases: [], learned: {}, saved: [], list: [], stock: [] };

let heard = () => {};
export const onTake = (work) => (heard = work);

export class Problem extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export function take(answer) {
  if (!answer) return false;
  const before = JSON.stringify(data);
  Object.assign(data, answer);
  heard();
  return JSON.stringify(data) !== before;
}

const forget = () => take({ user: null, purchases: [], learned: {}, saved: [], list: [], stock: [] });

export async function call(method, path, body) {
  let response;
  try {
    response = await fetch(`api/${path}`, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  } catch {
    throw new Problem('Die Kochapp auf dem PC ist nicht erreichbar. Läuft sie, und bist du im selben WLAN?', 0);
  }
  const answer = response.status === 204 ? null : await response.json().catch(() => null);
  if (response.ok) return answer;
  if (response.status === 401) forget();
  throw new Problem(answer?.error ?? 'Auf dem Server ist etwas schiefgegangen.', response.status);
}

export const load = async () => take(await call('GET', 'ich'));
export const register = async (name, password) => take(await call('POST', 'konto', { name, password }));
export const signIn = async (name, password) => take(await call('POST', 'anmelden', { name, password }));
export const signOut = async () => {
  await call('POST', 'abmelden');
  forget();
};
export const signOutOthers = async () => take(await call('POST', 'andere-abmelden'));
export const changePassword = async (password, next) => take(await call('PUT', 'passwort', { password, next }));
export const deleteAccount = async (password) => {
  await call('DELETE', 'konto', { password });
  forget();
};
export const keepRecipe = async (id, keep) => take(await call(keep ? 'PUT' : 'DELETE', `gemerkt/${id}`));
export const removePurchase = async (id) => take(await call('DELETE', `einkaeufe/${id}`));

const toStored = ({ label, name, group, count, size, price }) => ({
  label: label.slice(0, 200),
  name: name.slice(0, 60),
  group,
  count: Math.min(99, Math.max(1, Math.round(count) || 1)),
  size: size && size.value > 0 && size.value < 1e6 ? size : null,
  price,
});

export async function savePurchase({ id, shop, date, total, items }, learned) {
  take(await call('POST', 'einkaeufe', { purchases: [{ id, shop, date, total, items: items.map(toStored) }], learned }));
}

export const isKnown = ({ shop, date, total }) => total !== null && data.purchases.some((entry) => entry.shop === shop && entry.date === date && entry.total === total);

const OLD = ['koch-einkaeufe', 'koch-gelernt'];

export function oldEntries() {
  try {
    const [purchases, learned] = OLD.map((key) => JSON.parse(localStorage.getItem(key)));
    return { purchases: Array.isArray(purchases) ? purchases.filter((entry) => entry?.items?.length) : [], learned: learned ?? {} };
  } catch {
    return { purchases: [], learned: {} };
  }
}

export function dropOld() {
  try {
    OLD.forEach((key) => localStorage.removeItem(key));
  } catch {}
}

export async function moveOld() {
  const { purchases, learned } = oldEntries();
  const entries = purchases.map(({ id, shop, date, total, items }) => ({ id: /^[\w-]{8,40}$/.test(id) ? id : newId(), shop: shop ?? null, date, total: total ?? null, items: items.map(toStored) }));
  for (let start = 0; start < Math.max(1, entries.length); start += 100) take(await call('POST', 'einkaeufe', { purchases: entries.slice(start, start + 100), learned }));
  dropOld();
}
