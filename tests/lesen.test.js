import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { describe as sortIn } from '../rezepte/einordnen.js';
import { countryOf } from '../rezepte/kategorien.js';
import { amountOf, minutesOf, plain, readOwn, readPage, servingsOf } from '../rezepte/lesen.js';

const page = (items, steps, { menge = '4 Personen', kategorien = [], alkohol = 'nein' } = {}) => ({
  id: 1,
  title: 'Probe',
  revision: 1,
  date: '2020-01-01T00:00:00Z',
  text: `{{Rezept|\n| Menge = ${menge}\n| Zeit = 30 Minuten\n| Schwierigkeit = leicht\n| Alkohol = ${alkohol}\n}}\nEin Rezept.\n\n== Zutaten ==\n${items.map((item) => `* ${item}`).join('\n')}\n\n== Zubereitung ==\n${steps.map((step) => `* ${step}`).join('\n')}\n${kategorien.map((name) => `[[Kategorie:${name}]]`).join('\n')}`,
});
const tagsOf = (...parts) => sortIn(readPage(page(...parts))).data;

describe('Rezepte aus dem Koch-Wiki lesen', () => {
  test('Mengen', () => {
    assert.deepEqual(amountOf('500 g Mehl'), { count: [500], unit: 'g', shown: 'g', about: false, text: 'Mehl' });
    assert.deepEqual(amountOf('2–3 Zehen Knoblauch').count, [2, 3]);
    assert.deepEqual(amountOf('1 ½ TL Salz').count, [1.5]);
    assert.equal(amountOf('1 große Dose Tomaten').shown, 'große Dose');
    assert.deepEqual(amountOf('Salz'), { text: 'Salz' });
  });
  test('Zeiten und Portionen', () => {
    assert.equal(minutesOf('Zubereitung: 30 Minuten + Kochzeit: 1,5 Stunden'), 120);
    assert.deepEqual(servingsOf('4 Personen'), { count: 4, kind: 'Portion' });
    assert.deepEqual(servingsOf('12 Muffins'), { count: 12, kind: 'Stück' });
  });
  test('Auszeichnungen verschwinden', () => {
    assert.equal(plain("[[Zutat:Mehl|Mehl]] und '''Salz'''<!-- weg -->"), 'Mehl und Salz');
    assert.equal(plain('Backofen auf {{G|180}} {{Umluft}} vorheizen'), 'Backofen auf 180 °C Umluft vorheizen');
    assert.equal(plain('[[Zubereitung:anbraten|anbraten}} und rühren'), 'anbraten und rühren');
  });
  test('Seiten ohne Zubereitung fallen weg', () => assert.equal(readPage(page(['100 g Mehl', '1 Ei'], [])), null));
  test('eigene Rezepte sind vollständig', () => {
    const own = readOwn(readFileSync(new URL('../rezepte/eigene.txt', import.meta.url), 'utf8'));
    assert.ok(own.length >= 30);
    assert.equal(new Set(own.map(({ id }) => id)).size, own.length);
    for (const recipe of own) {
      const { data } = sortIn(recipe);
      assert.ok(data.values, recipe.title);
      assert.ok(data.minutes && data.icons.length && data.courses.length && data.steps[0].steps.length >= 2, recipe.title);
    }
  });
});

