import assert from 'node:assert/strict';
import { test } from 'node:test';

const memory = new Map();
globalThis.localStorage = { getItem: (key) => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value), removeItem: (key) => memory.delete(key) };
const { addOwn, addRecipe, byRecipe, byShelf, change, isOn, lines, merged, portionsOn, remove } = await import('../public/liste.js');
const { scaled } = await import('../public/kochen.js');

const showLine = (item, factor) => Object.values(scaled(item, factor)).join(' ').trim();
const goulash = { id: 'kw-1', title: 'Gulasch', servings: { count: 4 }, groups: [{ title: '', items: [{ text: 'Zwiebeln', count: [3], name: 'Zwiebeln' }, { text: 'Mehl', count: [500], unit: 'g', base: 'g', name: 'Mehl' }, { text: 'Wasser', count: [1], unit: 'l', base: 'l' }] }] };
const cake = { id: 'kw-2', title: 'Zwiebelkuchen', servings: { count: 4 }, groups: [{ title: '', items: [{ text: 'große Zwiebel', count: [1], name: 'Zwiebeln' }, { text: 'Mehl', count: [0.75], unit: 'kg', base: 'kg', name: 'Mehl' }] }] };

test('ein Rezept kommt ohne Wasser auf die Liste, in der gewählten Menge', () => {
  addRecipe(goulash, 2, showLine);
  assert.deepEqual(lines().map(({ text }) => text), ['6 Zwiebeln', '1000 g Mehl']);
  assert.equal(portionsOn('kw-1'), 8);
  addRecipe(goulash, 1, showLine);
  assert.deepEqual(lines().map(({ text }) => text), ['3 Zwiebeln', '500 g Mehl']);
});

test('nach Regal werden gleiche Zutaten zusammengezählt', () => {
  addRecipe(cake, 1, showLine);
  addOwn('Küchenrolle', null);
  const shelves = byShelf(lines());
  assert.deepEqual(shelves.map(({ title }) => title), ['Gemüse', 'Vorrat', 'Sonstiges']);
  assert.equal(shelves[0].entries[0].text, '4 Zwiebeln');
  assert.equal(shelves[1].entries[0].text, '1,25 kg Mehl');
  assert.deepEqual(byRecipe(lines()).map(({ title }) => title), ['Gulasch', 'Zwiebelkuchen', null]);
});

test('doppelte Zutaten eines Rezepts stehen einmal da, ganze Namen bleiben', () => {
  const item = (text, name, count, unit) => ({ text, name, ...(count ? { count: [count] } : {}), ...(unit ? { unit, base: unit } : {}) });
  const curry = { id: 'kw-3', title: 'Butter Chicken', servings: { count: 4 }, groups: [
    { title: 'Fleisch & Marinade', items: [item('Garam Masala', 'Gewürze', 1.5, 'TL'), item('Salz', 'Salz', 1, 'TL'), item('Zwiebel gewürfelt', 'Zwiebeln', 1), item('Kurkuma', 'Gewürze'), item('Butter', 'Butter', 50, 'g')] },
    { title: 'Sauce', items: [item('Marinade'), item('Salz', 'Salz', 1, 'TL'), item('Zwiebel', 'Zwiebeln', 1), item('Kurkuma', 'Gewürze', 0.5, 'TL'), item('Butter', 'Butter', 2, 'EL')] },
    { title: 'Marinade', items: [item('Marinade'), item('Wasserkastanien', null, 100, 'g'), item('lauwarmes Wasser')] },
  ] };
  const before = lines().map(({ id }) => id);
  addRecipe(curry, 1, showLine);
  const texts = lines().filter(({ id }) => !before.includes(id)).map(({ text }) => text);
  assert.deepEqual(texts, ['1½ TL Garam Masala', '2 TL Salz', '2 Zwiebeln', '½ TL Kurkuma', '50 g + 2 EL Butter', '100 g Wasserkastanien']);
  addRecipe({ ...curry, id: 'kw-4', title: 'Curry' }, 1, showLine);
  assert.ok(byShelf(lines()).flatMap(({ entries }) => entries).some(({ text }) => text === '3 TL Garam Masala'));
  const restore = remove(lines().filter(({ recipe }) => ['kw-3', 'kw-4'].includes(recipe)).map(({ id }) => id));
  assert.equal(isOn('kw-3'), false);
  restore();
  assert.equal(isOn('kw-3'), true);
  remove(lines().filter(({ recipe }) => ['kw-3', 'kw-4'].includes(recipe)).map(({ id }) => id));
});

test('abhaken und entfernen', () => {
  const [first] = byShelf(lines());
  change(first.entries[0].ids, { done: true });
  assert.equal(lines().filter(({ done }) => done).length, 2);
  remove(lines().filter(({ recipe }) => recipe === 'kw-1').map(({ id }) => id));
  assert.equal(isOn('kw-1'), false);
  assert.equal(JSON.parse(memory.get('koch-liste')).lines.length > lines().length, true);
});

test('Abgleich: Haken von unterwegs bleiben, fremde Änderungen kommen dazu', () => {
  const mine = [{ id: 'a', done: true, at: 5 }, { id: 'b', done: false, at: 1 }, { id: 'neu', at: 6 }, { id: 'weg', at: 1 }];
  const theirs = [{ id: 'a', done: false, at: 2 }, { id: 'b', done: true, at: 4 }, { id: 'c', at: 3 }];
  assert.deepEqual(merged(mine, theirs, new Set(['a', 'neu'])).map(({ id, done }) => [id, done]), [['a', true], ['b', true], ['c', undefined], ['neu', undefined]]);
});
