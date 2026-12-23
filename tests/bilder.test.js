import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { pictureFile } from '../public/bilder.js';
import { INGREDIENTS } from '../public/zutaten.js';

const exists = (file) => existsSync(new URL(`../public/bilder/${file}.webp`, import.meta.url));

test('jede Zutat hat ein Bild', () => {
  for (const { name, group } of INGREDIENTS) assert.ok(exists(pictureFile(name, group)), name);
  assert.ok(exists(pictureFile('Omas Eintopf', 'Eigene')));
  assert.ok(exists(pictureFile(null, 'Kein Lebensmittel')));
});

test('Bilder passen zur Zutat', () => {
  for (const [name, file] of [['Bohnen, grün', 'erbsen'], ['Erbsen', 'erbsen'], ['Rote Bete', 'rotebete'], ['Feta', 'weisskaese']]) assert.equal(pictureFile(name), file);
});