describe('Filter lassen im Zweifel lieber weg', () => {
  const rice = ['[[Zutat:Reis|300 g Reis]]', '2 [[Zutat:Zwiebel|Zwiebeln]]', '3 EL [[Zutat:Olivenöl|Olivenöl]]', '[[Zutat:Salz|Salz]]'];
  test('sicher bekannte Zutaten', () => {
    const { tags } = tagsOf(rice, ['Alles kochen.', 'Servieren.']);
    for (const tag of ['vegan', 'vegetarisch', 'ohne-schwein', 'ohne-gluten', 'ohne-laktose', 'ohne-nuesse', 'ohne-alkohol']) assert.ok(tags.includes(tag), tag);
  });
  test('Mehl, das nur in der Zubereitung steht', () => assert.ok(!tagsOf(rice, ['Mit Mehl bestäuben.', 'Servieren.']).tags.includes('ohne-gluten')));
  test('Butter in der Zubereitung', () => {
    const { tags } = tagsOf(rice, ['Mit Butter verfeinern.', 'Servieren.']);
    assert.ok(!tags.includes('ohne-laktose') && !tags.includes('vegan'));
  });
  test('eine unbekannte Zutat', () => {
    const { tags } = tagsOf([...rice, '100 g Glibberkram'], ['Alles kochen.', 'Servieren.']);
    for (const tag of ['vegan', 'vegetarisch', 'ohne-gluten', 'ohne-laktose', 'ohne-nuesse', 'ohne-schwein']) assert.ok(!tags.includes(tag), tag);
  });
  test('Speck, Nudeln, Nüsse, Wein', () => {
    assert.ok(!tagsOf([...rice, '100 g [[Zutat:Speck|Speck]]'], ['Kochen.', 'Servieren.']).tags.includes('ohne-schwein'));
    assert.ok(!tagsOf([...rice, '100 g [[Zutat:Nudeln|Nudeln]]'], ['Kochen.', 'Servieren.']).tags.includes('ohne-gluten'));
    assert.ok(!tagsOf([...rice, '50 g [[Zutat:Walnuss|Walnüsse]]'], ['Kochen.', 'Servieren.']).tags.includes('ohne-nuesse'));
    assert.ok(!tagsOf([...rice, '100 ml [[Zutat:Weißwein|Weißwein]]'], ['Kochen.', 'Servieren.']).tags.includes('ohne-alkohol'));
  });
  test('Nussöl und weiße Schokolade fallen aus den Allergiefiltern', () => {
    for (const oil of ['Erdnussöl', 'Walnussöl', 'Haselnussöl']) assert.ok(!tagsOf([...rice, `2 EL [[Zutat:${oil}|${oil}]]`], ['Kochen.', 'Servieren.']).tags.includes('ohne-nuesse'), oil);
    for (const line of ['100 g weiße [[Zutat:Schokolade|Schokolade]]', '100 g [[Zutat:Kuvertüre|weiße Kuvertüre]]']) assert.ok(!tagsOf([...rice, line], ['Kochen.', 'Servieren.']).tags.includes('ohne-laktose'), line);
  });
  test('das Land steht auch im Text', () => {
    assert.equal(countryOf({ categories: [], title: 'Butter Chicken', intro: 'Butter Chicken ist eines der beliebtesten indischen Gerichte in Europa.' }), 'indisch');
    assert.equal(countryOf({ categories: [], title: 'Türkischer Honig', intro: '' }), 'türkisch');
    assert.equal(countryOf({ categories: [], title: 'Reistopf', intro: 'Schmeckt mit italienischen Kräutern.' }), null);
  });
  test('Muskatnuss und Kokosmilch stören nicht', () => {
    const { tags } = tagsOf([...rice, '[[Zutat:Muskatnuss|Muskatnuss]]', '200 ml [[Zutat:Kokosmilch|Kokosmilch]]'], ['Kochen.', 'Servieren.']);
    assert.ok(tags.includes('ohne-nuesse') && tags.includes('ohne-laktose'));
  });
  test('Brühe: Packung prüfen', () => {
    const { tags, careful } = tagsOf([...rice, '500 ml [[Zutat:Gemüsebrühe|Gemüsebrühe]]'], ['Kochen.', 'Servieren.']);
    assert.ok(tags.includes('ohne-gluten'));
    assert.deepEqual(careful['ohne-gluten'], ['Gemüsebrühe']);
  });
});

describe('Nährwerte', () => {
  test('je Portion gerechnet', () => {
    const { values } = tagsOf(['400 g [[Zutat:Reis|Reis]]', '600 g [[Zutat:Hähnchenbrust|Hähnchenbrust]]'], ['Kochen.', 'Servieren.'], { kategorien: ['Hauptspeisen'] });
    assert.equal(values.kind, 'Portion');
    assert.ok(values.kcal > 400 && values.kcal < 620, String(values.kcal));
    assert.ok(values.protein > 35 && values.protein < 50, String(values.protein));
  });
  test('keine Angabe, wenn eine Menge fehlt', () => assert.equal(tagsOf(['[[Zutat:Reis|Reis]]', '600 g [[Zutat:Hähnchenbrust|Hähnchenbrust]]'], ['Kochen.', 'Servieren.'], { kategorien: ['Hauptspeisen'] }).values, null));
});
