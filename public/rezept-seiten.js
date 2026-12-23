import { PHOTOS, TEMPLATES } from './fotos.js';
import { element, food, icon, many, picture, showDate, toast } from './hilfen.js';
import { heatIn, ovenIn, scaled, showMinutes, timesIn } from './kochen.js';
import { addRecipe, isOn, portionsOn } from './liste.js';
import { call, data, keepRecipe } from './speicher.js';
import { startTimer } from './timer.js';
import { atHome, daysLabel, homeName, showTitle, urgent } from './vorrat.js';

export const COURSES = [
  ['hauptgericht', 'Hauptgerichte', 'haehnchen', 'rose'],
  ['suppe', 'Suppen und Eintöpfe', 'topf', 'corn'],
  ['salat', 'Salate', 'salat', 'leaf'],
  ['nudeln', 'Nudeln und Reis', 'nudeln', 'clay'],
  ['auflauf', 'Aufläufe', 'pizza', 'corn'],
  ['snack', 'Vorspeisen und Snacks', 'falafel', 'leaf'],
  ['beilage', 'Beilagen', 'kartoffel', 'clay'],
  ['sosse', 'Soßen und Dips', 'pesto', 'leaf'],
  ['fruehstueck', 'Frühstück', 'ei', 'sky'],
  ['dessert', 'Desserts', 'pudding', 'lilac'],
  ['backen', 'Backen', 'kuchen', 'rose'],
];
const LANDS = ['deutsch', 'italienisch', 'türkisch', 'griechisch', 'französisch', 'spanisch', 'arabisch', 'indisch', 'chinesisch', 'thailändisch', 'japanisch', 'mexikanisch', 'amerikanisch'];
const TIMES = [['jetzt', 'Jetzt in Saison'], ['fruehling', 'Frühling'], ['sommer', 'Sommer'], ['herbst', 'Herbst'], ['winter', 'Winter'], ['grillen', 'Grillen'], ['party', 'Party'], ['ostern', 'Ostern'], ['weihnachten', 'Weihnachten']];
const WISHES = [
  ['schnell', 'Schnell gemacht'],
  ['einfach', 'Einfach'],
  ['kinder', 'Für Kinder'],
  ['vegetarisch', 'Vegetarisch'],
  ['vegan', 'Vegan'],
  ['ohne-schwein', 'Ohne Schweinefleisch'],
  ['ohne-alkohol', 'Ohne Alkohol'],
  ['proteinreich', 'Proteinreich'],
  ['lowcarb', 'Low Carb'],
  ['keto', 'Keto'],
  ['kalorienarm', 'Kalorienarm'],
  ['ohne-gluten', 'Ohne glutenhaltige Zutaten'],
  ['ohne-laktose', 'Ohne laktosehaltige Zutaten'],
  ['ohne-nuesse', 'Ohne Nüsse'],
];
const MINE = { gemerkt: 'Gemerkt', vorrat: 'Passt zu deinem Vorrat', bald: 'Verbraucht, was bald abläuft' };
const RULES = {
  proteinreich: 'Proteinreich heißt hier: mindestens 25 g Eiweiß je Portion.',
  lowcarb: 'Low Carb heißt hier: höchstens 25 g Kohlenhydrate je Portion.',
  keto: 'Keto heißt hier: höchstens 10 g Kohlenhydrate je Portion, der Großteil der Energie kommt aus Fett.',
  kalorienarm: 'Kalorienarm heißt hier: höchstens 500 kcal je Portion.',
  'ohne-gluten': 'Nur nach der Zutatenliste ausgewählt. Bei Unverträglichkeit immer die Packungen prüfen.',
  'ohne-laktose': 'Nur nach der Zutatenliste ausgewählt. Bei Unverträglichkeit immer die Packungen prüfen.',
  'ohne-nuesse': 'Nur nach der Zutatenliste ausgewählt. Bei einer Allergie immer die Packungen prüfen, auch auf Spuren.',
};
const capital = (text) => (text.startsWith('vom ') ? 'Balkan' : text[0].toUpperCase() + text.slice(1));
const NAMES = { was: new Map(COURSES.map(([key, name]) => [key, name])), wann: new Map(TIMES), fuer: new Map(WISHES) };
const nameOf = (group, key) => (group === 'mein' ? MINE[key] : (NAMES[group]?.get(key) ?? capital(key)));

