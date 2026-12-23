import { checkPage, dropDraft, hasDraft, isReading, onChange, read, readingPage, stopReading, store } from './bon-seite.js';
import { $, amount, element, food, icon, many, money, picture, purchasesText, showDate, soft, toast, today, twice } from './hilfen.js';
import { cookPage, letSleep } from './kochmodus.js';
import { accountPage, signPage } from './konto-seite.js';
import { lines, onList, sync } from './liste.js';
import { padPage } from './notizblock.js';
import { forgetPages, recipePage, recipesPage, searchPage } from './rezept-seiten.js';
import { data, dropOld, load, moveOld, oldEntries, removePurchase } from './speicher.js';
import { flip, isDark } from './thema.js';
import { showTimers } from './timer.js';
import { stockPage } from './vorrat-seite.js';
import { showTitle, urgent } from './vorrat.js';

let message = '';
let saveAfter = false;
let ready = false;
let wish = null;
let returnTo = '';
const heights = new Map();
history.scrollRestoration = 'manual';
addEventListener('pagehide', () => (history.scrollRestoration = 'auto'));
addEventListener('pageshow', () => (history.scrollRestoration = 'manual'));

const go = (hash) => {
  if (location.hash === hash || (!hash && !location.hash)) show();
  else location.hash = hash;
};
const swap = (hash) => {
  history.replaceState({ inside: history.state?.inside ?? 0, key: Math.random() }, '', hash || location.pathname + location.search);
  show();
};

function pick(label, name, properties, className) {
  const input = element('input', { type: 'file', ...properties });
  input.addEventListener('change', () => {
    const [file] = input.files;
    if (file) read(file);
    input.value = '';
  });
  return element('label', { className: `button ${className}` }, input, icon(name), label);
}

function scanField() {
  const sample = element('button', { type: 'button', className: 'link', textContent: 'Beispielbon ausprobieren' });
  sample.addEventListener('click', async () => {
    try {
      const response = await fetch('beispiel.jpg');
      if (!response.ok) throw new Error('missing');
      read(await response.blob(), true);
    } catch {
      fail('Der Beispielbon konnte nicht geladen werden.');
    }
  });
  const camera = pick('Bon fotografieren', 'camera', { accept: 'image/*' }, 'main camera');
  $('input', camera).setAttribute('capture', 'environment');
  return element(
    'section',
    { className: 'scanfield field' },
    element('h1', { tabIndex: -1, textContent: 'Was hast du eingekauft?' }),
    element('p', { className: 'drag', textContent: 'Zieh das Foto oder PDF vom Kassenbon hierher.' }),
    element('div', { className: 'actions' }, camera, pick('Bild oder PDF wählen', 'file', { accept: 'image/*,application/pdf,.pdf' }, 'choose')),
    element('p', { className: 'problem', role: 'alert', textContent: message }),
    sample,
    element('div', { className: 'shelf', ariaHidden: 'true' }, ['brokkoli', 'kaese', 'tomate', 'baguette', 'milch', 'zitrone', 'moehre'].map((file) => food(file, false))),
  );
}

function draftCard() {
  const draft = hasDraft();
  if (!draft) return null;
  return element(
    'div',
    { className: 'card line waiting' },
    element('p', {}, element('b', { textContent: draft.shop ?? 'Dein Bon' }), ' ist gelesen, aber noch nicht übernommen.'),
    element('div', { className: 'pair' }, twice('Verwerfen', 'Wirklich?', () => (dropDraft(), show()), 'button quiet'), element('a', { className: 'button', href: '#bon', textContent: 'Weiter prüfen' })),
  );
}

function oldCard() {
  const { purchases, learned } = oldEntries();
  if (!data.user || (!purchases.length && !Object.keys(learned).length)) return null;
  const problem = element('p', { className: 'problem', role: 'alert' });
  const button = element('button', { type: 'button', className: 'button', textContent: 'Ins Konto übernehmen' });
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      await moveOld();
      toast('Alles ist jetzt in deinem Konto.');
      show();
    } catch (error) {
      button.disabled = false;
      problem.textContent = error.message;
    }
  });
  return element(
    'div',
    { className: 'card line' },
    element('p', { textContent: `Auf diesem Gerät ${purchases.length ? `${purchases.length === 1 ? 'liegt' : 'liegen'} noch ${purchasesText(purchases.length)}` : 'liegen noch gemerkte Korrekturen'} aus der Zeit ohne Konto.` }),
    problem,
    element('div', { className: 'pair' }, twice('Löschen', 'Wirklich löschen?', () => (dropOld(), show()), 'button quiet'), button),
  );
}

