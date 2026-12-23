import { pictureFile } from './bilder.js';
import { family, isLoose } from './gleich.js';
import { $, element, food, icon, toast } from './hilfen.js';
import { foodsIn, heatIn, scaled, timesIn } from './kochen.js';
import { factorOf, forgetPages, loadRecipe, ovenText } from './rezept-seiten.js';
import { startTimer } from './timer.js';
import { put, shelves, useUp } from './vorrat.js';

let lock = null;
let screenStays = false;
async function stayAwake() {
  try {
    lock = await navigator.wakeLock.request('screen');
    screenStays = true;
  } catch {
    screenStays = false;
  }
}
export function letSleep() {
  lock?.release().catch(() => {});
  lock = null;
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && $('.cook')) stayAwake();
});

const needs = (items, factor) =>
  element(
    'ul',
    { className: 'uses' },
    items.map((item) => {
      const { amount, text } = scaled(item, factor);
      return element('li', {}, amount ? element('b', { textContent: amount }) : null, amount ? ` ${text}` : text);
    }),
  );

function leftovers(items) {
  const names = new Set(items.map(({ name }) => name && family(name)).filter(Boolean));
  const entries = [...new Map(Object.values(shelves()).flat().reverse().filter(({ name }) => names.has(family(name)) && !isLoose(name)).map((entry) => [entry.name, entry])).values()].reverse();
  if (!entries.length) return null;
  const toggle = (entry) => {
    const button = element('button', { type: 'button', className: 'pill', ariaPressed: 'false' }, food(pictureFile(entry.name, entry.group), false), entry.name);
    button.addEventListener('click', async () => {
      const used = button.ariaPressed === 'true';
      button.disabled = true;
      try {
        await (used ? put([entry]) : useUp(entry));
        forgetPages();
        button.ariaPressed = String(!used);
      } catch (error) {
        toast(error.message);
      }
      button.disabled = false;
    });
    return button;
  };
  return element('div', { className: 'used-up' }, element('h2', { textContent: 'Was ist jetzt aufgebraucht?' }), element('p', { className: 'small', textContent: 'Tippe es an, dann verschwindet es aus deinem Vorrat.' }), element('div', { className: 'pills hits' }, entries.map(toggle)));
}

