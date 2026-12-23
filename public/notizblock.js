import { element, icon, many, showDate, toast, twice } from './hilfen.js';
import { addOwn, byRecipe, byShelf, change, groupOf, lines, remove, status } from './liste.js';
import { forgetPages } from './rezept-seiten.js';
import { data } from './speicher.js';
import { mustAsk } from './haltbar.js';
import { atHome, homeName, put, readTyped, stockUp, useUp } from './vorrat.js';
import { guess, isIngredient } from './zutaten.js';

const KEY = 'koch-liste-ordnung';
const order = () => {
  try {
    return localStorage.getItem(KEY) === 'abteilung' ? 'abteilung' : 'rezept';
  } catch {
    return 'rezept';
  }
};

const nameFor = (text) => {
  const words = text.replace(/^[\d.,½¼¾\s]+(?:kg|g|ml|l|Liter|Packung(?:en)?|Dosen?|Stück|Bund|x)?\s+/i, '');
  const name = guess(words)?.name ?? null;
  return name && isIngredient(groupOf(name)) ? name : null;
};

export function padPage(redraw) {
  const list = lines();
  const home = atHome();
  const sorted = order() === 'abteilung' ? byShelf(list) : byRecipe(list);
  const open = list.filter(({ done }) => !done).length;

  const takeAway = (ids, text) => {
    const restore = remove(ids);
    redraw();
    toast(text, { name: 'Rückgängig', work: () => (restore(), dispatchEvent(new Event('zurueck'))) });
  };

  const entry = ({ ids, name, text, done }) => {
    const box = element('input', { type: 'checkbox', checked: done });
    const stock = done ? null : home(name);
    const row = element('label', { className: `entry${done ? ' done' : ''}` }, box, element('span', { className: 'what-text' }, element('span', { className: 'word', textContent: text })), stock ? element('em', { textContent: `${homeName(stock, text)}noch da?`, title: `Steht im Vorrat seit ${showDate(stock.bought)}` }) : null);
    box.addEventListener('change', () => {
      change(ids, { done: box.checked });
      redraw(ids[0]);
    });
    box.dataset.line = ids[0];
    const away = element('button', { type: 'button', className: 'away', ariaLabel: `${text} von der Liste nehmen` }, icon('close'));
    away.addEventListener('click', () => takeAway(ids, `Von der Liste genommen: ${text}.`));
    return element('li', {}, row, away);
  };

  const heading = (part) => {
    if (!part.recipe) return element('h2', {}, element('span', { textContent: part.title ?? (sorted.length > 1 ? 'Außerdem' : 'Einkaufen') }));
    const away = element('button', { type: 'button', className: 'away', ariaLabel: `${part.title} ganz von der Liste nehmen` }, icon('close'));
    away.addEventListener('click', () => takeAway(part.entries.flatMap(({ ids }) => ids), `Von der Liste genommen: ${part.title}.`));
    return element('h2', {}, element('a', { href: `#rezept/${part.recipe}`, textContent: part.title }), part.portions ? element('small', { textContent: ` für ${part.portions}` }) : null, away);
  };

  const input = element('input', { type: 'text', placeholder: 'Noch etwas aufschreiben', ariaLabel: 'Noch etwas aufschreiben', maxLength: 120, autocomplete: 'off', enterKeyHint: 'done' });
  const write = element('form', { className: 'write' }, input, element('button', { type: 'submit', className: 'away add', ariaLabel: 'Aufschreiben' }, icon('plus')));
  write.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = input.value.replace(/\s+/g, ' ').trim();
    if (!text) return;
    addOwn(text, nameFor(text));
    redraw('write');
  });

  const sort = element(
    'div',
    { className: 'switch', role: 'group', ariaLabel: 'Sortieren' },
    [['rezept', 'Nach Rezept'], ['abteilung', 'Nach Regal']].map(([key, name]) => {
      const button = element('button', { type: 'button', ariaPressed: String(order() === key), textContent: name });
      button.addEventListener('click', () => {
        try {
          localStorage.setItem(KEY, key);
        } catch {}
        redraw();
      });
      return button;
    }),
  );

  const done = list.filter((line) => line.done).map(({ id }) => id);
  const clear = element('button', { type: 'button', className: 'button quiet', textContent: 'Erledigtes wegräumen', disabled: !done.length });
  clear.addEventListener('click', () => takeAway(done, 'Erledigtes ist weggeräumt.'));

  const bought = data.user ? list.filter((line) => line.done && isIngredient(groupOf(line.name))).map(({ name, text, recipe, unit, count }) => ({ name, group: groupOf(name), count: !recipe ? readTyped(text).count : unit || !count ? 1 : Math.min(99, Math.max(1, Math.ceil(count))) })) : [];
  const store = element('button', { type: 'button', className: 'button', textContent: 'Abgehaktes in den Vorrat' });
  store.addEventListener('click', async () => {
    store.disabled = true;
    const entries = stockUp(bought);
    try {
      if (entries.length) await put(entries);
      const restore = remove(done);
      forgetPages();
      redraw();
      const open = entries.filter(mustAsk).map(({ name }) => name);
      const undo = async () => {
        restore();
        try {
          for (const entry of entries) await useUp(entry);
        } catch (error) {
          toast(error.message);
        }
        forgetPages();
        dispatchEvent(new Event('zurueck'));
      };
      toast(entries.length ? `${many(entries.length)} im Vorrat, die Liste ist aufgeräumt.${open.length ? ` Hier fehlt noch das Datum: ${open.join(', ')}.` : ''}` : 'Das steht schon alles im Vorrat. Die Liste ist aufgeräumt.', { name: 'Rückgängig', work: undo });
    } catch (error) {
      store.disabled = false;
      toast(error.message);
    }
  });

  return element(
    'section',
    { className: 'padpage' },
    element('div', { className: 'over' }, element('div', {}, element('h1', { tabIndex: -1, textContent: 'Einkaufsliste' }), element('p', { className: 'found', role: 'status', textContent: list.length ? (open ? `${open} offen, ${done.length} abgehakt` : 'Alles abgehakt') : '' })), list.length ? sort : null),
    element('p', { className: 'problem', role: 'alert', textContent: status.problem }),
    element(
      'div',
      { className: 'pad' },
      sorted.map((part) => element('section', {}, heading(part), element('ul', {}, part.entries.map(entry)))),
      list.length ? null : element('p', { className: 'blank' }, 'Noch steht hier nichts. Schreib etwas auf oder such dir ein Rezept aus.'),
      write,
    ),
    list.length ? element('div', { className: 'pair' }, bought.length ? store : null, clear, twice('Liste leeren', 'Wirklich alles löschen?', () => takeAway(list.map(({ id }) => id), 'Die Liste ist leer.'), 'button quiet')) : element('a', { className: 'button', href: '#rezepte', textContent: 'Rezepte ansehen' }),
    data.user ? null : element('p', { className: 'small' }, 'Ohne Konto bleibt die Liste nur auf diesem Gerät. ', element('a', { href: '#konto-neu', textContent: 'Konto erstellen' })),
  );
}
