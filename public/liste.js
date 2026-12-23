import { boughtIn } from './gleich.js';
import { newId } from './hilfen.js';
import { countNoun, mainNoun, nounKey, scaled, shopText, showNumber, wordKeys } from './kochen.js';
import { call, data, onTake, take } from './speicher.js';
import { INGREDIENTS } from './zutaten.js';

const KEY = 'koch-liste';
const GROUPS = new Map(INGREDIENTS.map(({ name, group }) => [name, group]));
const ORDER = ['Obst', 'Gemüse', 'Kräuter', 'Brot', 'Fleisch', 'Wurst', 'Fisch', 'Fleischersatz', 'Käse', 'Milch und Eier', 'Vorrat', 'Gewürze und Öle', 'Süßes und Snacks', 'Getränke'];
export const groupOf = (name) => GROUPS.get(name) ?? null;

const read = () => {
  try {
    const { owner = null, lines = [], waiting = [] } = JSON.parse(localStorage.getItem(KEY)) ?? {};
    return { owner, lines: Array.isArray(lines) ? lines : [], waiting: new Set(waiting) };
  } catch {
    return { owner: null, lines: [], waiting: new Set() };
  }
};
const state = read();
export const status = { problem: '' };
let tell = () => {};
export const onList = (work) => (tell = work);

const store = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ owner: state.owner, lines: state.lines, waiting: [...state.waiting] }));
  } catch {}
};

export function merged(mine, theirs, waiting) {
  const own = new Map(mine.map((line) => [line.id, line]));
  const seen = new Set(theirs.map(({ id }) => id));
  return [...theirs.map((line) => (waiting.has(line.id) && own.get(line.id)?.at >= line.at ? own.get(line.id) : line)), ...mine.filter(({ id }) => waiting.has(id) && !seen.has(id))];
}

onTake(() => {
  const name = data.user?.name ?? null;
  if (!name) return;
  if (state.owner && state.owner !== name) {
    state.lines = [];
    state.waiting.clear();
  }
  if (!state.owner) state.lines.forEach(({ id }) => state.waiting.add(id));
  state.owner = name;
  state.lines = merged(state.lines, data.list ?? [], state.waiting);
  store();
  if (state.waiting.size) later();
});

export function forgetList() {
  Object.assign(state, { owner: null, lines: [] });
  state.waiting.clear();
  store();
}

let timer = 0;
let sending = false;
const later = (wait = 500) => {
  clearTimeout(timer);
  timer = setTimeout(sync, wait);
};

export async function sync() {
  if (!data.user || sending) return;
  if (!state.waiting.size) return void (status.problem = '');
  sending = true;
  const lines = state.lines.filter(({ id }) => state.waiting.has(id)).slice(0, 400);
  try {
    const answer = await call('POST', 'liste', { lines });
    for (const line of lines) if (state.lines.find(({ id }) => id === line.id)?.at === line.at) state.waiting.delete(line.id);
    status.problem = '';
    take(answer);
    tell();
  } catch (error) {
    status.problem = error.status ? error.message : 'Der PC ist gerade nicht erreichbar. Deine Haken bleiben auf diesem Gerät und werden später abgeglichen.';
    tell();
    if (!error.status) later(15_000);
  } finally {
    sending = false;
    if (state.waiting.size && !status.problem) later();
  }
}

function put(lines) {
  const ids = new Map(lines.map((line) => [line.id, line]));
  state.lines = [...state.lines.map((line) => ids.get(line.id) ?? line), ...lines.filter(({ id }) => !state.lines.some((line) => line.id === id))];
  lines.forEach(({ id }) => state.waiting.add(id));
  store();
  if (data.user) later();
}

const stamp = (line) => Math.max(Date.now(), (line.at ?? 0) + 1);
export const lines = () => state.lines.filter(({ gone }) => !gone).sort((a, b) => a.place - b.place || a.id.localeCompare(b.id));
export const change = (ids, values) => put(state.lines.filter(({ id }) => ids.includes(id)).map((line) => ({ ...line, ...values, at: stamp(line) })));
export function remove(ids) {
  const before = state.lines.filter(({ id }) => ids.includes(id));
  change(ids, { gone: true });
  return () => put(before.map((line) => ({ ...line, at: stamp({ at: Date.now() }) })));
}

const fresh = (values, index = 0) => ({ id: newId(), text: '', name: null, count: null, unit: null, recipe: null, heading: null, portions: null, place: Date.now() * 100 + index, done: false, gone: false, at: Date.now(), ...values });
export const addOwn = (text, name) => put([fresh({ text, name })]);