const EMPTY = { suche: '', was: null, woher: null, wann: null, fuer: [], mein: null };
export function readQuery(text = '') {
  const params = new URLSearchParams(text);
  return { suche: params.get('suche') ?? '', was: params.get('was'), woher: params.get('woher'), wann: params.get('wann'), fuer: (params.get('fuer') ?? '').split(',').filter(Boolean), mein: Object.hasOwn(MINE, params.get('mein') ?? '') ? params.get('mein') : null };
}
export function writeQuery(wanted) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...EMPTY, ...wanted })) if (value?.length) params.set(key, String(value));
  return params.toString().replaceAll('%2C', ',');
}
const linkTo = (wanted) => `#suche?${writeQuery(wanted)}`;

const cache = new Map();
export const forgetPages = () => cache.clear();
const keyOf = (path) => `${data.user?.name ?? ''}|${path}`;
const known = (path) => cache.get(keyOf(path));
export async function fetchOnce(path) {
  const key = keyOf(path);
  if (cache.has(key)) return cache.get(key);
  const answer = await call('GET', path);
  cache.set(key, answer);
  return answer;
}

const TINTS = ['corn', 'leaf', 'rose', 'sky', 'clay', 'lilac'];
const tintFor = (id) => TINTS[[...id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % TINTS.length];

function shot({ id, icons, picture }, eager = false) {
  if (picture) return element('span', { className: 'shot' }, element('img', { src: `gerichtbilder/${id}.webp`, alt: '', loading: eager ? 'eager' : 'lazy', decoding: 'async' }), eager ? element('small', { textContent: PHOTOS.has(id) ? 'Foto' : 'KI-Bild' }) : null);
  return element('span', { className: `shot drawn ${tintFor(id)}` }, (icons.length ? icons : ['topf']).map((file) => food(file, !eager)));
}

const inWords = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} und ${names.at(-1)}` : names[0]);

function factOf({ minutes, values, here, need, saves }, wishes = []) {
  if (need) return `${saves ? `Mit ${inWords(saves)}, ` : ''}${here === need ? 'alles\u00a0da' : `${here}\u00a0von\u00a0${need} Zutaten\u00a0da`}`.replace(/^a/, 'A');
  const parts = [showMinutes(minutes)];
  if (values?.kind === 'Portion') {
    if (wishes.includes('proteinreich')) parts.push(`${values.protein} g Eiweiß`);
    else if (wishes.includes('lowcarb') || wishes.includes('keto')) parts.push(`${values.carbs} g Kohlenhydrate`);
    else if (wishes.includes('kalorienarm')) parts.push(`${values.kcal} kcal`);
  }
  return parts.filter(Boolean).join(', ');
}

export const dish = (recipe, wishes) =>
  element('li', {}, element('a', { className: 'dish', href: `#rezept/${recipe.id}` }, shot(recipe), data.saved.includes(recipe.id) ? element('span', { className: 'kept', title: 'Gemerkt' }, icon('heart')) : null, element('b', { textContent: recipe.title }), element('small', { textContent: factOf(recipe, wishes) })));

function searchBox(value, submit, typed) {
  const input = element('input', { type: 'search', value, placeholder: 'Gericht oder Zutat', ariaLabel: 'Rezepte suchen', enterKeyHint: 'search', maxLength: 100, autocomplete: 'off' });
  const form = element('form', { className: 'seek', role: 'search' }, icon('search'), input, element('button', { type: 'submit', className: 'button', textContent: 'Suchen' }));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submit(input.value.trim());
    if (matchMedia('(hover: none)').matches) input.blur();
  });
  if (typed) {
    let wait = 0;
    input.addEventListener('input', () => {
      clearTimeout(wait);
      wait = setTimeout(() => typed(input.value.trim()), 280);
    });
  }
  return form;
}

function shelfRow(title, link, recipes, wishes) {
  if (!recipes.length) return null;
  return element('section', { className: 'strip' }, element('div', { className: 'over' }, element('h2', { textContent: title }), element('a', { className: 'link', href: link }, 'Alle zeigen')), element('ul', { className: 'dishes slide' }, recipes.map((recipe) => dish(recipe, wishes))));
}

const problemCard = (error, again) => {
  const button = element('button', { type: 'button', className: 'button quiet', textContent: 'Noch einmal versuchen' });
  button.addEventListener('click', again);
  return element('div', { className: 'card line' }, element('p', { className: 'problem', role: 'alert', textContent: error.message }), button);
};

