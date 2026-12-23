import { readReceipt } from './bon.js';
import { $, amount, element, icon, many, money, newId, picture, soft, today, twice } from './hilfen.js';
import { readFile } from './leser.js';
import { data, isKnown, savePurchase } from './speicher.js';
import { INGREDIENTS, OTHER, isIngredient, learnKey, simplify, translate } from './zutaten.js';

const STEPS = {
  laden: 'Die Texterkennung startet. Beim ersten Mal dauert das etwas länger.',
  lesen: 'Der Bon wird gelesen.',
  nachlesen: 'Das Foto ist schwierig, die App liest noch einmal nach.',
};
const NOTHING = 'Auf dem Bild war kein Bon zu erkennen. Leg ihn flach hin, sorg für gutes Licht und fotografiere ihn möglichst groß.';

let job = 0;
let photo = null;
let step = null;
let draft = null;
let changed = () => {};

export const hasDraft = () => draft;
export const isReading = () => step !== null;
export const onChange = (listener) => (changed = listener);

function setPhoto(blob) {
  if (photo) URL.revokeObjectURL(photo);
  photo = blob?.type.startsWith('image/') ? URL.createObjectURL(blob) : null;
}

export function dropDraft() {
  job++;
  step = null;
  draft = null;
  setPhoto(null);
}

export function stopReading() {
  if (isReading()) dropDraft();
}

export async function read(blob, sample = false) {
  dropDraft();
  const mine = job;
  setPhoto(blob);
  step = 'lesen';
  changed('start');
  try {
    const lines = await readFile(blob, (next) => {
      if (mine !== job) return;
      step = next;
      const text = $('.reading [role=status]');
      if (text) text.textContent = STEPS[next];
    });
    if (mine !== job) return;
    const found = readReceipt(lines);
    if (!found.items.length) throw new Error('empty');
    draft = {
      ...found,
      id: newId(),
      date: found.date ?? today(),
      fresh: true,
      sample,
      items: found.items.map((item) => {
        const { name, group, sure } = translate(item.name, data.learned);
        return { ...item, label: item.name, name, group, sure, taken: isIngredient(group), changed: false };
      }),
    };
    step = null;
    changed('done');
  } catch (error) {
    if (mine !== job) return;
    dropDraft();
    const unreadable = /decode|image|source|pdf|password/i.test(`${error.name} ${error.message}`);
    changed('failed', error.message === 'empty' ? NOTHING : unreadable ? 'Diese Datei lässt sich nicht öffnen. Nimm ein Foto als JPG oder PNG oder den Bon als PDF.' : 'Die Texterkennung ist nicht gestartet. Lade die Seite neu und versuch es noch einmal.');
  }
}

export function readingPage(cancel) {
  const stop = element('button', { type: 'button', className: 'button quiet', textContent: 'Abbrechen' });
  stop.addEventListener('click', cancel);
  return element(
    'section',
    { className: 'reading field' },
    element('div', { className: 'scan' }, photo ? element('img', { src: photo, alt: 'Dein Kassenbon' }) : element('div', { className: 'page' })),
    element('h1', { tabIndex: -1, textContent: 'Einen Moment' }),
    element('p', { role: 'status', textContent: STEPS[step] }),
    stop,
  );
}

const isOpen = (item) => !item.name && item.group !== OTHER;

function row(item, redraw) {
  const open = isOpen(item);
  const title = open ? 'Was ist das?' : (item.name ?? OTHER);
  const what = element(
    'button',
    { type: 'button', className: 'what' },
    picture(item.name, item.group),
    element('span', { className: 'names' }, element('b', { textContent: item.sure || open ? title : `${title}?` }), element('span', { className: 'print', textContent: item.label })),
    element('span', { className: 'numbers' }, element('span', { textContent: item.price === null ? '?' : money(item.price) }), element('small', { textContent: amount(item) })),
  );
  what.addEventListener('click', () => edit(item, redraw));
  const line = element('li', { className: open ? 'open' : item.sure ? '' : 'unsure' }, what);
  if (open || item.group === OTHER) {
    line.append(element('span', { className: 'take none' }, open ? icon('next') : null));
    return line;
  }
  const take = element('input', { type: 'checkbox', className: 'take', checked: item.taken, ariaLabel: `${title} übernehmen` });
  take.addEventListener('change', () => {
    item.taken = take.checked;
    line.classList.toggle('off', !item.taken);
    redraw(false);
  });
  line.classList.toggle('off', !item.taken);
  line.append(take);
  return line;
}