export function cookPage(id, at) {
  const page = element('section', { className: 'cook' }, element('p', { className: 'wait', textContent: 'Das Rezept wird geholt.' }));
  const awake = stayAwake();

  const draw = (recipe) => {
    const factor = factorOf(recipe);
    const items = recipe.groups.flatMap((group) => group.items);
    const steps = recipe.steps.flatMap((group) => group.steps.map((text) => ({ title: group.title, text })));
    let now = Math.min(Math.max(0, Number(at) || 0), steps.length + 1);
    const bar = element('div', { className: 'progress', role: 'progressbar', ariaLabel: 'Fortschritt', ariaValueMin: '0', ariaValueMax: String(steps.length) }, element('span'));
    const place = element('p', { className: 'place', role: 'status' });
    const body = element('div', { className: 'now', tabIndex: -1 });
    const back = element('button', { type: 'button', className: 'button quiet' }, icon('back'), 'Zurück');
    const next = element('button', { type: 'button', className: 'button main' });

    const ready = () => [
      element('h1', { textContent: 'Leg alles bereit' }),
      needs(items, factor),
      element('p', { className: 'small', id: 'awake' }),
    ];
    const finished = () => [element('h1', { textContent: 'Guten Appetit' }), element('p', { textContent: `${recipe.title} ist fertig.` }), leftovers(items)].filter(Boolean);
    const single = ({ title, text }) => {
      const oven = ovenText(text);
      const heat = heatIn(text);
      const times = timesIn(text);
      const uses = foodsIn(text, items);
      const cards = [
        oven && element('div', { className: 'gauge' }, icon('oven'), element('b', { textContent: oven.main }), element('span', { textContent: oven.mode ?? 'Betriebsart steht nicht im Rezept' }), oven.other ? element('small', { textContent: `${oven.other}${oven.rule ? ', Faustregel' : ''}` }) : null),
        ...heat.map(({ name, stage }) => element('div', { className: 'gauge' }, icon('flame'), element('b', { textContent: name }), element('span', { textContent: `am Herd etwa Stufe ${stage} von 9` }))),
      ].filter(Boolean);
      return [
        title ? element('p', { className: 'part', textContent: title }) : null,
        element('p', { className: `say${text.length > 260 ? ' long' : ''}`, textContent: text }),
        cards.length ? element('div', { className: 'gauges' }, cards) : null,
        times.length
          ? element(
              'div',
              { className: 'clocks' },
              times.map(({ text: words, seconds, until }) => {
                const button = element('button', { type: 'button', className: 'button' }, icon('clock'), `${words} starten`);
                button.addEventListener('click', () => startTimer({ title: recipe.title, words, seconds, until }));
                return button;
              }),
            )
          : null,
        uses.length ? element('div', { className: 'with' }, element('h2', { textContent: 'Dafür brauchst du' }), needs(uses, factor)) : null,
      ].filter(Boolean);
    };

    const refresh = (moved) => {
      history.replaceState(history.state, '', `#kochen/${id}/${now}`);
      body.replaceChildren(...(now === 0 ? ready() : now > steps.length ? finished() : single(steps[now - 1])));
      place.textContent = now === 0 ? 'Vorbereiten' : now > steps.length ? 'Geschafft' : `Schritt ${now} von ${steps.length}`;
      bar.ariaValueNow = String(Math.min(now, steps.length));
      $('span', bar).style.width = `${(Math.min(now, steps.length) / steps.length) * 100}%`;
      back.disabled = now === 0;
      next.replaceChildren(now === 0 ? 'Los geht’s' : now === steps.length ? 'Fertig' : now > steps.length ? 'Zum Rezept' : 'Weiter', icon('next'));
      if (now === 0) awake.then(() => $('#awake', body)?.replaceChildren(screenStays ? 'Der Bildschirm bleibt an, solange du kochst.' : 'Lass den Bildschirm an, solange ein Timer läuft. Bei gesperrtem Handy kann er nicht klingeln.'));
      if (moved) {
        scrollTo(0, 0);
        body.focus({ preventScroll: true });
      }
    };
    const move = (change) => {
      if (now + change > steps.length + 1) return void (location.hash = `#rezept/${id}`);
      if (now + change < 0) return;
      now += change;
      refresh(true);
    };
    back.addEventListener('click', () => move(-1));
    next.addEventListener('click', () => move(1));
    page.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowRight') move(1);
      if (event.key === 'ArrowLeft') move(-1);
    });
    let from = null;
    page.addEventListener('touchstart', ({ touches }) => (from = touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null), { passive: true });
    page.addEventListener('touchend', ({ changedTouches: [touch] }) => {
      if (!from) return;
      const x = touch.clientX - from.x;
      if (Math.abs(x) > 70 && Math.abs(touch.clientY - from.y) < 50) move(x < 0 ? 1 : -1);
      from = null;
    });
    page.replaceChildren(
      element('div', { className: 'cook-top' }, element('a', { className: 'round', href: `#rezept/${id}`, ariaLabel: 'Kochmodus beenden' }, icon('close')), element('div', {}, element('b', { textContent: recipe.title }), place), bar),
      body,
      element('div', { className: 'cook-foot' }, back, next),
    );
    refresh();
    document.title = `${recipe.title} kochen, Kochapp`;
  };
  loadRecipe(id)
    .then(draw)
    .catch((error) => page.replaceChildren(element('p', { className: 'problem', role: 'alert', textContent: error.message }), element('a', { className: 'button', href: '#rezepte', textContent: 'Zu den Rezepten' })));
  return page;
}