function reminder() {
  const entries = urgent();
  if (!entries.length) return null;
  const shown = entries.slice(0, entries.length > 6 ? 5 : 6);
  const dishes = element('div', { className: 'cookable' });
  const node = element(
    'section',
    { className: 'remind' },
    element(
      'div',
      { className: 'what-soon' },
      element('h2', { textContent: 'Läuft bald ab' }),
      element(
        'ul',
        {},
        shown.map((entry) => element('li', {}, picture(entry.name, entry.group), element('b', { textContent: entry.name }), element('span', { textContent: daysLabel(entry) }))),
        entries.length > shown.length ? element('li', { className: 'more', textContent: `und ${entries.length - shown.length} weitere` }) : null,
      ),
      element('a', { className: 'button', href: '#vorrat', textContent: 'Zum Vorrat' }),
    ),
    dishes,
  );
  const fill = (recipes) => dishes.replaceChildren(...(recipes.length ? [element('div', { className: 'over' }, element('h3', { textContent: 'Das kannst du damit kochen' }), element('a', { className: 'link', href: linkTo({ mein: 'bald' }), textContent: 'Alle zeigen' })), element('ul', { className: 'dishes slide' }, recipes.map((recipe) => dish(recipe)))] : []));
  return { node, fill };
}

export function recipesPage(go) {
  const remind = reminder();
  const rows = element('div', { className: 'strips' });
  const mine = element('div', { className: 'strips mine' });
  const count = element('p', {});
  const quick = [['schnell', 'Schnell gemacht'], ['vegetarisch', 'Vegetarisch'], ['proteinreich', 'Proteinreich'], ['lowcarb', 'Low Carb']];
  const fill = async () => {
    try {
      const start = await fetchOnce('rezepte/start');
      count.textContent = `${start.size.toLocaleString('de-DE')} Rezepte zum Nachkochen`;
      remind?.fill(start.bald);
      mine.replaceChildren(...[shelfRow(MINE.vorrat, linkTo({ mein: 'vorrat' }), start.vorrat)].filter(Boolean));
      rows.replaceChildren(
        ...[
          shelfRow('Jetzt in Saison', linkTo({ wann: 'jetzt' }), start.saison),
          shelfRow('In 30 Minuten fertig', linkTo({ fuer: ['schnell'] }), start.schnell),
          shelfRow('Viel Eiweiß', linkTo({ fuer: ['proteinreich'] }), start.proteinreich, ['proteinreich']),
          shelfRow('Vegetarisch', linkTo({ fuer: ['vegetarisch'] }), start.vegetarisch),
        ].filter(Boolean),
      );
    } catch (error) {
      rows.replaceChildren(problemCard(error, fill));
    }
  };
  const page = element(
    'div',
    { className: 'kitchen' },
    element(
      'section',
      { className: 'hero field' },
      element('h1', { tabIndex: -1, textContent: 'Was kochst du heute?' }),
      count,
      searchBox('', (suche) => go(linkTo({ suche }))),
      element('div', { className: 'pills' }, quick.map(([key, name]) => element('a', { className: 'pill', href: linkTo({ fuer: [key] }), textContent: name })), element('a', { className: 'pill', href: '#suche?filter=offen' }, icon('sliders'), 'Alle Filter')),
      element('div', { className: 'shelf', ariaHidden: 'true' }, ['aubergine', 'nudeln', 'tomate', 'lachs', 'brokkoli', 'ei', 'paprika'].map((file) => food(file, false))),
    ),
    remind?.node,
    data.saved.length ? element('a', { className: 'card keepsake', href: linkTo({ mein: 'gemerkt' }) }, icon('heart'), element('b', { textContent: 'Gemerkt' }), element('span', { textContent: data.saved.length === 1 ? '1 Rezept' : `${data.saved.length} Rezepte` }), icon('next')) : null,
    mine,
    element('nav', { className: 'courses', ariaLabel: 'Nach Art' }, COURSES.map(([key, name, file, tint]) => element('a', { className: `course ${tint}`, href: linkTo({ was: key }) }, food(file, false), element('b', { textContent: name })))),
    rows,
  );
  fill();
  return page;
}