function purchaseCard(purchase) {
  const files = purchase.items.slice(0, purchase.items.length > 6 ? 5 : 6);
  return element(
    'li',
    {},
    element(
      'a',
      { className: 'card purchase', href: `#einkauf/${purchase.id}` },
      element('span', { className: 'title' }, element('b', { textContent: purchase.shop ?? 'Einkauf' }), element('span', { textContent: showDate(purchase.date) })),
      element('span', { className: 'pics', ariaHidden: 'true' }, files.map((item) => picture(item.name, item.group)), purchase.items.length > 6 ? element('span', { className: 'pic plain', textContent: `+${purchase.items.length - 5}` }) : null),
      element('span', { className: 'sum' }, element('span', { textContent: many(purchase.items.length) }), purchase.total === null ? null : element('span', { textContent: `${money(purchase.total)} €` })),
    ),
  );
}

function homePage() {
  const side = element('section', { className: 'side' }, draftCard(), oldCard());
  if (!data.user) side.append(element('div', { className: 'card line' }, element('p', { textContent: 'Du probierst die App ohne Konto aus. Zum Speichern brauchst du eins.' }), element('div', { className: 'pair' }, element('a', { className: 'button quiet', href: '#anmelden', textContent: 'Anmelden' }), element('a', { className: 'button', href: '#konto-neu', textContent: 'Konto erstellen' }))));
  else if (data.purchases.length) side.append(element('h2', { textContent: 'Deine Einkäufe' }), element('ul', { className: 'purchases' }, data.purchases.map(purchaseCard)));
  else side.append(element('div', { className: 'empty card' }, food('korb', false), element('h2', { textContent: `Hallo ${data.user.name}` }), element('p', { textContent: 'Hier sammeln sich deine Einkäufe. Fang mit dem Bon an, der gerade in deiner Tasche steckt.' })));
  return element('div', { className: 'home' }, scanField(), side);
}

function welcomePage() {
  const lines = [
    ['HAEHN.SCHENKEL', 'Hähnchen', 'haehnchen'],
    ['PAPR. ROT 500G', 'Paprika', 'paprika'],
    ['G&G TOMATEN GEH.', 'Gehackte Tomaten', 'dose'],
    ['MOZZAR. 125G', 'Mozzarella', 'weisskaese'],
    ['ZITR. NETZ', 'Zitronen', 'zitrone'],
  ];
  return element(
    'section',
    { className: 'welcome field' },
    element(
      'div',
      { className: 'words' },
      element('h1', { tabIndex: -1, textContent: 'Rezept finden, einkaufen, loskochen' }),
      element('p', { textContent: 'Über 9.000 Rezepte, eine Einkaufsliste zum Abhaken und ein Vorrat, der sich aus dem Kassenbon füllt und sich meldet, bevor etwas schlecht wird.' }),
      element('div', { className: 'actions' }, element('a', { className: 'button main', href: '#rezepte', textContent: 'Rezepte ansehen' }), element('a', { className: 'button', href: '#konto-neu', textContent: 'Konto erstellen' })),
      element('a', { className: 'link', href: '#probe', textContent: 'Kassenbon ohne Konto ausprobieren' }),
    ),
    element('ol', { className: 'demo', ariaLabel: 'Beispiele' }, lines.map(([label, name, file]) => element('li', {}, element('span', { className: 'print', textContent: label }), food(file, false), element('b', { textContent: name })))),
  );
}

function purchasePage(id) {
  const purchase = data.purchases.find((entry) => entry.id === id);
  if (!purchase) return null;
  const problem = element('p', { className: 'problem', role: 'alert' });
  const items = [...Map.groupBy(purchase.items, (item) => item.group).values()].flat();
  return element(
    'section',
    { className: 'bought' },
    element('a', { className: 'link back', href: '#bons' }, icon('back'), 'Alle Einkäufe'),
    element('h1', { tabIndex: -1, textContent: purchase.shop ?? 'Einkauf' }),
    element('p', { className: 'facts', textContent: `${showDate(purchase.date)}, ${many(purchase.items.length)}${purchase.total === null ? '' : `, ${money(purchase.total)} €`}` }),
    element('ul', { className: 'tiles big' }, items.map((item) => element('li', { className: 'tile' }, picture(item.name, item.group), element('b', { textContent: soft(item.name) }), element('small', { textContent: amount(item) })))),
    problem,
    twice('Einkauf löschen', 'Wirklich löschen?', async () => {
      try {
        await removePurchase(id);
        const kept = data.stock.filter((entry) => entry.purchase === id).map(({ name }) => name);
        toast(kept.length ? `Der Einkauf ist gelöscht. Im Vorrat bleibt, was du selbst geändert hast: ${kept.join(', ')}.` : 'Der Einkauf ist gelöscht, auch aus dem Vorrat.');
        forgetPages();
        swap('#bons');
      } catch (error) {
        if (error.status === 401) return swap('#anmelden');
        problem.textContent = error.message;
      }
    }),
  );
}

