import { addDays, daysBetween, estimate, isUsable, leftText, spanText, stateOf, today } from './haltbar.js';
import { family, isLoose } from './gleich.js';
import { newId } from './hilfen.js';
import { wordKeys } from './kochen.js';
import { call, data, take } from './speicher.js';

const byDate = (a, b) => (a.until ?? '9').localeCompare(b.until ?? '9') || a.name.localeCompare(b.name, 'de');

export function shelves(entries = data.stock, now = today()) {
  const parts = { offen: [], bald: [], vorbei: [], spaeter: [], frost: [], lang: [] };
  for (const entry of [...entries].sort(byDate)) parts[stateOf(entry, now)].push(entry);
  return parts;
}

export function urgent(entries = data.stock, now = today()) {
  const { offen, bald } = shelves(entries, now);
  return [...bald, ...offen];
}

export function atHome(entries = data.stock, now = today()) {
  const exact = new Map();
  const similar = new Map();
  const keep = (found, key, entry) => !(found.get(key)?.bought > entry.bought) && found.set(key, entry);
  for (const entry of entries) {
    if (isLoose(entry.name) || !isUsable(entry, now)) continue;
    keep(exact, entry.name, entry);
    keep(similar, family(entry.name), entry);
  }
  return (name) => exact.get(name) ?? similar.get(family(name)) ?? null;
}

export function homeName({ name }, text) {
  const said = wordKeys(text);
  return wordKeys(name).every((word) => said.includes(word)) ? '' : `${name} `;
}

export function showTitle(text) {
  const soon = urgent().length;
  document.title = `${soon ? `(${soon}) ` : ''}${text ? `${text}, ` : ''}Kochapp`;
}

export const newEntry = ({ name, group }, count = 1) => ({ id: newId(), name: name.slice(0, 60), group, count, until: estimate(name, group, today()), sure: false, frozen: false, bought: today(), purchase: null });
export const put = async (entries) => take(await call('POST', 'vorrat', { entries }));
export const useUp = async ({ id }) => take(await call('DELETE', `vorrat/${id}`));

export const freeze = (entry) => ({ ...entry, frozen: true });
export const thaw = (entry) => ({ ...entry, frozen: false, until: addDays(today(), 1), sure: false });

export function readTyped(text) {
  const clean = text.replace(/\s+/g, ' ').trim();
  const [, number, rest] = clean.match(/^(\d{1,2}) ?(?:x|×|stück|packung(?:en)?|dosen?|becher)? (?!(?:g|kg|ml|cl|l|liter)\b)(.+)$/i) ?? [];
  const name = (rest ?? clean).replace(/^[\d.,½¼¾]+ ?(?:kg|g|ml|cl|l|liter)\b ?/i, '').slice(0, 60);
  return { name, count: number ? Math.max(1, Number(number)) : 1 };
}

export function daysLabel(entry, now = today()) {
  const state = stateOf(entry, now);
  if (state === 'frost') return 'gefroren';
  if (state === 'offen') return 'Datum fehlt';
  if (state === 'lang') return '';
  if (entry.sure) return leftText(entry.until, now);
  const left = daysBetween(now, entry.until);
  return left < 0 ? 'wohl vorbei' : left === 0 ? 'etwa heute' : left === 1 ? 'etwa morgen' : `etwa ${spanText(left)}`;
}

export function stockUp(foods, stock = data.stock) {
  const now = today();
  const names = new Set(stock.filter(({ bought }) => daysBetween(bought, now) <= 1).map(({ name }) => name));
  const counts = new Map();
  for (const { name, count = 1 } of foods) counts.set(name, Math.min(99, (counts.get(name) ?? 0) + count));
  return [...new Map(foods.map((food) => [food.name, food])).values()].filter(({ name }) => !names.has(name)).map((food) => newEntry(food, counts.get(food.name)));
}