function choices(title, group, entries, wanted, counts, choose, more) {
  const chosen = (key) => (group === 'fuer' ? wanted.fuer.includes(key) : wanted[group] === key);
  const button = ([key, name]) => {
    const count = counts?.[group]?.[key] ?? 0;
    const node = element('button', { type: 'button', className: 'pill', ariaPressed: String(chosen(key)), disabled: Boolean(counts) && !count && !chosen(key) }, name, counts && !chosen(key) ? element('small', { textContent: count.toLocaleString('de-DE') }) : null);
    node.dataset.key = `${group}:${key}`;
    node.addEventListener('click', () => choose(group, key));
    return node;
  };
  const rest = more?.filter(([key]) => counts?.[group]?.[key] || chosen(key)) ?? [];
  const extra = rest.length ? element('details', { open: rest.some(([key]) => chosen(key)) }, element('summary', { textContent: 'Weitere Länder' }), element('div', { className: 'pills' }, rest.map(button))) : null;
  return element('fieldset', { className: 'ask' }, element('legend', { textContent: title }), element('div', { className: 'pills' }, entries.map(button)), extra);
}

function filterPanel(wanted, counts, choose) {
  const others = Object.keys(counts?.woher ?? {}).filter((land) => !LANDS.includes(land)).sort((a, b) => a.localeCompare(b, 'de'));
  if (wanted.woher && !LANDS.includes(wanted.woher) && !others.includes(wanted.woher)) others.push(wanted.woher);
  return [
    choices('Was?', 'was', COURSES, wanted, counts, choose),
    choices('Worauf achtest du?', 'fuer', WISHES, wanted, counts, choose),
    choices('Wann?', 'wann', TIMES, wanted, counts, choose),
    choices('Woher?', 'woher', LANDS.map((land) => [land, capital(land)]), wanted, counts, choose, others.map((land) => [land, capital(land)])),
  ];
}

