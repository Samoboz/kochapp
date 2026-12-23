import { element, icon, many, showDate, toast, twice } from './hilfen.js';
import { addOwn, byRecipe, byShelf, change, groupOf, lines, remove, status } from './liste.js';
import { forgetPages } from './rezept-seiten.js';
import { data } from './speicher.js';
import { atHome, put, stockUp } from './vorrat.js';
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

  const entry = ({ ids, name, text, done }) => {
    const box = element('input', { type: 'checkbox', checked: done });
    const row = element('label', { className: `entry${done ? ' done' : ''}` }, box, element('span', { className: 'what-text' }, element('span', { className: 'word', textContent: text })), !done && home.has(name) ? element('em', { textContent: 'noch da?', title: `Steht im Vorrat seit ${showDate(home.get(name))}` }) : null);
    box.addEventListener('change', () => {
      change(ids, { done: box.checked });
      redraw(ids[0]);
    });
    box.dataset.line = ids[0];
    const away = element('button', { type: 'button', className: 'away', ariaLabel: `${text} von der Liste nehmen` }, icon('close'));
    away.addEventListener('click', () => {
      remove(ids);
      redraw();
    });
    return element('li', {}, row, away);
  };

  const heading = (part) => {
    if (!part.recipe) return element('h2', {}, element('span', { textContent: part.title ?? (sorted.length > 1 ? 'Außerdem' : 'Einkaufen') }));
    const away = element('button', { type: 'button', className: 'away', ariaLabel: `${part.title} ganz von der Liste nehmen` }, icon('close'));
    away.addEventListener('click', () => {
      remove(part.entries.flatMap(({ ids }) => ids));
      toast(`${part.title} ist von der Liste genommen.`);
      redraw();
    });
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
  clear.addEventListener('click', () => {
    remove(done);
    redraw();
  });

  const bought = data.user ? list.filter((line) => line.done && isIngredient(groupOf(line.name))).map(({ name }) => ({ name, group: groupOf(name) })) : [];
  const store = element('button', { type: 'button', className: 'button', textContent: 'Abgehaktes in den Vorrat' });
  store.addEventListener('click', async () => {
    store.disabled = true;
    const entries = stockUp(bought);
    try {
      if (entries.length) await put(entries);
      remove(done);
      forgetPages();
      toast(entries.length ? `${many(entries.length)} im Vorrat. Bei Fleisch und Fisch fehlt noch das Datum.` : 'Das steht schon alles im Vorrat.');
      redraw();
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
    list.length ? element('div', { className: 'pair' }, bought.length ? store : null, clear, twice('Liste leeren', 'Wirklich alles löschen?', () => (remove(list.map(({ id }) => id)), redraw()), 'button quiet')) : element('a', { className: 'button', href: '#rezepte', textContent: 'Rezepte ansehen' }),
    data.user ? null : element('p', { className: 'small' }, 'Ohne Konto bleibt die Liste nur auf diesem Gerät. ', element('a', { href: '#konto-neu', textContent: 'Konto erstellen' })),
  );
}