async function afterSign() {
  if (saveAfter && hasDraft()) {
    saveAfter = false;
    try {
      return saved(await store());
    } catch (error) {
      toast(error.message);
      return swap('#bon');
    }
  }
  const { work } = wish ?? {};
  const target = returnTo;
  wish = null;
  returnTo = '';
  forgetPages();
  try {
    await work?.();
  } catch (error) {
    toast(error.message);
  }
  if (!target && history.state?.inside) history.back();
  else swap(target);
}

function saved(id) {
  forgetPages();
  const count = data.stock.filter(({ purchase }) => purchase === id).length;
  swap(count ? '#vorrat' : `#einkauf/${id}`);
  toast(count ? `${many(count)} vom Bon ${count === 1 ? 'steht' : 'stehen'} jetzt im Vorrat.` : 'Der Einkauf ist übernommen.');
}

function build() {
  const [path, query = ''] = location.hash.slice(1).split('?');
  const [page, id, at] = path.split('/');
  if (page === 'bon' && isReading()) return readingPage(() => (dropDraft(), history.back()));
  if (page === 'bon' && hasDraft()) {
    return checkPage({
      saved,
      needAccount: () => {
        saveAfter = true;
        go('#konto-neu');
      },
      leave: () => (dropDraft(), swap(data.user ? '#bons' : '#probe')),
    });
  }
  if (['anmelden', 'konto-neu'].includes(page) && !data.user) return signPage({ isNew: page === 'konto-neu', reason: saveAfter && hasDraft() ? 'Dein Bon wartet noch. Mit einem Konto bleibt die Zutatenliste gespeichert.' : wish?.reason, done: afterSign, swap, leave: history.state?.inside ? () => history.back() : null });
  if (page === 'konto' && data.user) return accountPage((text) => (dropDraft(), forgetPages(), swap(''), toast(text)), show);
  if (page === 'einkauf' && data.user) {
    const bought = purchasePage(id);
    if (bought) return bought;
  }
  if (page === 'rezept' && id) return recipePage(id, askAccount);
  if (page === 'kochen' && id) return cookPage(id, at);
  if (page === 'suche') return searchPage(query, () => (setTimeout(askFirst), element('div')));
  if (page === 'liste') return padPage(redrawPad);
  if (page === 'vorrat') return stockPage(redrawStock);
  if (page === 'bons' || page === 'probe' || message) return homePage();
  if (page === 'rezepte') return recipesPage(go);
  if (page === 'bon' || page === 'einkauf') {
    history.replaceState(history.state, '', data.user ? '#bons' : '#probe');
    return homePage();
  }
  if (page) history.replaceState(history.state, '', location.pathname + location.search);
  return data.user ? recipesPage(go) : welcomePage();
}

function askAccount(reason, work) {
  wish = { reason, work };
  go('#konto-neu');
}

function askFirst() {
  returnTo = location.hash;
  swap('#konto-neu');
}

function redrawPad(focus) {
  const place = scrollY;
  $('main').replaceChildren(padPage(redrawPad));
  drawNav();
  scrollTo(0, place);
  if (focus === 'write') $('.write input').focus({ preventScroll: true });
  else if (focus) $(`[data-line="${focus}"]`)?.focus({ preventScroll: true });
}

function redrawStock() {
  if (location.hash !== '#vorrat') return drawNav();
  const place = scrollY;
  const slid = $('.ideas .slide')?.scrollLeft ?? 0;
  $('main').replaceChildren(stockPage(redrawStock));
  drawNav();
  scrollTo(0, place);
  if (slid) $('.ideas .slide')?.scrollTo(slid, 0);
}

const AREAS = [
  ['#rezepte', 'Rezepte', 'pot', ['', 'rezepte', 'suche', 'rezept', 'kochen']],
  ['#vorrat', 'Vorrat', 'jar', ['vorrat']],
  ['#liste', 'Einkaufsliste', 'list', ['liste']],
  ['#bons', 'Kassenbons', 'receipt', ['bons', 'probe', 'bon', 'einkauf']],
];

