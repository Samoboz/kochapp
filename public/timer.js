import { $, element, icon, toast } from './hilfen.js';
import { clock } from './kochen.js';

const KEY = 'koch-timer';
const read = () => {
  try {
    const found = JSON.parse(sessionStorage.getItem(KEY));
    return Array.isArray(found) ? found : [];
  } catch {
    return [];
  }
};
let timers = read();
let sound = null;
let ticking = 0;
const plainTitle = { text: null };

const store = () => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(timers));
  } catch {}
};

function unlock() {
  try {
    sound ??= new AudioContext();
    if (sound.state === 'suspended') sound.resume();
  } catch {}
}

function ring() {
  navigator.vibrate?.([300, 150, 300, 150, 600]);
  if (!sound) return;
  for (let beep = 0; beep < 6; beep++) {
    const from = sound.currentTime + beep * 0.42;
    const tone = sound.createOscillator();
    const volume = sound.createGain();
    tone.type = 'triangle';
    tone.frequency.value = beep % 2 ? 1175 : 880;
    volume.gain.setValueAtTime(0.0001, from);
    volume.gain.exponentialRampToValueAtTime(0.5, from + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.0001, from + 0.34);
    tone.connect(volume).connect(sound.destination);
    tone.start(from);
    tone.stop(from + 0.36);
  }
}

export function startTimer({ title, words, seconds, until }) {
  unlock();
  if (timers.some((timer) => timer.title === title && timer.words === words && timer.end > Date.now())) return toast('Dieser Timer läuft schon.');
  timers.push({ id: crypto.getRandomValues(new Uint32Array(1))[0], title, words, seconds, until, end: Date.now() + seconds * 1000, rung: 0 });
  store();
  draw();
}

function drop(id) {
  timers = timers.filter((timer) => timer.id !== id);
  store();
  draw();
}

function draw() {
  const dock = $('.timers');
  dock.replaceChildren(
    ...timers.map((timer) => {
      const stop = element('button', { type: 'button', className: 'round', ariaLabel: `Timer ${timer.words} beenden` }, icon('close'));
      stop.addEventListener('click', () => drop(timer.id));
      const node = element('div', { className: 'timer' }, element('b', {}), element('span', {}, element('span', { textContent: timer.words }), element('small', { textContent: timer.title })), stop);
      node.dataset.id = timer.id;
      return node;
    }),
  );
  document.body.classList.toggle('timing', timers.length > 0);
  clearInterval(ticking);
  if (timers.length) {
    ticking = setInterval(tick, 500);
    tick();
  } else if (plainTitle.text !== null) {
    document.title = plainTitle.text;
    plainTitle.text = null;
  }
}

function tick() {
  const now = Date.now();
  for (const timer of timers) {
    const left = (timer.end - now) / 1000;
    const node = $(`.timer[data-id="${timer.id}"]`);
    if (!node) continue;
    $('b', node).textContent = left > 0 ? clock(left) : 'Fertig';
    node.classList.toggle('over-time', left <= 0);
    if (left <= 0 && timer.rung < 3 && now - timer.end >= timer.rung * 8000) {
      if (!timer.rung) node.setAttribute('role', 'alert');
      if (!timer.rung && timer.until) $('span span', node).textContent = `${timer.words}: jetzt nachsehen`;
      timer.rung++;
      store();
      ring();
    }
  }
  const next = timers.reduce((a, b) => (a.end < b.end ? a : b)).end;
  if (!/^(?:\d|Fertig)/.test(document.title)) plainTitle.text = document.title;
  document.title = `${next > now ? clock((next - now) / 1000) : 'Fertig'}, ${plainTitle.text ?? 'Kochapp'}`;
}

export const showTimers = () => {
  if (timers.length) document.addEventListener('pointerdown', unlock, { once: true });
  draw();
};
