import { pictureFile } from './bilder.js';
import { searchFood } from './bon-seite.js';
import { FORGET, addDays, isTooOld, mustAsk, today } from './haltbar.js';
import { $, element, food, icon, many, picture, showDate, soft, toast } from './hilfen.js';
import { dish, fetchOnce, forgetPages } from './rezept-seiten.js';
import { data } from './speicher.js';
import { daysLabel, freeze, newEntry, put, readTyped, shelves, thaw, useUp } from './vorrat.js';

const PARTS = [
  ['bald', 'Läuft bald ab', ''],
  ['offen', 'Datum fehlt', 'Frisches Fleisch und Fisch schätzt die App nicht. Tippe darauf und trag das Datum von der Packung ein.'],
  ['vorbei', 'Datum vorbei', 'Steht „mindestens haltbar bis“ auf der Packung, ist vieles noch gut: ansehen, riechen, probieren. Bei „zu verbrauchen bis“ gehört es in den Müll.'],
  ['spaeter', 'Hält noch', ''],
  ['frost', 'Im Gefrierfach', ''],
  ['lang', 'Hält lange', ''],
];
const QUICK = [['Heute', 0], ['Morgen', 1], ['In 3 Tagen', 3], ['In 1 Woche', 7]];
let landed = null;

async function change(work, redraw) {
  try {
    await work();
    forgetPages();
    redraw();
    return true;
  } catch (error) {
    if (error.status === 401) location.hash = '#anmelden';
    toast(error.message);
    return false;
  }
}

async function finish(entry, redraw) {
  if (!(await change(() => useUp(entry), redraw))) return;
  toast(`Aus dem Vorrat genommen: ${entry.name}.`, { name: 'Rückgängig', work: () => change(() => put([entry]), redraw) });
}

function jar(entry, redraw) {
  const days = entry.frozen ? '' : mustAsk(entry) && !entry.until ? 'eintragen' : daysLabel(entry);
  const button = element(
    'button',
    { type: 'button', className: 'jar' },
    element('span', { className: 'stand' }, food(pictureFile(entry.name, entry.group)), entry.count > 1 ? element('i', { textContent: `${entry.count}×` }) : null),
    element('span', { className: 'tag' }, element('b', { textContent: soft(entry.name) }), days ? element('small', { textContent: days }) : null),
  );
  button.dataset.entry = entry.id;
  button.addEventListener('click', () => edit(entry, redraw));
  return element('li', { className: entry.id === landed ? 'landed' : '' }, button);
}