function drawNav() {
  const here = location.hash.slice(1).split(/[/?]/)[0];
  const open = lines().filter(({ done }) => !done).length;
  const soon = urgent().length;
  const counts = { list: [open, `${open} offen`], jar: [soon, `${soon} laufen bald ab oder brauchen ein Datum`] };
  $('.areas').replaceChildren(
    ...AREAS.map(([href, name, sign, pages]) => {
      const link = element('a', { href }, icon(sign), element('span', { textContent: name }), counts[sign]?.[0] ? element('i', { textContent: counts[sign][0], ariaLabel: counts[sign][1] }) : null);
      if (pages.includes(here)) link.ariaCurrent = 'page';
      return link;
    }),
  );
}

function themeButton() {
  const button = element('button', { type: 'button', className: 'theme' });
  const draw = () => {
    const name = isDark() ? 'Helle Farben' : 'Dunkle Farben';
    Object.assign(button, { ariaLabel: name, title: name });
    button.replaceChildren(icon(isDark() ? 'sun' : 'moon'));
  };
  button.addEventListener('click', () => {
    flip();
    draw();
  });
  draw();
  return button;
}

function show() {
  if ($('dialog').open) $('dialog').close();
  letSleep();
  const known = history.state?.inside;
  if (known === undefined) history.replaceState({ inside: ready ? 1 : 0, key: Math.random() }, '');
  if (location.hash !== '#bon') stopReading();
  if (!['#anmelden', '#konto-neu', '#bon'].includes(location.hash)) saveAfter = false;
  if (!['#anmelden', '#konto-neu'].includes(location.hash)) [wish, returnTo] = [null, ''];
  const page = build();
  message = '';
  $('main').replaceChildren(page);
  document.body.dataset.page = page.classList[0];
  drawNav();
  $('.konto').replaceChildren(themeButton(), data.user ? element('a', { className: 'face', href: '#konto', ariaLabel: `Konto von ${data.user.name}`, title: 'Konto', textContent: [...data.user.name][0].toUpperCase() }) : page.matches('.sign') ? '' : element('a', { className: 'link', href: '#anmelden', textContent: 'Anmelden' }));
  const heading = $('main h1');
  showTitle(heading && location.hash ? heading.textContent : '');
  if (ready) {
    const place = known !== undefined ? (heights.get(history.state.key) ?? 0) : 0;
    scrollTo(0, place);
    if (place) requestAnimationFrame(() => scrollTo(0, place));
    else heading?.focus({ preventScroll: true });
  }
  ready = true;
}

addEventListener('scroll', () => history.state?.key && heights.set(history.state.key, scrollY), { passive: true });

function fail(text) {
  message = text;
  swap(data.user ? '#bons' : '#probe');
}

onChange((what, text) => {
  if (what === 'start') return go('#bon');
  if (what === 'failed') return fail(text);
  if (location.hash === '#bon') show();
});

const canDrop = () => Boolean($('.scanfield'));
addEventListener('dragover', (event) => {
  event.preventDefault();
  document.body.classList.toggle('dropping', canDrop());
});
addEventListener('dragleave', (event) => {
  if (!event.relatedTarget) document.body.classList.remove('dropping');
});
addEventListener('drop', (event) => {
  event.preventDefault();
  document.body.classList.remove('dropping');
  const [file] = event.dataTransfer.files;
  if (file && canDrop()) read(file);
});
addEventListener('paste', (event) => {
  const [file] = event.clipboardData?.files ?? [];
  if (file && canDrop()) read(file);
});
addEventListener('hashchange', show);
let day = today();
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !data.user) return;
  const changed = await load().catch(() => false);
  const later = day !== today();
  day = today();
  if (changed || later) forgetPages();
  if ((changed || later) && !$('dialog').open && ['', '#rezepte', '#vorrat'].includes(location.hash)) return show();
  if (changed && location.hash === '#liste') redrawPad();
  else if (changed && (!data.user || location.hash === '#bons')) show();
});
addEventListener('liste', drawNav);
addEventListener('zurueck', () => (location.hash === '#liste' ? redrawPad() : drawNav()));
addEventListener('online', sync);
onList(() => (location.hash === '#liste' && !$('.write input')?.value ? redrawPad(document.activeElement?.closest('.write') ? 'write' : document.activeElement?.dataset.line) : drawNav()));

await load().catch((error) => {
  message = location.hash && location.hash !== '#bons' ? '' : error.message;
});
show();
showTimers();