export function checkPage({ saved, needAccount, leave }) {
  const lists = element('div', { className: 'lists' });
  const save = element('button', { type: 'button', className: 'button main' });
  const problem = element('p', { className: 'problem', role: 'alert' });
  const date = element('input', { type: 'date', value: draft.date, max: today() });
  date.addEventListener('change', () => (draft.date = date.value || today()));

  const list = (title, note, items, redraw) => (items.length ? element('section', {}, element('h2', { textContent: title }), note ? element('p', { textContent: note }) : null, element('ul', { className: 'rows' }, items.map((item) => row(item, redraw)))) : null);

  function redraw(all = true, focus = null) {
    if (all) {
      const open = draft.items.filter(isOpen);
      const kitchen = draft.items.filter((item) => !isOpen(item) && isIngredient(item.group));
      const rest = draft.items.filter((item) => !isOpen(item) && !isIngredient(item.group));
      const wasOpen = $('details', lists)?.open || !kitchen.length;
      lists.replaceChildren(
        ...[
          list(open.length === 1 ? 'Einen Artikel kennt die App noch nicht' : `${open.length} Artikel kennt die App noch nicht`, 'Tippe darauf und sag, was es ist. Beim nächsten Bon weiß sie es.', open, redraw),
          list('Zutaten', '', kitchen, redraw),
          rest.length ? element('details', { open: wasOpen }, element('summary', {}, element('h2', { textContent: 'Nicht zum Kochen' }), element('span', { textContent: rest.length })), element('ul', { className: 'rows' }, rest.map((item) => row(item, redraw)))) : null,
        ].filter(Boolean),
      );
      if (focus) {
        const order = [...open, ...kitchen, ...rest];
        lists.querySelectorAll('.what')[Math.max(0, order.indexOf(focus))]?.focus({ preventScroll: true });
      }
    }
    const taken = draft.items.filter((item) => item.taken).length;
    save.textContent = taken ? `${many(taken)} übernehmen` : 'Nichts ausgewählt';
    save.disabled = !taken;
    delete save.dataset.again;
  }

  save.addEventListener('click', async () => {
    problem.textContent = '';
    if (!data.user) return needAccount();
    if (isKnown(draft) && !save.dataset.again) {
      save.dataset.again = 'ja';
      save.textContent = 'Trotzdem übernehmen';
      problem.textContent = 'Diesen Bon hast du schon übernommen.';
      return;
    }
    save.disabled = true;
    try {
      saved(await store());
    } catch (error) {
      if (error.status === 401) return needAccount();
      save.disabled = false;
      problem.textContent = error.message;
    }
  });

  const good = draft.complete;
  const state = good ? 'Vollständig gelesen, die Summe passt' : draft.total === null ? 'Die Summe war nicht lesbar. Vergleiche die Liste mit dem Bon.' : 'Die Preise ergeben nicht die Summe. Vielleicht fehlt eine Zeile.';
  redraw();
  const page = element(
    'section',
    { className: `check${photo ? '' : ' alone'}${draft.fresh ? ' fresh' : ''}` },
    photo ? element('details', { className: 'photo', open: matchMedia('(min-width: 60rem)').matches }, element('summary', { textContent: 'Foto vom Bon' }), element('img', { src: photo, alt: 'Dein Kassenbon' })) : null,
    element(
      'div',
      { className: 'work' },
      element('div', { className: 'top' }, element('h1', { tabIndex: -1, textContent: draft.shop ?? 'Dein Einkauf' }), element('label', {}, 'Gekauft am ', date)),
      element('p', { className: `state ${good ? 'good' : 'warn'}` }, icon(good ? 'check' : 'alert'), element('span', { textContent: state }), draft.total === null ? null : element('b', { textContent: `${money(draft.total)} €` })),
      draft.sample ? element('p', { className: 'small', textContent: 'Das ist ein Beispielbon. Übernimmst du ihn, stehen seine Zutaten in deinem Vorrat.' }) : null,
      lists,
      element('div', { className: 'savebar' }, problem, twice('Verwerfen', 'Wirklich?', leave, 'button quiet'), save),
    ),
  );
  draft.fresh = false;
  return page;
}

export async function store() {
  const { id, shop, date, total, items } = draft;
  const learned = Object.fromEntries(items.filter((item) => item.changed || (item.taken && !item.sure)).map((item) => [learnKey(item.label).slice(0, 200), item.group === OTHER ? null : item.name]).filter(([key]) => key));
  await savePurchase({ id, shop, date, total, items: items.filter((item) => item.taken) }, learned);
  dropDraft();
  return id;
}