export const portionsOn = (recipe) => lines().find((line) => line.recipe === recipe)?.portions ?? null;
export const isOn = (recipe) => lines().some((line) => line.recipe === recipe);

const WEIGHED = ['kg', 'g', 'l', 'ml', 'cl', 'dl'];
const plus = (a, b) => (a.length > 1 || b.length > 1 ? [a[0] + b[0], a.at(-1) + b.at(-1)] : [a[0] + b[0]]);

function combined(items) {
  const same = Map.groupBy(items, ({ text, name }) => `${name ?? ''}:${wordKeys(text).join(' ')}`);
  return [...same.values()].map((all) => {
    const units = new Map();
    for (const item of all.filter(({ count }) => count)) {
      const before = units.get(item.base ?? '');
      const count = before && plus(before.count, item.count);
      units.set(item.base ?? '', before ? { ...before, count, text: item.base ? before.text : countNoun(before.text, count.at(-1)) } : item);
    }
    return units.size ? [...units.values()].sort((a, b) => WEIGHED.includes(b.base) - WEIGHED.includes(a.base)) : [all[0]];
  });
}

export function addRecipe({ id, title, servings, groups }, factor, showLine) {
  remove(lines().filter((line) => line.recipe === id).map((line) => line.id));
  const portions = servings.count ? Math.max(1, Math.round(servings.count * factor)) : null;
  const items = combined(boughtIn(groups).map((item) => ({ ...item, text: shopText(item.text, item.name) })));
  put(items.map(([item, ...others], index) => fresh({ text: [...[item, ...others].slice(0, -1).map((part) => scaled(part, factor).amount), showLine(others.at(-1) ?? item, factor)].join(' + ').slice(0, 260), name: item.name ?? null, count: item.count ? Math.round(item.count.at(-1) * factor * 1000) / 1000 : null, unit: item.base ?? null, recipe: id, heading: title.slice(0, 200), portions }, index)));
  return items.length;
}

const BIG = { kg: ['g', 1000], l: ['ml', 1000], cl: ['ml', 10], dl: ['ml', 100] };

export function byShelf(list) {
  const foods = new Map();
  for (const line of list) {
    const key = line.name ? `${line.name}:${nounKey(line.text)}` : `text:${line.text.toLowerCase()}`;
    if (!foods.has(key)) foods.set(key, { name: line.name, lines: [] });
    foods.get(key).lines.push(line);
  }
  const shelves = new Map();
  for (const food of foods.values()) {
    const sums = new Map();
    for (const { count, unit } of food.lines) {
      if (!count) continue;
      const [base, factor] = BIG[unit] ?? [unit ?? '', 1];
      sums.set(base, (sums.get(base) ?? 0) + count * factor);
    }
    const total = [...sums].map(([unit, sum]) => (sum >= 1000 && ['g', 'ml'].includes(unit) ? `${showNumber(sum / 1000, unit === 'g' ? 'kg' : 'l')} ${unit === 'g' ? 'kg' : 'l'}` : `${showNumber(sum, unit)}${unit ? ` ${countNoun(unit, sum)}` : ''}`)).join(' + ');
    const alone = food.lines.length === 1 || !food.name;
    const shelf = groupOf(food.name) ?? 'Sonstiges';
    if (!shelves.has(shelf)) shelves.set(shelf, []);
    shelves.get(shelf).push({ ids: food.lines.map(({ id }) => id), name: food.name, text: alone ? food.lines[0].text : `${total ? `${total} ` : ''}${countNoun(mainNoun(food.lines[0].text) ?? food.name, sums.has('') && sums.size === 1 ? sums.get('') : 2)}`, done: food.lines.every(({ done }) => done) });
  }
  const place = (shelf) => (ORDER.includes(shelf) ? ORDER.indexOf(shelf) : 99);
  return [...shelves].sort(([a], [b]) => place(a) - place(b)).map(([title, entries]) => ({ title, entries }));
}

export function byRecipe(list) {
  const parts = Map.groupBy(list, ({ recipe }) => recipe);
  return [...parts].map(([recipe, own]) => ({ recipe, title: own[0].heading, portions: own[0].portions, entries: own.map(({ id, name, text, done }) => ({ ids: [id], name, text, done })) })).sort((a, b) => Number(!a.recipe) - Number(!b.recipe));
}