function edit(start, redraw) {
  const dialog = $('dialog');
  let entry = start;
  let after = null;
  let wrong = false;
  const close = () => dialog.close();
  const isChanged = () => JSON.stringify(entry) !== JSON.stringify(start);
  const ask = mustAsk(entry);
  const date = element('input', { type: 'date', id: 'until', min: addDays(today(), -FORGET), max: '2099-12-31' });
  const note = element('p', { className: 'small' });
  const quick = element('div', { className: 'pills' });
  const frost = element('input', { type: 'checkbox', className: 'take', id: 'frost' });
  const when = element('div', { className: 'when' }, element('label', { htmlFor: 'until', textContent: 'Haltbar bis' }), date, quick);
  const count = element('output', { ariaLabel: 'Anzahl' });
  const draw = () => {
    if (!wrong) date.value = entry.until ?? '';
    note.className = wrong ? 'problem' : 'small';
    note.role = wrong ? 'alert' : null;
    frost.checked = entry.frozen;
    when.hidden = entry.frozen;
    count.textContent = entry.count;
    note.textContent = wrong
      ? 'Das Datum liegt zu weit zurück. Stimmt das Jahr?'
      : entry.frozen
      ? 'Für Gefrorenes kommt keine Erinnerung.'
      : start.frozen
        ? 'Aufgetautes am besten innerhalb eines Tages verbrauchen.'
        : entry.sure
          ? ''
          : ask
            ? 'Das Datum steht auf der Packung. Fleisch und Fisch schätzt die App nicht.'
            : entry.until
              ? 'Geschätzt ab dem Einkauf. Genauer ist das Datum auf der Packung.'
              : 'Hält lange. Mit einem Datum erinnert dich die App.';
    quick.replaceChildren(
      ...QUICK.map(([name, days]) => {
        const until = addDays(today(), days);
        const button = element('button', { type: 'button', className: 'pill', ariaPressed: String(!wrong && entry.until === until), textContent: name });
        button.addEventListener('click', () => {
          wrong = false;
          entry = { ...entry, until, sure: true };
          draw();
          quick.children[QUICK.findIndex(([, other]) => other === days)].focus();
        });
        return button;
      }),
    );
  };
  date.addEventListener('change', () => {
    wrong = Boolean(date.value) && (isTooOld(date.value) || date.value > date.max);
    if (wrong) return draw();
    entry = date.value ? { ...entry, until: date.value, sure: true } : { ...entry, until: start.sure ? null : start.until, sure: false };
    draw();
  });
  frost.addEventListener('change', () => {
    wrong = false;
    entry = frost.checked ? freeze(entry) : start.frozen ? thaw(entry) : { ...entry, frozen: false };
    draw();
  });
  const stepper = (sign, label, by) => {
    const button = element('button', { type: 'button', textContent: sign, ariaLabel: label });
    button.addEventListener('click', () => {
      entry = { ...entry, count: Math.min(99, Math.max(1, entry.count + by)) };
      draw();
    });
    return button;
  };
  const closer = element('button', { type: 'button', className: 'round', ariaLabel: 'Schließen' }, icon('close'));
  closer.addEventListener('click', close);
  const used = element('button', { type: 'button', className: 'button quiet', textContent: 'Aufgebraucht' });
  used.addEventListener('click', () => {
    after = () => finish(start, redraw);
    close();
  });
  const form = element(
    'form',
    { method: 'dialog', className: 'stock-sheet' },
    element('div', { className: 'sheet-top' }, picture(entry.name, entry.group), element('div', {}, element('h2', { id: 'edit-title', tabIndex: -1, autofocus: true, textContent: entry.name }), element('p', { className: 'small', textContent: `${entry.purchase ? 'Gekauft' : 'Eingetragen'} am ${showDate(entry.bought)}` })), closer),
    when,
    note,
    element('label', { className: 'frost', htmlFor: 'frost' }, element('span', { textContent: 'Liegt im Gefrierfach' }), frost),
    element('div', { className: 'count' }, element('span', { textContent: 'Anzahl' }), stepper('−', 'Eins weniger', -1), count, stepper('+', 'Eins mehr', 1)),
    element('div', { className: 'pair' }, used, element('button', { type: 'submit', className: 'button main', textContent: 'Speichern' })),
    element('a', { className: 'link', href: `#suche?suche=${encodeURIComponent(entry.name.replace(/,.*/, ''))}`, textContent: `Rezepte mit ${entry.name}` }),
  );
  form.noValidate = true;
  form.addEventListener('submit', (event) => {
    if (wrong) {
      event.preventDefault();
      return date.focus();
    }
    if (isChanged()) after = () => change(() => put([entry]), redraw);
  });
  dialog.replaceChildren(form);
  dialog.onclick = (event) => {
    if (event.target === dialog && !isChanged() && !wrong) close();
  };
  dialog.onclose = async () => {
    await after?.();
    $(`[data-entry="${start.id}"]`)?.focus({ preventScroll: true });
  };
  draw();
  dialog.showModal();
}

function addField(redraw) {
  const input = element('input', { type: 'search', maxLength: 80, autocomplete: 'off', enterKeyHint: 'done', placeholder: 'Was hast du noch da?', ariaLabel: 'Zutat in den Vorrat eintragen' });
  const hits = element('div', { className: 'pills hits' });
  const add = async ({ name, group }) => {
    const entry = newEntry({ name, group }, readTyped(input.value).count);
    landed = entry.id;
    input.value = '';
    hits.replaceChildren();
    if (!(await change(() => put([entry]), redraw))) return;
    landed = null;
    if (mustAsk(entry)) return edit(entry, redraw);
    toast(`Im Vorrat: ${entry.name}${entry.until ? `, geschätzt haltbar bis ${showDate(entry.until)}` : ''}.`);
    if (matchMedia('(hover: hover)').matches) $('.stocking input')?.focus({ preventScroll: true });
  };
  const found = () => (readTyped(input.value).name ? searchFood(readTyped(input.value).name).slice(0, 6) : []);
  input.addEventListener('input', () =>
    hits.replaceChildren(
      ...found().map((hit) => {
        const button = element('button', { type: 'button', className: 'pill' }, food(pictureFile(hit.name, hit.group), false), hit.name, hit.group === 'Eigene' ? element('small', { textContent: 'eigene Zutat' }) : null);
        button.addEventListener('click', () => add(hit));
        return button;
      }),
    ),
  );
  const form = element('form', { className: 'seek' }, icon('plus'), input, element('button', { type: 'submit', className: 'button', textContent: 'Eintragen' }));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const [first] = found();
    if (first) add(first);
    else input.focus();
  });
  return element('div', { className: 'stocking' }, form, hits);
}