const WORDS = INGREDIENTS.map(({ name, group, phrases }) => ({ name, group, find: [simplify(name), ...phrases.map((phrase) => phrase.words.join(' '))] })).filter(({ group }) => group !== OTHER);

export function searchFood(typed) {
  const term = simplify(typed);
  const rank = ({ find }) => (find[0] === term ? 0 : find[0].startsWith(term) ? 1 : find.some((word) => word.startsWith(term)) ? 2 : find.some((word) => word.includes(term)) ? 3 : 9);
  const hits = WORDS.map((word) => ({ ...word, rank: rank(word) }))
    .filter((word) => word.rank < 9)
    .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name, 'de'));
  return hits.some((hit) => hit.rank === 0) ? hits : [...hits, { name: typed, group: 'Eigene' }];
}

function edit(item, redraw) {
  const dialog = $('dialog');
  let goal = item;
  const close = () => dialog.close();
  const choose = (name, group) => {
    Object.assign(item, { name, group, sure: true, changed: true, taken: name !== null && isIngredient(group) });
    close();
  };
  const tile = ({ name, group }) => {
    const button = element('button', { type: 'button', ariaPressed: String(name === item.name) }, picture(name, group), element('span', { textContent: soft(name) }), group === 'Eigene' ? element('small', { textContent: 'eigene Zutat' }) : null);
    button.addEventListener('click', () => choose(name, group));
    return element('li', {}, button);
  };
  const input = element('input', { type: 'search', maxLength: 60, autocomplete: 'off', enterKeyHint: 'done', placeholder: 'Zutat suchen oder eintragen', ariaLabel: 'Zutat suchen oder eigene eintragen' });
  const options = element('div', { className: 'options' });
  const draw = () => {
    const typed = input.value.trim().replace(/\s+/g, ' ');
    if (typed) options.replaceChildren(element('ul', { className: 'tiles' }, searchFood(typed).map(tile)));
    else options.replaceChildren(...[...Map.groupBy(WORDS, ({ group }) => group)].flatMap(([group, words]) => [element('h3', { textContent: group }), element('ul', { className: 'tiles' }, words.map(tile))]));
    options.scrollTop = 0;
  };
  input.addEventListener('input', draw);

  const count = element('output', { textContent: item.count, ariaLabel: 'Anzahl' });
  const stepper = (sign, label, by) => {
    const button = element('button', { type: 'button', textContent: sign, ariaLabel: label });
    button.addEventListener('click', () => (count.textContent = item.count = Math.min(99, Math.max(1, item.count + by))));
    return button;
  };
  const closer = element('button', { type: 'button', className: 'round', ariaLabel: 'Schließen' }, icon('close'));
  closer.addEventListener('click', close);
  const none = element('button', { type: 'button', className: 'button quiet', textContent: 'Kein Lebensmittel' });
  none.addEventListener('click', () => choose(null, OTHER));
  const done = element('button', { type: 'submit', className: 'button main', textContent: 'Fertig' });
  const form = element(
    'form',
    { method: 'dialog' },
    element('div', { className: 'sheet-top' }, picture(item.name, item.group), element('div', {}, element('h2', { id: 'edit-title', tabIndex: -1, autofocus: true, textContent: item.name ?? (item.group === OTHER ? OTHER : 'Was ist das?') }), element('p', { className: 'print', textContent: item.label })), closer),
    input,
    options,
    element('div', { className: 'count' }, element('span', { textContent: 'Anzahl' }), stepper('−', 'Eins weniger', -1), count, stepper('+', 'Eins mehr', 1)),
    element('div', { className: 'pair' }, none, done),
    twice('Zeile vom Bon löschen', 'Wirklich löschen?', () => {
      const at = draft.items.indexOf(item);
      draft.items.splice(at, 1);
      goal = draft.items[Math.min(at, draft.items.length - 1)];
      close();
    }),
  );
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (input.value.trim()) $('button', options)?.click();
    else close();
  });
  dialog.replaceChildren(form);
  dialog.onclick = (event) => {
    if (event.target === dialog) close();
  };
  dialog.onclose = () => {
    if (draft) redraw(true, goal);
  };
  draw();
  dialog.showModal();
  if (isOpen(item) && matchMedia('(hover: hover)').matches) input.focus();
}