export function searchPage(text, signIn) {
  const wanted = readQuery(text);
  if (wanted.mein && !data.user) return signIn();
  let shown = [];
  let found = null;
  let turn = 0;

  const side = element('aside', { className: 'filters', ariaLabel: 'Filter' });
  const sheet = element('dialog', { className: 'sheet', ariaLabel: 'Filter' });
  const inner = element('div', { className: 'filters' });
  const close = element('button', { type: 'button', className: 'button main' });
  close.addEventListener('click', () => sheet.close());
  const clear = element('button', { type: 'button', className: 'button quiet', textContent: 'Zurücksetzen' });
  clear.addEventListener('click', () => {
    clearFilters();
    close.focus();
  });
  sheet.append(inner, element('div', { className: 'foot' }, clear, close));
  sheet.addEventListener('click', (event) => event.target === sheet && sheet.close());

  const heading = element('h1', { tabIndex: -1 });
  const active = element('div', { className: 'pills active' });
  const note = element('div', { className: 'notes' });
  const list = element('ul', { className: 'dishes' });
  const tail = element('div', { className: 'tail' });
  const status = element('p', { className: 'found', role: 'status' });
  const open = element('button', { type: 'button', className: 'button quiet open-filters' }, icon('sliders'), 'Filter');
  open.addEventListener('click', () => sheet.showModal());

  const path = (from) => `rezepte?${writeQuery(wanted)}${from ? `&ab=${from}` : ''}`;
  const hasFilters = () => Boolean(wanted.was || wanted.woher || wanted.wann || wanted.fuer.length);
  const clearFilters = () => {
    Object.assign(wanted, { was: null, woher: null, wann: null, fuer: [] });
    refresh();
  };
  const reset = () => {
    wanted.suche = '';
    box.querySelector('input').value = '';
    clearFilters();
  };

  function choose(group, key) {
    if (group === 'fuer') wanted.fuer = wanted.fuer.includes(key) ? wanted.fuer.filter((wish) => wish !== key) : [...wanted.fuer, key];
    else wanted[group] = wanted[group] === key ? null : key;
    refresh(`${group}:${key}`);
  }

  function draw(focus) {
    const chips = ['mein', 'was', 'woher', 'wann'].filter((group) => wanted[group]).map((group) => [group, wanted[group]]);
    chips.push(...wanted.fuer.map((wish) => ['fuer', wish]));
    const first = chips[0] && nameOf(...chips[0]);
    heading.textContent = wanted.suche ? `„${wanted.suche}“` : wanted.mein ? MINE[wanted.mein] : chips.length === 1 ? first : wanted.was ? nameOf('was', wanted.was) : chips.length ? 'Passende Rezepte' : 'Alle Rezepte';
    active.replaceChildren(
      ...chips
        .filter(([group]) => group !== 'mein')
        .map(([group, key]) => {
          const node = element('button', { type: 'button', className: 'pill on', ariaLabel: `${nameOf(group, key)} entfernen` }, nameOf(group, key), icon('close'));
          node.addEventListener('click', () => choose(group, key));
          return node;
        }),
    );
    if (active.children.length > 1) {
      const all = element('button', { type: 'button', className: 'link', textContent: 'Alle entfernen' });
      all.addEventListener('click', clearFilters);
      active.append(all);
    }
    clear.disabled = !hasFilters();
    if (page.isConnected) showTitle(heading.textContent);
    note.replaceChildren(...(found?.instead ? [element('p', { className: 'instead' }, `Zu „${wanted.suche}“ gibt es nichts. Du siehst Rezepte mit `, element('b', { textContent: `„${found.instead}“` }), '.')] : []), ...[...new Set(wanted.fuer.map((wish) => RULES[wish]).filter(Boolean))].map((rule) => element('p', { textContent: rule })));
    if (!found) {
      side.replaceChildren(...filterPanel(wanted, null, choose));
      inner.replaceChildren(...filterPanel(wanted, null, choose));
      close.textContent = 'Rezepte zeigen';
      return;
    }
    status.textContent = found.count === 1 ? '1 Rezept' : `${found.count.toLocaleString('de-DE')} Rezepte`;
    close.textContent = found.count ? `${status.textContent} zeigen` : 'Kein Rezept passt';
    side.replaceChildren(...filterPanel(wanted, found.counts, choose));
    const top = sheet.scrollTop;
    inner.replaceChildren(...filterPanel(wanted, found.counts, choose));
    if (focus) (sheet.open ? inner : side).querySelector(`[data-key="${focus}"]`)?.focus({ preventScroll: true });
    if (sheet.open) sheet.scrollTop = top;
    list.replaceChildren(...shown.map((recipe) => dish(recipe, wanted.fuer)));
    tail.replaceChildren();
    if (!found.count) tail.append(nothing());
    else if (shown.length < found.count) {
      const more = element('button', { type: 'button', className: 'button quiet', textContent: 'Mehr zeigen' });
      more.addEventListener('click', async () => {
        more.disabled = true;
        const before = shown.length;
        try {
          const next = await call('GET', path(before));
          shown.push(...next.recipes);
          draw();
          list.children[before]?.querySelector('a').focus({ preventScroll: true });
        } catch (error) {
          more.disabled = false;
          toast(error.message);
        }
      });
      tail.append(more);
    }
  }

  function nothing() {
    const only = wanted.mein && !wanted.suche && !wanted.was && !wanted.woher && !wanted.wann && !wanted.fuer.length;
    const text = only ? { gemerkt: 'Tippe bei einem Rezept auf „Merken“, dann findest du es hier wieder.', vorrat: 'Lies einen Kassenbon ein oder trag deinen Vorrat ein. Danach stehen hier Rezepte, für die du das meiste schon da hast.', bald: 'Gerade läuft nichts ab, wofür es ein passendes Rezept gibt.' }[wanted.mein] : hasFilters() ? 'Nimm einen Filter heraus oder such nach einer einzelnen Zutat.' : 'Prüf die Schreibweise oder such nach einer einzelnen Zutat.';
    const node = element('div', { className: 'empty card' }, food(only && wanted.mein !== 'gemerkt' ? 'korb' : 'topf', false), element('h2', { textContent: only ? 'Hier ist noch nichts' : 'Dazu gibt es kein Rezept' }), element('p', { textContent: text }));
    if (only) node.append(element('a', { className: 'button', href: wanted.mein === 'gemerkt' ? '#rezepte' : '#vorrat', textContent: wanted.mein === 'gemerkt' ? 'Rezepte ansehen' : 'Zum Vorrat' }));
    else {
      const button = element('button', { type: 'button', className: 'button', textContent: !hasFilters() ? 'Suche zurücksetzen' : wanted.suche ? 'Alles zurücksetzen' : 'Filter zurücksetzen' });
      button.addEventListener('click', reset);
      node.append(button);
    }
    return node;
  }

  async function refresh(focus) {
    const mine = ++turn;
    history.replaceState(history.state, '', linkTo(wanted));
    const key = path(0);
    try {
      if (!known(key)) list.classList.add('busy');
      const answer = await fetchOnce(key);
      if (mine !== turn) return;
      found = answer;
      shown = answer.recipes;
      draw(focus);
    } catch (error) {
      if (mine === turn) tail.replaceChildren(problemCard(error, () => refresh()));
    } finally {
      if (mine === turn) list.classList.remove('busy');
    }
  }

  const typed = (suche) => {
    if (suche === wanted.suche) return;
    wanted.suche = suche;
    refresh();
  };
  const box = searchBox(wanted.suche, typed, typed);
  const page = element(
    'div',
    { className: 'finder' },
    element('div', { className: 'finder-top' }, element('a', { className: 'link back', href: '#rezepte' }, icon('back'), 'Alle Kategorien'), box),
    side,
    element('section', { className: 'results' }, element('div', { className: 'over' }, element('div', {}, heading, status), open), active, note, list, tail),
    sheet,
  );
  draw();
  const ready = known(path(0));
  if (ready) {
    found = ready;
    shown = ready.recipes;
    draw();
  } else refresh();
  if (/(?:^|&)filter=offen/.test(text)) {
    history.replaceState(history.state, '', linkTo(wanted));
    setTimeout(() => open.offsetParent && !sheet.open && sheet.showModal());
  }
  return page;
}

