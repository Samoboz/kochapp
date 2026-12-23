import { pictureFile, tintOf } from './bilder.js';
import { today } from './haltbar.js';

export const $ = (selector, root = document) => root.querySelector(selector);

export const element = (tag, properties = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== ''));
  return node;
};

const ICONS = {
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  alert: 'M12 7v6M12 16.8v.2',
  camera: 'M4 8.5h3.2L9 6h6l1.8 2.5H20V19H4zM12 16.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z',
  file: 'M7 4h7l4 4v12H7zM14 4v4h4',
  close: 'M6 6l12 12M18 6L6 18',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.4 15.4L20 20',
  sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  heart: 'M12 20C5 15.2 3.5 12 3.5 9.2A4.4 4.4 0 0 1 12 7.4a4.4 4.4 0 0 1 8.5 1.8C20.5 12 19 15.2 12 20z',
  clock: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 7.5V12l3 2',
  minus: 'M5 12h14',
  plus: 'M5 12h14M12 5v14',
  play: 'M8 5.5v13l10-6.5z',
  sun: 'M12 16.2a4.2 4.2 0 1 0 0-8.400 4.200 4.200 0 0 0 0 8.400zM12 3v1.800M12 19.200V21M3 12h1.800M19.200 12H21M5.600 5.600l1.300 1.300M17.100 17.100l1.300 1.300M18.400 5.600l-1.300 1.300M6.900 17.100l-1.300 1.300',
  moon: 'M19.500 14.200A8 8 0 0 1 9.800 4.500a8 8 0 1 0 9.700 9.700z',
  list: 'M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.2M4.5 12h.2M4.5 17.5h.2',
  pot: 'M5 10.5h14V16a3.5 3.5 0 0 1-3.5 3.5h-7A3.5 3.5 0 0 1 5 16zM2.5 12.5H5M19 12.5h2.5M9 4.5v2.800M12 3.5v3.800M15 4.5v2.800',
  jar: 'M7.5 3.500h9v3.200h-9zM8.500 6.700C6.800 7.600 6 8.800 6 10.500V18a2.500 2.500 0 0 0 2.500 2.500h7A2.500 2.500 0 0 0 18 18v-7.500c0-1.700-.8-2.900-2.500-3.800M6 11.500h12M6 16.500h12',
  receipt: 'M6 3.5l2 1.5 2-1.5 2 1.5 2-1.5 2 1.5 2-1.5v17l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5-2 1.5zM9.5 9.5h5M9.5 13.5h5',
  flame: 'M12 20.5c-3.600 0-6-2.400-6-5.700 0-4.300 4.300-5.600 4.600-11.300 3.600 1.800 7.400 6 7.400 11 0 3.600-2.400 6-6 6z',
  oven: 'M4.5 4.5h15v15h-15zM4.5 9h15M8 6.800h.2M11 6.800h.2M8 12.5h8v3.5H8z',
};

export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'icon');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
}

export const food = (file, lazy = true) => element('img', { src: `bilder/${file}.webp`, alt: '', width: 128, height: 128, decoding: 'async', loading: lazy ? 'lazy' : 'eager', draggable: false });
export const picture = (name, group) => (name || group === 'Kein Lebensmittel' ? element('span', { className: `pic ${tintOf(name, group)}` }, food(pictureFile(name, group))) : element('span', { className: 'pic open', textContent: '?', ariaHidden: 'true' }));

const PARTS = /(?<=[a-zäöüß]{4})(zwiebeln|brust|kartoffeln|käse|fleisch|milch|soße|brötchen|püree|salat|mischung|beeren|stäbchen|flocken|butter|tomaten|gericht|nudeln|pulver|stärke|gurken|bohnen|erbsen|creme|getränk|drink|gebäck|teig|futter|würstchen|zutaten|frucht)/g;
export const soft = (name) => name.replace(PARTS, '\u00ad$1');

export const money = (cents) => (cents / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export { today };
export const showDate = (date) => new Date(`${date}T12:00:00`).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', ...(date.slice(0, 4) === today().slice(0, 4) ? {} : { year: 'numeric' }) });
export const many = (count) => (count === 1 ? '1 Zutat' : `${count} Zutaten`);
export const purchasesText = (count) => (count === 1 ? '1 Einkauf' : `${count} Einkäufe`);

export const amount = ({ count, size }) => {
  const big = size && size.value >= 1000 && { g: 'kg', ml: 'l' }[size.unit];
  const one = size && `${(big ? size.value / 1000 : size.value).toLocaleString('de-DE')} ${big || size.unit}`;
  if (count > 1) return one ? `${count} × ${one}` : `${count} ×`;
  return one ?? '';
};

export function twice(text, question, action, className = 'link danger') {
  const button = element('button', { type: 'button', className, textContent: text });
  let wait = 0;
  const calm = () => {
    clearTimeout(wait);
    delete button.dataset.sure;
    button.textContent = text;
  };
  button.addEventListener('click', () => {
    if (button.dataset.sure) return action(button);
    button.dataset.sure = 'ja';
    button.textContent = question;
    clearTimeout(wait);
    wait = setTimeout(calm, 5000);
  });
  button.addEventListener('blur', calm);
  return button;
}

let hide = 0;
export function toast(text, undo) {
  const node = $('.toast');
  clearTimeout(hide);
  node.replaceChildren(text);
  if (undo) {
    const button = element('button', { type: 'button', textContent: undo.name });
    button.addEventListener('click', () => {
      node.classList.remove('shown');
      undo.work();
    });
    node.append(button);
  }
  node.classList.add('shown');
  hide = setTimeout(() => node.classList.remove('shown'), undo ? 8000 : 4500);
}

export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, '0')).join('');
