import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, today } from '../public/haltbar.js';
import { atHome, daysLabel, freeze, homeName, newEntry, readTyped, shelves, stockUp, thaw, urgent } from '../public/vorrat.js';

const NOW = '2026-12-22';
const entry = (name, values) => ({ id: `eintrag-${name}`, name, group: 'Gemüse', count: 1, until: null, sure: false, frozen: false, bought: NOW, purchase: null, ...values });
const stock = [
  entry('Paprika', { until: '2026-12-25' }),
  entry('Zwiebeln', { until: '2027-01-20' }),
  entry('Spinat', { until: '2026-12-22', sure: true }),
  entry('Lachs', { group: 'Fisch' }),
  entry('Hackfleisch', { group: 'Fleisch', until: '2026-12-20', sure: true }),
  entry('Hähnchen', { group: 'Fleisch', frozen: true }),
  entry('Reis', { group: 'Vorrat' }),
];

test('jede Zutat steht auf dem richtigen Brett, das Dringendste vorn', () => {
  const names = Object.fromEntries(Object.entries(shelves(stock, NOW)).map(([key, entries]) => [key, entries.map(({ name }) => name)]));
  assert.deepEqual(names, { offen: ['Lachs'], bald: ['Spinat', 'Paprika'], vorbei: ['Hackfleisch'], spaeter: ['Zwiebeln'], frost: ['Hähnchen'], lang: ['Reis'] });
  assert.deepEqual(urgent(stock, NOW).map(({ name }) => name), ['Spinat', 'Paprika', 'Lachs']);
});

test('abgelaufenes Fleisch gilt nicht als vorhanden', () => {
  const home = atHome(stock, NOW);
  assert.deepEqual(stock.filter(({ name }) => home(name)).map(({ name }) => name), ['Paprika', 'Zwiebeln', 'Spinat', 'Lachs', 'Hähnchen', 'Reis']);
});

test('ähnliche Sorten zählen als vorhanden, Sammelbegriffe wie Gewürze nicht', () => {
  const home = atHome([entry('Hähnchen'), entry('Gewürze', { group: 'Gewürze und Öle' }), entry('Kräuter')], NOW);
  assert.equal(home('Hähnchenbrust').name, 'Hähnchen');
  assert.equal(home('Gewürze'), null);
  assert.equal(home('Kräuter'), null);
  assert.equal(homeName(entry('Hähnchen'), 'Hähnchenbrustfilet'), 'Hähnchen ');
  for (const [name, text] of [['Zwiebeln', 'große Zwiebel'], ['Bohnen, grün', 'grüne Bohnen'], ['Saure Sahne', 'saure Sahne'], ['Eier', 'Eier (Größe M)']]) assert.equal(homeName(entry(name), text), '', text);
});

test('geschätzte Tage heißen auch so', () => {
  assert.deepEqual(stock.map((food) => daysLabel(food, NOW)), ['etwa 3 Tage', 'etwa 4 Wochen', 'heute', 'Datum fehlt', 'seit 2 Tagen', 'gefroren', '']);
});

test('Anzahl und Menge beim Eintippen', () => {
  const cases = { Champignons: ['Champignons', 1], '2 Hackfleisch': ['Hackfleisch', 2], '3x  Joghurt': ['Joghurt', 3], '2 Dosen Mais': ['Mais', 2], '500 g Mehl': ['Mehl', 1], '1,5 kg Kartoffeln': ['Kartoffeln', 1], '1 l Milch': ['Milch', 1], '0 Eier': ['Eier', 1], '10 Eier': ['Eier', 10], '7up': ['7up', 1], '  ': ['', 1] };
  for (const [typed, [name, count]] of Object.entries(cases)) assert.deepEqual(readTyped(typed), { name, count }, typed);
});

test('Abgehaktes kommt einmal in den Vorrat, nicht doppelt nach dem Bon', () => {
  const foods = [{ name: 'Milch', group: 'Milch und Eier' }, { name: 'Milch', group: 'Milch und Eier' }, { name: 'Brot', group: 'Brot' }];
  assert.deepEqual(stockUp(foods, [entry('Brot', { bought: today() })]).map(({ name }) => name), ['Milch']);
  assert.deepEqual(stockUp(foods, [entry('Brot', { bought: addDays(today(), -5) })]).map(({ name }) => name), ['Milch', 'Brot']);
  assert.equal(stockUp([{ name: 'Paprika', group: 'Gemüse', count: 3 }, { name: 'Paprika', group: 'Gemüse' }], [])[0].count, 4);
});

test('aufgetaut heißt: bis morgen', () => {
  const chicken = freeze(newEntry({ name: 'Hähnchen', group: 'Fleisch' }));
  assert.deepEqual([chicken.frozen, chicken.until], [true, null]);
  assert.deepEqual([thaw(chicken).frozen, thaw(chicken).until], [false, addDays(today(), 1)]);
});
