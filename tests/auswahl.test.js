import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { bestOf } from '../rezepte/auswahl.js';

const make = (count, course, score, own = false) => Array.from({ length: count }, (_, place) => ({ id: `${course}-${score}-${place}`, courses: course ? [course] : [], score, own }));

describe('Auswahl der besten Rezepte', () => {
  const all = [...make(300, 'hauptgericht', 12), ...make(80, 'fruehstueck', 4), ...make(5, 'suppe', 3, true), ...make(20, '', 13)];
  const chosen = bestOf(all, 200);

  test('liefert genau so viele, ohne Doppelte', () => {
    assert.equal(chosen.length, 200);
    assert.equal(new Set(chosen).size, 200);
  });

  test('nimmt eigene Rezepte zuerst und lässt keine Kategorie leer', () => {
    assert.ok(chosen.slice(0, 5).every(({ own }) => own));
    assert.equal(chosen.filter(({ courses }) => courses[0] === 'fruehstueck').length, 40);
  });

  test('füllt den Rest nach Bewertung und ohne Rezepte außerhalb der Kategorien', () => {
    assert.equal(chosen.filter(({ courses }) => courses[0] === 'hauptgericht').length, 155);
    assert.ok(chosen.every(({ courses }) => courses.length));
  });
});
