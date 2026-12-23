import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { addDays, estimate, isForgotten, isReplaced, isUsable, leftText, mustAsk, stateOf } from '../public/haltbar.js';
import { INGREDIENTS } from '../public/zutaten.js';

const NOW = '2026-12-22';
const entry = (values) => ({ id: 'eintrag-1', name: 'Milch', group: 'Milch und Eier', count: 1, until: null, sure: false, frozen: false, bought: NOW, purchase: null, ...values });

describe('Haltbarkeit schätzen', () => {
  test('erst die Zutat, dann ihre Gruppe', () => {
    assert.equal(estimate('Champignons', 'Gemüse', NOW), '2026-12-26');
    assert.equal(estimate('Tomaten', 'Gemüse', NOW), '2026-12-29');
    assert.equal(estimate('Bohnen, grün', 'Gemüse', NOW), '2026-12-26');
    assert.equal(estimate('Nudeln', 'Vorrat', NOW), null);
    assert.equal(estimate('Omas Paste', 'Eigene', NOW), null);
    for (const label of ['H-MILCH 3,5%', 'HALTB. MILCH 1,5', 'H-Vollmilch']) assert.equal(estimate('Milch', 'Milch und Eier', NOW, label), addDays(NOW, 60), label);
    assert.equal(estimate('Milch', 'Milch und Eier', NOW, 'FRISCHE VOLLMILCH'), addDays(NOW, 7));
  });
  test('frisches Fleisch und frischer Fisch werden nie geschätzt', () => {
    for (const { name, group } of INGREDIENTS.filter((food) => ['Fleisch', 'Fisch'].includes(food.group))) assert.equal(estimate(name, group, NOW), null, name);
    assert.equal(mustAsk({ name: 'Hackfleisch', group: 'Fleisch' }), true);
    assert.equal(mustAsk({ name: 'Fischstäbchen', group: 'Fisch' }), false);
    assert.equal(mustAsk({ name: 'Nudeln', group: 'Vorrat' }), false);
  });
  test('jeder Name in der Liste ist eine bekannte Zutat', async () => {
    const { readFileSync } = await import('node:fs');
    const text = readFileSync(new URL('../public/haltbar.js', import.meta.url), 'utf8').split('`')[1];
    const known = new Set(INGREDIENTS.flatMap(({ name, group }) => [name, group]));
    const names = [...text.matchAll(/(?:^|: |, )([A-ZÄÖÜ][^:\d\n]*?) (?:\d+|-|\?)/gm)].map(([, name]) => name);
    assert.ok(names.length > 80);
    assert.deepEqual(names.filter((name) => !known.has(name)), []);
  });
  test('Monatsende und Schaltjahr', () => {
    assert.equal(addDays('2026-12-30', 3), '2027-01-02');
    assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  });
});

describe('Zustand', () => {
  test('von frisch bis vorbei', () => {
    const states = { '2026-12-21': 'vorbei', '2026-12-22': 'bald', '2026-12-25': 'bald', '2026-12-26': 'spaeter' };
    for (const [until, state] of Object.entries(states)) assert.equal(stateOf(entry({ until }), NOW), state, until);
    assert.equal(stateOf(entry({ until: '2026-12-01', frozen: true }), NOW), 'frost');
    assert.equal(stateOf(entry({ name: 'Lachs', group: 'Fisch' }), NOW), 'offen');
    assert.equal(stateOf(entry({ name: 'Reis', group: 'Vorrat' }), NOW), 'lang');
  });
  test('Fleisch nach dem Datum zählt nicht mehr als Zutat, eine geschätzte Paprika schon', () => {
    assert.equal(isUsable(entry({ name: 'Hackfleisch', group: 'Fleisch', until: '2026-12-21' }), NOW), false);
    assert.equal(isUsable(entry({ name: 'Paprika', group: 'Gemüse', until: '2026-12-21' }), NOW), true);
    assert.equal(isUsable(entry({ name: 'Paprika', group: 'Gemüse', until: '2026-12-21', sure: true }), NOW), false);
    assert.equal(isUsable(entry({ name: 'Hackfleisch', group: 'Fleisch', bought: '2026-12-21' }), NOW), true);
    assert.equal(isUsable(entry({ name: 'Hackfleisch', group: 'Fleisch', bought: '2026-12-20' }), NOW), false);
    assert.equal(isUsable(entry({ name: 'Hackfleisch', group: 'Fleisch', until: '2026-12-01', frozen: true }), NOW), true);
  });
  test('zwei Wochen nach dem Datum verschwindet der Eintrag, Gefrorenes bleibt', () => {
    assert.equal(isForgotten(entry({ until: '2026-12-08' }), NOW), false);
    assert.equal(isForgotten(entry({ until: '2026-12-07' }), NOW), true);
    assert.equal(isForgotten(entry({ until: '2026-12-07', frozen: true }), NOW), false);
  });
  test('ein neuer Einkauf ersetzt nur, was sicher überholt ist', () => {
    const fresh = entry({ id: 'eintrag-2', until: '2026-12-29', purchase: 'einkauf-1' });
    const old = (values) => isReplaced(entry({ bought: '2026-12-10', purchase: 'einkauf-0', ...values }), fresh, NOW);
    assert.equal(old({ until: '2026-12-17' }), true);
    assert.equal(old({ until: '2026-12-17', sure: true }), false);
    assert.equal(old({ until: '2026-12-24' }), false);
    assert.equal(old({ until: '2026-12-17', name: 'Sahne' }), false);
    assert.equal(old({ until: '2026-12-29', bought: '2026-12-21', purchase: null }), true);
    assert.equal(old({ until: '2026-12-17', frozen: true }), false);
  });
  test('Worte statt Zahlen', () => {
    assert.deepEqual(['2026-12-19', '2026-12-21', NOW, '2026-12-23', '2026-12-25', '2027-01-12'].map((until) => leftText(until, NOW)), ['seit 3 Tagen', 'seit gestern', 'heute', 'morgen', 'noch 3 Tage', 'noch 3 Wochen']);
  });
});
