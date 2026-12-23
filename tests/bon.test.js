import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { readReceipt } from '../public/bon.js';
import { buildLines } from '../public/zeilen.js';

const short = ({ items }) => items.map(({ name, price, count }) => [name, price, count]);

describe('Bon zerlegen', () => {
  test('Menge und Gewicht stehen unter dem Artikel', () => {
    const receipt = readReceipt(['REWE Markt GmbH', '47051 Duisburg', 'EUR', 'BANANE  1,79 B', '0,898 kg x  1,99 EUR/kg', 'GOUDA JUNG  3,58 B', '2 Stk x  1,79', 'PFAND 0,25 EURO  0,25 A *', 'SUMME  EUR  5,62', 'Geg. BAR  EUR  10,00', 'Rueckgeld BAR EUR  4,38', '22.12.2026  18:31']);
    assert.deepEqual([receipt.shop, receipt.date, receipt.total, receipt.complete], ['REWE', '2026-12-22', 562, true]);
    assert.deepEqual(short(receipt), [['BANANE', 179, 1], ['GOUDA JUNG', 358, 2]]);
    assert.deepEqual(receipt.items[0].size, { value: 898, unit: 'g' });
  });

  test('Menge steht über dem Artikel', () => {
    const receipt = readReceipt(['EDEKA Center', 'GURKE  0,69 A', '3 x  0,79', 'JOGHURT 150G  2,37 A', 'SUMME EUR  3,06']);
    assert.deepEqual(short(receipt), [['GURKE', 69, 1], ['JOGHURT 150G', 237, 3]]);
    assert.ok(receipt.complete);
  });

  test('Menge steht in derselben Zeile', () => {
    const receipt = readReceipt(['Lidl', 'Haferdrink 3,5%  0,95 x 4  3,80 A', 'Banane Fair Bio  1,20 A', '0,602 kg x 1,99  EUR/kg', 'Lidl Plus Rabatt  -0,30', 'zu zahlen  4,70', 'Kartenzahlung 4,70']);
    assert.deepEqual(short(receipt), [['Haferdrink 3,5%', 380, 4], ['Banane Fair Bio', 120, 1]]);
    assert.equal(receipt.items[1].size.value, 602);
    assert.ok(receipt.complete);
  });

  test('Artikelnummern, Größen und Zwischensumme', () => {
    const receipt = readReceipt(['ALDI SÜD', '220871 Kartoffeln festk. 2kg  2,29 A', '710044Brötchen 4er  0,87 A', 'Apfelsaft 1,5 L  1,49 A', 'Joghurt 4x150g  1,19 A', 'Zwischensumme  5,84', 'Summe  5,84']);
    assert.deepEqual(receipt.items.map((item) => [item.name, item.size]), [
      ['Kartoffeln festk. 2kg', { value: 2000, unit: 'g' }],
      ['Brötchen 4er', { value: 4, unit: 'Stück' }],
      ['Apfelsaft 1,5 L', { value: 1500, unit: 'ml' }],
      ['Joghurt 4x150g', { value: 600, unit: 'g' }],
    ]);
    assert.ok(receipt.complete);
  });

  test('typische Lesefehler in Preisen', () => {
    const receipt = readReceipt(['REWE', 'MILCH  l,l5 8', 'KAESE  2.49 B', 'BUTTER  1≠99', 'PEAND O,25 EURO  O,25 A赦', 'SUNME EUR 5,88']);
    assert.deepEqual(short(receipt), [['MILCH', 115, 1], ['KAESE', 249, 1], ['BUTTER', 199, 1]]);
    assert.ok(receipt.complete);
  });

  test('fehlt ein Preis, bleibt der Artikel mit Hinweis in der Liste', () => {
    const receipt = readReceipt(['MILCH  1,15 B', 'EIER FREILAND', 'BUTTER  1,99 B', 'SUMME  6,13']);
    assert.equal(receipt.complete, false);
    assert.deepEqual(short(receipt), [['MILCH', 115, 1], ['EIER FREILAND', null, 1], ['BUTTER', 199, 1]]);
  });

  test('stimmt die Summe, stören Zusatzzeilen nicht', () => {
    assert.equal(readReceipt(['MILCH  1,15 B', '*** Dauerniedrigpreis ***', 'BUTTER  1,99 B', 'SUMME  3,14']).items.length, 2);
  });

  test('Datum: unmögliche und zusammengeklebte Angaben', () => {
    assert.equal(readReceipt(['MILCH 1,15', 'Datum21.12.2026 Uhrzeit10:12']).date, '2026-12-21');
    assert.equal(readReceipt(['MILCH 1,15', '45.13.2026', '31.02.2026', '03.01.27']).date, '2027-01-03');
    assert.equal(readReceipt(['MILCH 1,15']).date, null);
  });

  test('leer oder kein Bon', () => {
    for (const lines of [[], ['', '  '], ['Hallo Welt', 'Kapitel 3']]) assert.deepEqual(readReceipt(lines).items, []);
  });
});

describe('Zeilen zusammensetzen', () => {
  const rows = [['REWE Markt', ''], ['MILCH', '1,15 B'], ['BIO PAPRIKA ROT', '2,49 B'], ['EIER', '2,99 B'], ['0,898 kg x', ''], ['KAESE GOUDA JUNG', '3,58 B'], ['BUTTER', '1,99 B'], ['SUMME', '12,20'], ['22.12.2026', '']];
  const boxes = (slope, bend = 0) =>
    rows.flatMap(([left, right], index) => {
      const at = (x) => 100 + index * 50 + slope * x + bend * ((x - 450) / 900) ** 2;
      const width = left.length * 18;
      return [
        { text: left, x: 0, y: at(width / 2) - 20, width, height: 40 },
        ...(right ? [{ text: right, x: 900 - right.length * 18, y: at(900 - right.length * 9) - 20, width: right.length * 18, height: 40 }] : []),
      ];
    });
  const expected = rows.map((row) => row.filter(Boolean).join('  '));

  test('gerade, schief und gewölbt', () => {
    for (const [slope, bend] of [[0, 0], [0.03, 0], [-0.03, 0], [0.09, 0], [-0.09, 0], [0.04, 60], [-0.04, -60]]) assert.deepEqual(buildLines(boxes(slope, bend)), expected, `Neigung ${slope}, Wölbung ${bend}`);
  });

  test('Reihenfolge der Felder ist egal, leere Felder fallen weg', () => {
    assert.deepEqual(buildLines([...boxes(0.05), { text: ' ', x: 0, y: 0, width: 5, height: 5 }].reverse()), expected);
    assert.deepEqual(buildLines([]), []);
  });
});