const portionsOf = new Map();
export const factorOf = (recipe) => (recipe.servings.count ? (portionsOf.get(recipe.id) ?? recipe.servings.count) / recipe.servings.count : (portionsOf.get(recipe.id) ?? 1));
export const loadRecipe = (id) => fetchOnce(`rezepte/${id}`);

const lineOf = (item, factor) => {
  const { amount, text } = scaled(item, factor);
  return amount ? `${amount} ${text}` : text;
};

export function marked(text, title) {
  const times = timesIn(text);
  const parts = [];
  let at = 0;
  for (const { at: from, text: words, seconds, until } of times) {
    const button = element('button', { type: 'button', className: 'time', title: 'Timer starten' }, icon('clock'), words);
    button.addEventListener('click', () => startTimer({ title, words, seconds, until }));
    parts.push(text.slice(at, from), button);
    at = from + words.length;
  }
  return [...parts, text.slice(at)];
}

const SAFE = { 'ohne-gluten': 'glutenhaltige Zutaten', 'ohne-laktose': 'laktosehaltige Zutaten', 'ohne-nuesse': 'Nüsse' };
const LABELS = [['vegan', 'Vegan'], ['vegetarisch', 'Vegetarisch'], ['ohne-schwein', 'Ohne Schweinefleisch'], ['proteinreich', 'Proteinreich'], ['keto', 'Keto'], ['lowcarb', 'Low Carb'], ['kalorienarm', 'Kalorienarm']];

function labels({ tags, country, courses }) {
  const skip = new Set([tags.includes('vegan') && 'vegetarisch', tags.includes('vegetarisch') && 'ohne-schwein', tags.includes('keto') && 'lowcarb'].filter(Boolean));
  const found = LABELS.filter(([key]) => tags.includes(key) && !skip.has(key)).map(([key, name]) => [linkTo({ fuer: [key] }), name]);
  const course = COURSES.find(([key]) => key === courses[0]);
  if (country) found.unshift([linkTo({ woher: country }), capital(country)]);
  if (course) found.unshift([linkTo({ was: course[0] }), course[1]]);
  return element('div', { className: 'pills' }, found.slice(0, 6).map(([href, name]) => element('a', { className: 'pill', href, textContent: name })));
}

