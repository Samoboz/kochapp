import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { clock, foodsIn, heatIn, ovenIn, scaled, shopText, showMinutes, timesIn } from '../public/kochen.js';

const seconds = (text) => timesIn(text).map((time) => [time.seconds, time.until]);

describe('Zeiten im Schritt', () => {
  test('einfache Angaben und Spannen', () => {
    assert.deepEqual(seconds('ca. 90 Minuten schmoren'), [[5400, null]]);
    assert.deepEqual(seconds('3 bis 4 Minuten braten'), [[180, 240]]);
    assert.deepEqual(seconds('2–3 Std. ziehen lassen'), [[7200, 10800]]);
    assert.deepEqual(seconds('30 Sekunden mixen, dann 5 Min. ruhen'), [[30, null], [300, null]]);
  });
  test('ausgeschrieben', () => {
    assert.deepEqual(seconds('eine halbe Stunde kochen'), [[1800, null]]);
    assert.deepEqual(seconds('1 ½ Stunden backen'), [[5400, null]]);
    assert.deepEqual(seconds('1 Stunde und 20 Minuten garen'), [[4800, null]]);
    assert.deepEqual(seconds('eine Dreiviertelstunde ruhen'), [[2700, null]]);
  });
  test('kein Timer bei Abständen und sehr langen Zeiten', () => {
    assert.deepEqual(seconds('alle 10 Minuten umrühren'), []);
    assert.deepEqual(seconds('12 Stunden ziehen lassen'), []);
    assert.deepEqual(seconds('4 Personen, 200 g Mehl'), []);
  });
});

describe('Ofen', () => {
  test('beide Angaben stehen im Rezept', () => {
    assert.deepEqual(ovenIn('Backrohr bei Ober-/Unterhitze auf 220 °C, bei Umluft auf 200 °C vorheizen'), { main: { degrees: 220, to: null, mode: 'Ober-/Unterhitze' }, other: { degrees: 200, to: null, mode: 'Umluft' }, rule: false });
    assert.equal(ovenIn('Backofen auf 180 °C (Umluft 160 °C) vorheizen').main.mode, 'Ober-/Unterhitze');
  });
  test('fehlende Angabe wird als Faustregel gerechnet', () => {
    assert.deepEqual(ovenIn('Im Ofen bei 180 °C Umluft backen'), { main: { degrees: 180, to: null, mode: 'Umluft' }, other: { degrees: 200, to: null, mode: 'Ober-/Unterhitze' }, rule: true });
  });
  test('ohne Betriebsart wird nichts gerechnet', () => assert.deepEqual(ovenIn('Backofen auf 200 °C vorheizen'), { main: { degrees: 200, to: null, mode: null }, other: null, rule: false }));
  test('Öl und Kerntemperatur sind keine Ofentemperatur', () => {
    assert.equal(ovenIn('Das Öl auf 180 °C erhitzen'), null);
    assert.equal(ovenIn('Im Ofen bis zu einer Kerntemperatur von 65 °C garen'), null);
  });
});

test('Hitze am Herd', () => {
  assert.equal(heatIn('bei mittlerer Hitze anbraten')[0].name, 'Mittlere Hitze');
  assert.equal(heatIn('bei schwacher bis mittlerer Hitze garen')[0].name, 'Schwache bis mittlere Hitze');
  assert.deepEqual(heatIn('das Öl erhitzen'), []);
});

test('Mengen umrechnen', () => {
  const show = (item, factor) => Object.values(scaled(item, factor)).join(' ').trim();
  assert.equal(show({ count: [1], text: 'Zwiebel' }, 2), '2 Zwiebeln');
  assert.equal(show({ count: [2], text: 'große Zwiebeln' }, 0.5), '1 große Zwiebel');
  assert.equal(show({ count: [250], unit: 'g', base: 'g', text: 'Mehl' }, 1.5), '375 g Mehl');
  assert.equal(show({ count: [1], unit: 'TL', base: 'TL', text: 'Salz' }, 0.5), '½ TL Salz');
  assert.equal(show({ count: [1], unit: 'Dose', base: 'Dose', text: 'Tomaten' }, 2), '2 Dosen Tomaten');
  assert.equal(show({ count: [2, 3], text: 'Eier' }, 2), '4–6 Eier');
  assert.equal(show({ text: 'Salz' }, 2), 'Salz');
});

test('Einkaufszeilen sind kurz', () => {
  assert.equal(shopText('große gewürfelte Zwiebeln', 'Zwiebeln'), 'Zwiebeln');
  assert.equal(shopText('Tomatenmark oder ein Fertigprodukt aus dem Handel', 'Tomatenmark'), 'Tomatenmark');
  assert.equal(shopText('frisch gemahlener Pfeffer', 'Pfeffer'), 'Pfeffer');
  assert.equal(shopText('Rinder-, Gemüse- oder Würfelbrühe', 'Brühe'), 'Rinder-, Gemüse- oder Würfelbrühe');
  assert.equal(shopText('gehackte Tomaten', 'Gehackte Tomaten'), 'gehackte Tomaten');
});

test('Zutaten zum Schritt', () => {
  const items = [{ text: 'Hähnchenbrustfilet', name: 'Hähnchenbrust' }, { text: 'Zwiebeln', name: 'Zwiebeln' }, { text: 'Reis', name: 'Reis' }, { text: 'Eier', name: 'Eier' }];
  assert.deepEqual(foodsIn('Die Zwiebel schälen und mit dem Fleisch anbraten.', items).map(({ text }) => text), ['Hähnchenbrustfilet', 'Zwiebeln']);
  assert.deepEqual(foodsIn('Eine Pfanne einfetten.', items), []);
});

test('Anzeige', () => {
  assert.equal(clock(65), '1:05');
  assert.equal(clock(3725), '1:02:05');
  assert.equal(showMinutes(35), '35 Min.');
  assert.equal(showMinutes(130), '2 Std. 10 Min.');
});