function ideas() {
  const list = element('ul', { className: 'dishes slide' });
  const node = element('section', { className: 'strip ideas' }, element('div', { className: 'over' }, element('h2', { textContent: 'Das kannst du damit kochen' }), element('a', { className: 'link', href: '#suche?mein=bald', textContent: 'Alle zeigen' })), list);
  fetchOnce('rezepte?mein=bald')
    .then(({ recipes }) => (recipes.length ? list.replaceChildren(...recipes.slice(0, 12).map((recipe) => dish(recipe))) : node.replaceChildren(element('p', { className: 'small', textContent: 'Dazu passt gerade kein Rezept. Trag noch ein paar Zutaten ein, dann findet sich mehr.' }))))
    .catch((error) => node.replaceChildren(element('p', { className: 'problem', role: 'alert', textContent: error.message })));
  return node;
}

function guestPage() {
  return element(
    'section',
    { className: 'larder' },
    element(
      'div',
      { className: 'fridge field guest' },
      element('h1', { tabIndex: -1, textContent: 'Dein Vorrat' }),
      element('p', { textContent: 'Mit einem Konto weiß die App, was du zu Hause hast. Sie sagt dir, was bald abläuft und was du daraus kochen kannst.' }),
      element('div', { className: 'actions' }, element('a', { className: 'button main', href: '#konto-neu', textContent: 'Konto erstellen' }), element('a', { className: 'button', href: '#anmelden', textContent: 'Anmelden' })),
      element(
        'ul',
        { className: 'board', ariaLabel: 'Beispiel' },
        [['Champignons', 'champignon', 'morgen', 'bald'], ['Sahne', 'milch', 'noch 2 Tage', 'bald'], ['Paprika', 'paprika', 'noch 5 Tage', '']].map(([name, file, days, state]) =>
          element('li', { className: state }, element('span', { className: 'jar' }, element('span', { className: 'stand' }, food(file, false)), element('span', { className: 'tag' }, element('b', { textContent: name }), element('small', { textContent: days })))),
        ),
      ),
    ),
  );
}

export function stockPage(redraw) {
  if (!data.user) return guestPage();
  const parts = shelves();
  const soon = parts.bald.length;
  const shelf = ([key, title, text]) =>
    parts[key].length ? element('section', { className: `level ${key}` }, element('h2', { textContent: title }), text ? element('p', { className: 'small', textContent: text }) : null, element('ul', { className: 'board' }, parts[key].map((entry) => jar(entry, redraw)))) : null;
  const first = PARTS.slice(0, 2).map(shelf).filter(Boolean);
  const rest = PARTS.slice(2).map(shelf).filter(Boolean);
  const count = data.stock.length;
  return element(
    'section',
    { className: 'larder' },
    element('div', {}, element('h1', { tabIndex: -1, textContent: 'Dein Vorrat' }), element('p', { className: 'found', role: 'status', textContent: count ? [many(count), soon ? `${soon === 1 ? 'eine läuft' : `${soon} laufen`} bald ab` : null, parts.offen.length ? `${parts.offen.length} ohne Datum` : null, soon || parts.offen.length ? null : 'keine läuft bald ab'].filter(Boolean).join(', ') : '' })),
    addField(redraw),
    first.length ? element('div', { className: `fridge field${first.length > 1 ? ' twin' : ''}` }, first) : null,
    soon ? ideas() : null,
    rest.length ? element('div', { className: 'fridge field' }, rest) : null,
    count
      ? null
      : element(
          'div',
          { className: 'empty card' },
          food('korb', false),
          element('h2', { textContent: 'Noch ist alles leer' }),
          element('p', { textContent: 'Lies einen Kassenbon ein, dann stehen die Zutaten von allein hier. Oder trag oben ein, was du noch da hast.' }),
          element('a', { className: 'button', href: '#bons', textContent: 'Kassenbon einlesen' }),
        ),
  );
}