function safety({ tags, careful }) {
  const safe = Object.keys(SAFE).filter((tag) => tags.includes(tag));
  if (!safe.length) return null;
  const check = [...new Set(safe.flatMap((tag) => careful[tag] ?? []))];
  const names = safe.map((tag) => SAFE[tag]);
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} und ${names.at(-1)}` : names[0];
  return element('p', { className: 'small', textContent: `Laut Zutatenliste ohne ${list}. ${check.length ? `Packung prüfen: ${check.join(', ')}.` : 'Bei einer Allergie trotzdem die Packungen prüfen.'}` });
}

const outside = (href, text) => element('a', { href, target: '_blank', rel: 'noreferrer', textContent: text });

function pictureNote({ id, picture }) {
  if (!picture) return [];
  const photo = PHOTOS.get(id);
  const template = TEMPLATES.get(id);
  if (template) return [' Das Bild hat eine KI nach einem ', outside(template.page, 'Foto'), ` von ${template.by} auf Pixabay gemalt, dein Gericht kann anders aussehen.`];
  if (!photo) return [' Das Bild hat eine KI erzeugt, dein Gericht kann anders aussehen.'];
  return [' Das ', outside(photo.page, 'Foto'), photo.by ? ` ist von ${photo.by} auf Pixabay` : ' ist von Pixabay', ', dein Gericht kann anders aussehen.'];
}

function sourceOf({ id, own, title, date, picture }) {
  const drawn = pictureNote({ id, picture });
  if (own) return element('p', { className: 'source' }, 'Eigenes Rezept der Kochapp, von einer KI geschrieben und noch nicht nachgekocht. Schmeck ab und verlass dich auf dein Gefühl.', ...drawn);
  return element(
    'p',
    { className: 'source' },
    'Quelle: ',
    outside(`https://www.kochwiki.org/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}`, `„${title}“ im Koch-Wiki`),
    `${date ? `, Stand ${new Date(date).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}` : ''}. Text der `,
    outside(`https://www.kochwiki.org/w/index.php?title=${encodeURIComponent(title.replaceAll(' ', '_'))}&action=history`, 'Koch-Wiki-Autoren'),
    ' unter ',
    outside('https://creativecommons.org/licenses/by-sa/3.0/deed.de', 'CC BY-SA 3.0'),
    ', für die App umgestellt.',
    ...drawn,
  );
}

