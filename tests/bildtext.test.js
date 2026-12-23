import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { PHOTOS, TEMPLATES } from '../public/fotos.js';
import { avoidIn, fluxOf, fluxText, formOf, lookOf, paintable, pictureText, sceneOf } from '../rezepte/bildtext.js';

const recipe = (title, foods, { courses = ['hauptgericht'], steps = ['Kochen.'], country = null, intro = '' } = {}) => ({
  title, courses, country, intro,
  groups: [{ title: '', items: foods.map((food) => (typeof food === 'string' ? { text: food, name: food } : { text: food[0], name: food[1] })) }],
  steps: [{ title: '', steps }],
});

describe('Beschreibung für das Bild', () => {
  test('nennt die Zutaten auf Englisch und das Fleisch zuerst', () => {
    const text = pictureText(recipe('Lammpfanne', [['Lammlachse', 'Lammfleisch'], ['Möhren, in Streifen', 'Möhren'], 'Salz']));
    assert.match(text, /The main element is thin boneless strips of seared lamb meat\./);
    assert.match(text, /strips of carrots/);
    assert.doesNotMatch(text, /salmon|Salz/);
  });

  test('setzt den Namen nicht in Anführungszeichen und verbietet Schrift im Bild', () => {
    const text = pictureText(recipe('Pfanne "Spezial" (scharf)', ['Kartoffeln']));
    assert.doesNotMatch(text, /["(]/);
    assert.match(text, /without any lettering/);
  });

  test('zeigt Eier nur, wenn man sie im fertigen Gericht sieht', () => {
    assert.doesNotMatch(pictureText(recipe('Rührkuchen', ['Eier', 'Äpfel'], { courses: ['backen'] })), /eggs/);
    assert.match(pictureText(recipe('Eiersalat', ['Eier'], { courses: ['salat'] })), /eggs/);
  });

  test('erkennt Schmorgerichte und pürierte Suppen an der Zubereitung', () => {
    assert.match(pictureText(recipe('Rindergulasch', ['Rindfleisch'])), /thick glossy sauce/);
    assert.match(pictureText(recipe('Kürbissuppe', [['Hokkaido-Kürbis', 'Kürbis']], { courses: ['suppe'], steps: ['Alles pürieren.'] })), /puréed soup.*bright orange pumpkin/);
  });

  test('verwechselt keine Zutaten, die ein anderes Wort enthalten', () => {
    const words = (food) => pictureText(recipe('Pfanne', [[food, 'Unbekannt']])).match(/Visible ingredients: (.*?)\./)?.[1] ?? '';
    assert.equal(words('Knoblauchzehen'), '');
    assert.equal(words('gemahlener weißer Pfeffer'), '');
    assert.equal(words('Schnittlauch'), 'chopped chives');
    assert.equal(words('gehackte Petersilie'), 'chopped fresh parsley');
    assert.equal(words('Preiselbeeren'), 'red currants');
    assert.equal(words('Granatapfel'), 'pomegranate seeds');
    assert.equal(words('Meerrettich'), '');
    assert.equal(words('Seelachsfilet'), 'white cod fillet');
    assert.equal(words('Kichererbsen'), 'chickpeas');
    assert.equal(words('Rinderhackfleisch'), 'ground meat');
  });

  test('nimmt das Fleisch aus dem Titel, wenn die Zutaten etwas anderes nennen', () => {
    assert.match(pictureText(recipe('Entenbraten mit Apfelfüllung', [['Wildfleisch', 'Wild'], 'Äpfel'])), /The main element is duck\. Visible ingredients: duck, venison, apples/);
    assert.doesNotMatch(pictureText(recipe('Falscher Hase', ['Hackfleisch'])), /rabbit/);
  });

  test('beschreibt bekannte Gerichte so, wie sie wirklich aussehen', () => {
    const text = pictureText(recipe('Germknödel', ['Milch', 'Mohn', 'Pflaumenmus']));
    assert.match(text, /^A photo of one single very large round/);
    assert.match(text, /vanilla sauce/);
    assert.doesNotMatch(text, /Germknödel|Visible ingredients/);
    assert.match(lookOf('Grießbrei mit Vanillestange').look, /creamy white semolina porridge/);
    assert.match(lookOf('Käsefondue mit Emmentaler und Greyerzer').look, /melted/);
    assert.equal(lookOf('Bratwurst mit Senf'), null);
  });

  test('nennt bei Rührei und Quiche zusätzlich die Zutaten', () => {
    const text = pictureText(recipe('Rührei mit Champignons', ['Eier', 'Champignons', 'Sahne']));
    assert.match(text, /scrambled eggs in loose uniform curds/);
    assert.match(text, /Visible ingredients: .*mushrooms/);
    assert.doesNotMatch(text, /cream\b.*Visible|sour cream/);
  });

  test('beschreibt nur, was zu sehen ist, weil das Modell Verneinungen malt', () => {
    const looks = readFileSync(new URL('../rezepte/aussehen.txt', import.meta.url), 'utf8').split('\n').map((line) => line.split(' = ')[1] ?? '');
    assert.deepEqual(looks.filter((look) => /\b(?:no|not|without|never|instead)\b/.test(look)), []);
  });

  test('lässt Gerichte aus, die das Bildmodell nicht kann', () => {
    assert.equal(paintable('Allgäuer Kässpätzle'), false);
    assert.equal(paintable('Spätzleauflauf mit Champignons'), true);
    assert.equal(paintable('Germknödel'), true);
  });

  test('nennt zu jedem echten Foto die Seite, von der es stammt', () => {
    assert.equal(PHOTOS.size, 15);
    for (const [id, { page }] of PHOTOS) {
      assert.match(id, /^kw-\d+$/);
      assert.match(page, /^https:\/\/pixabay\.com\/de\/photos\/[\w%-]+-\d+\/$/);
    }
  });

  test('malt schwierige Gerichte mit FLUX 3 nach einem Foto, dessen Quelle bekannt ist', () => {
    const lines = readFileSync(new URL('../rezepte/flux.txt', import.meta.url), 'utf8').split(/\r?\n/).filter(Boolean);
    const titles = lines.map((line) => line.split(/ @| = /)[0]);
    const templates = titles.map((title) => fluxOf(title).template).filter(Boolean);
    assert.equal(new Set(titles).size, lines.length);
    assert.deepEqual(templates.filter((id) => !PHOTOS.has(id)), []);
    assert.deepEqual(lines.filter((line) => /\b(?:no|not|without|never|instead)\b/.test(line)), []);
    assert.equal(TEMPLATES.size, templates.length);
    for (const [id, photo] of TEMPLATES) {
      assert.equal(PHOTOS.has(id), false);
      assert.ok(photo.by && photo.page);
    }
  });

  test('nennt die Vorlage in der Beschreibung nur, wenn es eine gibt', () => {
    assert.equal(paintable('Krautspätzle'), true);
    assert.equal(fluxOf('Rindergulasch'), null);
    assert.match(fluxText(recipe('Krautspätzle', ['Sauerkraut'])), /reference photo.*sauerkraut/);
    assert.doesNotMatch(fluxText(recipe('Strübli', ['Mehl'])), /reference photo/);
  });

  test('zeigt Schmand im Kuchen nicht als Klecks obendrauf', () => {
    assert.doesNotMatch(pictureText(recipe('Lauchkuchen', ['Schmand', 'Lauch'], { courses: ['backen'] })), /sour cream/);
    assert.match(pictureText(recipe('Kartoffeln vom Blech', ['Schmand', 'Kartoffeln'])), /sour cream/);
  });

  test('malt eine Gewürzmischung als Schale mit Gewürz', () => {
    assert.match(pictureText(recipe('Colombo', ['Gewürze', 'Koriander', 'Pfeffer'])), /dry ground spice mix/);
  });

  test('wechselt Tisch und Blickwinkel, bleibt je Rezept aber gleich', () => {
    const scene = (id, title, courses, country = null) => sceneOf({ id, title, courses, country });
    const soups = Array.from({ length: 200 }, (_, place) => scene(`kw-${place}`, 'Suppe', ['suppe']));
    assert.equal(new Set(soups.map(({ table }) => table)).size, 10);
    assert.ok(new Set(soups.map(({ angle }) => angle)).size >= 3);
    assert.deepEqual(scene('kw-7', 'Suppe', ['suppe']), scene('kw-7', 'Suppe', ['suppe']));
    assert.match(scene('kw-1', 'Pizza Margherita', ['backen']).angle, /straight from above/);
    assert.match(scene('kw-1', 'Cheeseburger', ['hauptgericht']).angle, /low side angle/);
    assert.match(scene('kw-1', 'Baozi', ['snack'], 'chinesisch').dishes, /Asian/);
  });

  test('richtet die Form nach dem Hauptwort im Titel', () => {
    assert.match(formOf('Kokosnuss-Eis'), /ice cream/);
    assert.match(formOf('Zwieback-Kekskrümelboden'), /without any filling/);
    assert.match(formOf('Cheeseburger mit Home Fries'), /burger/);
    for (const title of ['Lachs im Blätterteig', 'Apfelstrudel mit Vanilleeis', 'Klassisches Tiramisu', 'Limburger Vlaai', 'Hamburger Aalsuppe', 'Milchreis', 'Schaschliksauce', 'Spaghettinester aus der Muffinform']) assert.equal(formOf(title), null, title);
  });

  test('malt Fleisch glatt und hält Körner und Krümel davon fern', () => {
    const goulash = pictureText(recipe('Rindergulasch', [['Rindfleisch, gewürfelt', 'Rindfleisch'], 'Zwiebeln']));
    assert.match(goulash, /fully cooked, nicely browned and tender with a clean surface, evenly coated in silky sauce/);
    assert.doesNotMatch(goulash, /realistic textures/);
    assert.match(avoidIn(goulash), /sesame seeds.*crumbs.*grains.*specks/);
  });

  test('lässt Paniertes, Hackfleisch, Reis und Sesam so, wie sie gehören', () => {
    assert.doesNotMatch(avoidIn('A photo of a breaded pork schnitzel.'), /crumbs/);
    assert.doesNotMatch(avoidIn('A photo of ground beef in tomato sauce.'), /crumbs|granules|grains/);
    assert.doesNotMatch(avoidIn('A photo of chicken with rice.'), /grains/);
    assert.doesNotMatch(avoidIn('A photo of beef strips with sesame.'), /seeds/);
    assert.equal(avoidIn('A photo of a poppy seed cake.'), '');
    assert.equal(avoidIn('A photo of semolina balls in clear beef broth.'), '');
    assert.doesNotMatch(avoidIn('A photo of beef carpaccio.'), /raw/);
    assert.match(avoidIn('A photo of small meatballs in tomato sauce.'), /sesame seeds/);
  });
});
