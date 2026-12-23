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
