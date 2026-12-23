import { element, food, icon, picture, toast } from './hilfen.js';
import { forgetList } from './liste.js';
import { changePassword, data, deleteAccount, register, signIn, signOut, signOutOthers } from './speicher.js';

function field(label, properties, note = '') {
  const input = element('input', { required: true, ...properties });
  const id = `feld-${properties.name}`;
  input.id = id;
  const box = element('div', { className: 'box' }, input);
  if (properties.type === 'password') {
    const show = element('button', { type: 'button', textContent: 'Zeigen', ariaLabel: `${label} zeigen` });
    show.addEventListener('click', () => {
      const hidden = input.type === 'password';
      input.type = hidden ? 'text' : 'password';
      show.textContent = hidden ? 'Verbergen' : 'Zeigen';
      show.ariaLabel = `${label} ${hidden ? 'verbergen' : 'zeigen'}`;
    });
    box.append(show);
  }
  if (note) input.setAttribute('aria-describedby', `${id}-hinweis`);
  return element('div', { className: 'input' }, element('label', { htmlFor: id, textContent: label }), box, note ? element('small', { id: `${id}-hinweis`, textContent: note }) : null);
}

function form(button, fields, send, className = 'button main') {
  const problem = element('p', { className: 'problem', role: 'alert' });
  const submit = element('button', { type: 'submit', className, textContent: button });
  const node = element('form', { noValidate: true }, fields, problem, submit);
  node.addEventListener('submit', async (event) => {
    event.preventDefault();
    problem.textContent = '';
    const empty = [...node.querySelectorAll('input')].find((input) => !input.value);
    if (empty) {
      problem.textContent = `Fülle noch das Feld „${node.querySelector(`label[for=${empty.id}]`).textContent}“ aus.`;
      return empty.focus();
    }
    submit.disabled = true;
    submit.textContent = 'Einen Moment';
    try {
      await send(Object.fromEntries(new FormData(node)), node);
    } catch (error) {
      problem.textContent = error.message;
    }
    submit.disabled = false;
    submit.textContent = button;
  });
  return node;
}

const NAME = { name: 'name', type: 'text', autocomplete: 'username', autocapitalize: 'off', spellcheck: false, maxLength: 30 };

export function signPage(isNew, waiting, done) {
  const send = async ({ name, password }) => {
    await (isNew ? register : signIn)(name, password);
    await done();
  };
  return element(
    'section',
    { className: 'sign' },
    element('div', { className: 'field', ariaHidden: 'true' }, ['tomate', 'kaese', 'brokkoli', 'brot', 'moehre', 'ei', 'milch', 'nudeln', 'zitrone'].map((file) => food(file, false))),
    element(
      'div',
      { className: 'panel' },
      element('h1', { tabIndex: -1, textContent: isNew ? 'Konto erstellen' : 'Anmelden' }),
      element('p', { textContent: waiting ? 'Dein Bon wartet noch. Mit einem Konto bleibt die Zutatenliste gespeichert.' : isNew ? 'Damit siehst du deine Einkäufe am Handy und am PC.' : 'Schön, dass du wieder da bist.' }),
      form(isNew ? 'Konto erstellen' : 'Anmelden', [field('Name', NAME), field('Passwort', { name: 'password', type: 'password', autocomplete: isNew ? 'new-password' : 'current-password', maxLength: 200 }, isNew ? 'Mindestens 8 Zeichen. Nimm eins, das du sonst nirgends benutzt.' : '')], send),
      element('p', { className: 'other' }, isNew ? 'Du hast schon ein Konto? ' : 'Noch kein Konto? ', element('a', { href: isNew ? '#anmelden' : '#konto-neu', textContent: isNew ? 'Anmelden' : 'Konto erstellen' })),
    ),
  );
}

function colours() {
  let now = 'auto';
  try {
    now = localStorage.getItem('koch-farben') ?? 'auto';
  } catch {}
  return element(
    'fieldset',
    { className: 'choice' },
    element('legend', { textContent: 'Farben' }),
    [['auto', 'Wie das Gerät'], ['hell', 'Hell'], ['dunkel', 'Dunkel']].map(([value, text]) => {
      const input = element('input', { type: 'radio', name: 'farben', value, checked: value === now });
      input.addEventListener('change', () => {
        try {
          if (value === 'auto') localStorage.removeItem('koch-farben');
          else localStorage.setItem('koch-farben', value);
        } catch {}
        if (value === 'auto') delete document.documentElement.dataset.theme;
        else document.documentElement.dataset.theme = value;
      });
      return element('label', {}, input, element('span', { textContent: text }));
    }),
  );
}

export function accountPage(left, redraw) {
  const { name, since, others } = data.user;
  const out = element('button', { type: 'button', className: 'button', textContent: 'Abmelden' });
  const problem = element('p', { className: 'problem', role: 'alert' });
  const attempt = (work) => async () => {
    problem.textContent = '';
    try {
      await work();
    } catch (error) {
      problem.textContent = error.message;
    }
  };
  out.addEventListener('click', attempt(async () => {
    await signOut();
    forgetList();
    left('Du bist abgemeldet.');
  }));
  const elsewhere = element('button', { type: 'button', className: 'button quiet', textContent: 'Dort abmelden' });
  elsewhere.addEventListener('click', attempt(async () => {
    await signOutOthers();
    toast('Alle anderen Geräte sind abgemeldet.');
    redraw();
  }));
  const part = (title, ...children) => element('details', { className: 'card' }, element('summary', {}, element('h2', { textContent: title }), icon('next')), ...children);
  return element(
    'section',
    { className: 'account' },
    element('div', { className: 'me' }, element('span', { className: 'face', ariaHidden: 'true', textContent: [...name][0].toUpperCase() }), element('div', {}, element('h1', { tabIndex: -1, textContent: name }), element('p', { textContent: `Dabei seit ${new Date(since).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}` }))),
    problem,
    element('div', { className: 'card' }, colours()),
    others ? element('div', { className: 'card line' }, element('p', { textContent: others === 1 ? 'Du bist noch auf einem anderen Gerät angemeldet.' : `Du bist noch auf ${others} anderen Geräten angemeldet.` }), elsewhere) : null,
    part(
      'Passwort ändern',
      form('Passwort ändern', [element('input', { type: 'text', name: 'user', value: name, autocomplete: 'username', hidden: true }), field('Bisheriges Passwort', { name: 'password', type: 'password', autocomplete: 'current-password', maxLength: 200 }), field('Neues Passwort', { name: 'next', type: 'password', autocomplete: 'new-password', maxLength: 200 }, 'Mindestens 8 Zeichen. Andere Geräte werden dabei abgemeldet.')], async ({ password, next }) => {
        await changePassword(password, next);
        toast('Dein Passwort ist geändert.');
        redraw();
      }),
    ),
    part(
      'Konto löschen',
      element('p', { textContent: 'Deine Einkäufe, dein Vorrat und die gemerkten Korrekturen werden gelöscht. Das lässt sich nicht rückgängig machen.' }),
      form('Konto endgültig löschen', [field('Passwort zur Bestätigung', { name: 'password', type: 'password', autocomplete: 'current-password', maxLength: 200 })], async ({ password }) => {
        await deleteAccount(password);
        forgetList();
        left('Dein Konto ist gelöscht.');
      }, 'button danger'),
    ),
    out,
  );
}
