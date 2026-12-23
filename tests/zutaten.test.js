import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { INGREDIENTS, OTHER, isIngredient, learnKey, translate } from '../public/zutaten.js';

const name = (label) => translate(label).name;

describe('Kürzel übersetzen', () => {
  test('Abkürzungen und Marken', () => {
    const cases = {
      'HAEHN.BRUSTFILET': 'Hähnchenbrust',
      'HAE. BRUSTFILE EU': 'Hähnchenbrust',
      'H-MILCH 3,5%': 'Milch',
      'G&G TOMATEN GEH.': 'Gehackte Tomaten',
      'KLC pass. Tomat 3x': 'Passierte Tomaten',
      'KART. VF. BIO': 'Kartoffeln',
      'JA! KOERN. FRISC': 'Hüttenkäse',
      'Rispentomaten 650g': 'Tomaten',
      'EIER FREILA BRAUN': 'Eier',
      'K.Toipa 31g.Winter': 'Haushalt',
    };
    for (const [label, expected] of Object.entries(cases)) assert.equal(name(label), expected, label);
  });

  test('zusammengesetzte Wörter zählen nach ihrem Ende', () => {
    const cases = { Apfelsaft: 'Saft', ERDNUSSFLIPS: 'Chips', Butterkäse: 'Butterkäse', TOMATENMARK: 'Tomatenmark', Fruchtquark: 'Fruchtquark', 'GEFLÜGEL-WIENER': 'Würstchen', Backerbsen: 'Suppe', KNOLLENSELLERIE: 'Sellerie' };
    for (const [label, expected] of Object.entries(cases)) assert.equal(name(label), expected, label);
  });

  test('Lesefehler und fehlende Umlaute', () => {
    const cases = { 'HAEHN-8RUSTFILET': 'Hähnchenbrust', Rinderhackf1eisch: 'Hackfleisch', '8rotchen': 'Brötchen', Sußrahmbutter: 'Butter', 'CHAMPIGN0NS': 'Champignons', 'Suppennudein 500g': 'Nudeln' };
    for (const [label, expected] of Object.entries(cases)) assert.equal(name(label), expected, label);
  });

  test('pflanzliche Alternativen werden kein Fleisch', () => {
    assert.equal(name('Herz.veg.Schnitzel'), 'Vegane Alternative');
    assert.equal(name('Vegane Salami'), 'Vegane Alternative');
    assert.equal(name('Veganer Joghurt'), 'Joghurt');
  });

  test('Unbekanntes bleibt offen', () => {
    for (const label of ['ZAUBERTOPF SPEZ.', 'XQZ 500G', '', '4711']) assert.deepEqual(translate(label), { name: null, group: null, sure: false, learned: false }, label);
  });

  test('Haushalt, Snacks und Getränke sind keine Kochzutat', () => {
    for (const label of ['SPUELMITTEL', 'KNUSPERCHIPS', 'COCA COLA 1,0L', 'ZAUBERTOPF SPEZ.']) assert.equal(isIngredient(translate(label).group), false, label);
    assert.ok(isIngredient(translate('MOEHREN 1KG').group));
  });

  test('jeder Name kommt nur einmal vor und findet sich selbst', () => {
    assert.equal(new Set(INGREDIENTS.map((entry) => entry.name)).size, INGREDIENTS.length);
    const lost = INGREDIENTS.filter((entry) => entry.phrases.some(({ words }) => !words.length));
    assert.deepEqual(lost, []);
  });
});

describe('Korrekturen merken', () => {
  const known = { [learnKey('ZAUBERTOPF SPEZ.')]: 'Linsen', [learnKey('KNUSPERCHIPS')]: 'Kartoffeln', [learnKey('GESCHENKBAND')]: null, [learnKey('OMAS SPEZIAL')]: 'Omas Eintopf' };
  test('gemerkte Namen gehen vor', () => {
    assert.deepEqual(translate('ZAUBERTOPF SPEZ.', known), { name: 'Linsen', group: 'Vorrat', sure: true, learned: true });
    assert.equal(translate('Knusperchips', known).name, 'Kartoffeln');
    assert.deepEqual(translate('GESCHENKBAND', known), { name: null, group: OTHER, sure: true, learned: true });
    assert.equal(translate('OMAS SPEZIAL', known).group, 'Eigene');
  });

  test('auch mit anderer Packung oder einem Lesefehler', () => {
    assert.equal(translate('ZAUBERTOPF SPEZ. 500G', { [learnKey('ZAUBERTOPF SPEZ. 250G')]: 'Linsen' }).name, 'Linsen');
    assert.equal(translate('ZAUBERTOPE SPEZ.', known).name, 'Linsen');
  });

  test('fremde Schlüssel stören nicht', () => {
    assert.equal(translate('constructor', {}).learned, false);
  });
});