export function recipePage(id, needAccount) {
  const page = element('article', { className: 'recipe' }, element('p', { className: 'wait', textContent: 'Das Rezept wird geholt.' }));
  const draw = (recipe) => {
    const { servings } = recipe;
    const items = element('div', { className: 'items' });
    const toList = element('button', { type: 'button', className: 'button quiet' });
    const adjust = element('button', { type: 'button', className: 'button quiet adjust', hidden: true });
    const portion = element('output', {});
    const home = atHome();
    if (!portionsOf.has(id) && servings.count && portionsOn(id)) portionsOf.set(id, portionsOn(id));
    const amountNow = () => portionsOf.get(id) ?? servings.count ?? 1;
    const refresh = () => {
      const factor = factorOf(recipe);
      portion.textContent = servings.count ? `${amountNow()} ${servings.kind === 'Stück' ? 'Stück' : amountNow() === 1 ? 'Portion' : 'Portionen'}` : amountNow() === 1 ? 'Einfache Menge' : `${amountNow()}-fache Menge`;
      items.replaceChildren(
        ...recipe.groups.flatMap(({ title, items: entries }) => [
          title ? element('h3', { textContent: title }) : null,
          element(
            'ul',
            {},
            entries.map((item) => {
              const { amount, text } = scaled(item, factor);
              const stock = home(item.name);
              return element('li', {}, element('b', { textContent: amount }), element('span', {}, text, stock ? element('em', { textContent: `${homeName(stock, text)}im Vorrat`, title: `Seit ${showDate(stock.bought)}` }) : null));
            }),
          ),
        ].filter(Boolean)),
      );
      const same = isOn(id) && (portionsOn(id) === null || portionsOn(id) === Math.round(amountNow()));
      toList.replaceChildren(icon(same ? 'check' : 'list'), same ? 'Zur Einkaufsliste' : isOn(id) ? 'Liste anpassen' : 'Auf die Einkaufsliste');
      toList.dataset.same = same ? 'ja' : '';
      adjust.hidden = same || !isOn(id);
      adjust.replaceChildren(icon('list'), `Einkaufsliste auf ${portion.textContent} anpassen`);
    };
    const write = () => {
      const count = addRecipe(recipe, factorOf(recipe), lineOf);
      refresh();
      dispatchEvent(new Event('liste'));
      toast(`${many(count)} ${count === 1 ? 'steht' : 'stehen'} auf deiner Einkaufsliste.`);
    };
    toList.addEventListener('click', () => (toList.dataset.same ? void (location.hash = '#liste') : write()));
    adjust.addEventListener('click', write);
    const step = (change) => () => {
      const next = amountNow() + change * (servings.kind === 'Stück' && servings.count >= 10 ? Math.max(1, Math.round(servings.count / 4)) : 1);
      if (next < 1 || next > 200) return;
      portionsOf.set(id, next);
      refresh();
    };
    const less = element('button', { type: 'button', ariaLabel: 'Weniger' }, icon('minus'));
    const more = element('button', { type: 'button', ariaLabel: 'Mehr' }, icon('plus'));
    less.addEventListener('click', step(-1));
    more.addEventListener('click', step(1));

    const keep = element('button', { type: 'button', className: 'button quiet keep' });
    const drawKeep = () => {
      const kept = data.saved.includes(id);
      keep.ariaPressed = String(kept);
      keep.replaceChildren(icon('heart'), kept ? 'Gemerkt' : 'Merken');
    };
    keep.addEventListener('click', async () => {
      const save = async (kept) => {
        await keepRecipe(id, kept);
        forgetPages();
        cache.set(keyOf(`rezepte/${id}`), recipe);
      };
      if (!data.user) {
        return needAccount(`Mit einem Konto merkt sich die App „${recipe.title}“ für dich.`, async () => {
          await save(true);
          toast(`Gemerkt: ${recipe.title}.`);
        });
      }
      keep.disabled = true;
      try {
        await save(!data.saved.includes(id));
        drawKeep();
      } catch (error) {
        toast(error.message);
      }
      keep.disabled = false;
      keep.focus();
    });
    drawKeep();
    refresh();

    const { values } = recipe;
    const facts = [recipe.time || showMinutes(recipe.minutes), recipe.level && { leicht: 'einfach', mittel: 'mittelschwer', schwer: 'anspruchsvoll' }[recipe.level]].filter(Boolean);
    let number = 0;
    page.replaceChildren(
      ...[
        element('button', { type: 'button', className: 'link back', onclick: () => (history.length > 1 && history.state?.inside ? history.back() : (location.hash = '#rezepte')) }, icon('back'), 'Zurück'),
        element(
          'section',
          { className: 'plate field' },
          shot(recipe, true),
          element(
            'div',
            { className: 'title' },
            element('h1', { tabIndex: -1, textContent: recipe.title }),
            facts.length ? element('p', { className: 'facts' }, icon('clock'), facts.join(', ')) : null,
            element('div', { className: 'actions' }, element('a', { className: 'button main', href: `#kochen/${id}` }, icon('play'), 'Kochen'), keep, toList),
            recipe.intro ? element('p', { className: 'intro', textContent: recipe.intro }) : null,
            labels(recipe),
            values ? element('p', { className: 'small', textContent: `Etwa ${values.kcal} kcal, ${values.protein} g Eiweiß, ${values.carbs} g Kohlenhydrate und ${values.fat} g Fett je ${values.kind}, geschätzt.` }) : null,
          ),
        ),
        element('section', { className: 'needs card' }, element('div', { className: 'over' }, element('h2', { textContent: 'Zutaten' }), element('div', { className: 'stepper' }, less, portion, more)), adjust, items, safety(recipe)),
        element(
          'section',
          { className: 'steps' },
          element('h2', { textContent: 'Zubereitung' }),
          recipe.steps.map(({ title, steps }) => [title ? element('h3', { textContent: title }) : null, element('ol', { start: number + 1 }, steps.map((text) => (number++, element('li', {}, element('p', {}, marked(text, recipe.title)), hint(text)))))]).flat(),
          recipe.sides.length ? [element('h3', { textContent: 'Dazu passt' }), element('p', { textContent: recipe.sides.join(', ') })] : null,
        ),
        sourceOf(recipe),
      ],
    );
    if (page.isConnected) showTitle(recipe.title);
  };
  const ready = known(`rezepte/${id}`);
  if (ready) draw(ready);
  else
    loadRecipe(id)
      .then(draw)
      .catch((error) => page.replaceChildren(element('a', { className: 'link back', href: '#rezepte' }, icon('back'), 'Alle Rezepte'), element('div', { className: 'card line' }, element('p', { className: 'problem', role: 'alert', textContent: error.message }))));
  return page;
}

const degrees = ({ degrees: from, to }) => `${from}${to ? `–${to}` : ''} °C`;
export function ovenText(text) {
  const oven = ovenIn(text);
  if (!oven) return null;
  return { main: degrees(oven.main), mode: oven.main.mode, other: oven.other && `${degrees(oven.other)} ${oven.other.mode === 'Umluft' ? 'bei Umluft' : 'bei Ober-/Unterhitze'}`, rule: oven.rule };
}

function hint(text) {
  const oven = ovenText(text);
  const heat = heatIn(text)[0];
  const parts = [oven?.other && oven.rule ? `${oven.other} (Faustregel)` : null, heat ? `${heat.name}: am Herd etwa Stufe ${heat.stage} von 9` : null].filter(Boolean);
  return parts.length ? element('small', { textContent: `${parts.join('. ')}.` }) : null;
}
