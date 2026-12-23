import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { bestOf } from './auswahl.js';
import { avoidIn, fluxOf, fluxText, paintable, pictureText } from './bildtext.js';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const home = process.env.KOCHAPP_BILDMODELL ?? here('../../bildmodell');
const pictures = here('../daten/gerichtbilder');
const target = process.env.KOCHAPP_BILDER ?? pictures;
const PORT = 4199;
const base = `http://127.0.0.1:${PORT}`;
const args = process.argv.slice(2);
const until = args.includes('--bis') ? endOf(args.splice(args.indexOf('--bis'), 2)[1]) : Infinity;
const best = args[0] === '--beste' ? Number(args[1]) : 0;
const wanted = best ? [] : args;

function endOf(time = '') {
  const [, hour, minute] = time.match(/^(\d{1,2}):(\d{2})$/) ?? [];
  if (!hour) {
    console.error('Nach --bis fehlt die Uhrzeit, zum Beispiel --bis 6:30.');
    process.exit(1);
  }
  const end = new Date();
  end.setHours(Number(hour), Number(minute), 0, 0);
  if (end <= new Date()) end.setDate(end.getDate() + 1);
  return end.getTime();
}

const db = new DatabaseSync(process.env.KOCHAPP_REZEPTE ?? here('../daten/rezepte.db'), { readOnly: true });
const all = db.prepare('SELECT card, data FROM recipes').all().map(({ card, data }) => ({ ...JSON.parse(data), score: JSON.parse(card).score }));
db.close();
const chosen = wanted.length ? wanted.map((name) => all.find(({ id, title }) => id === name || title === name) ?? console.log(`Nicht gefunden: ${name}`)).filter(Boolean) : best ? bestOf(all, best) : all;
mkdirSync(target, { recursive: true });
const possible = chosen.filter(({ title }) => paintable(title));
const open = possible.filter(({ id }) => ![target, pictures].some((folder) => existsSync(join(folder, `${id}.webp`))));
console.log(`${possible.length - open.length} fertig, ${open.length} offen, ${chosen.length - possible.length} bleiben ohne Bild.`);
if (!open.length) process.exit(0);

const seedFor = (id) => [...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 2_000_000_000, 7);

const zImage = {
  files: ['z_image_turbo-Q6_K.gguf', 'Qwen3-4B-Q4_K_M.gguf', 'z_image_vae.safetensors'],
  steps: 8,
  request(recipe) {
    const prompt = pictureText(recipe);
    const avoid = avoidIn(prompt);
    return { prompt, extra: { seed: seedFor(recipe.id), ...(avoid && { negative_prompt: avoid }), sample_params: { sample_steps: 8, ...(avoid && { guidance: { txt_cfg: 1.6 } }) } } };
  },
};
const flux = {
  files: ['flux3/flux3-image-klein-Q6_K.gguf', 'flux3/Qwen3VL-4B-Instruct-Q4_K_M.gguf', 'flux3/flux2_vae.safetensors'],
  steps: 16,
  request(recipe) {
    const { template } = fluxOf(recipe.title);
    return { prompt: fluxText(recipe), extra: { seed: seedFor(recipe.id), sample_params: { sample_steps: 16 } }, template: template && join(pictures, `${template}.webp`) };
  },
};

let painter = null;
let gone = true;
let log = [];
async function stop() {
  if (!gone) {
    const ended = once(painter, 'exit');
    painter.kill();
    await ended;
  }
  if (process.env.KOCHAPP_BILDER_LOG) writeFileSync(process.env.KOCHAPP_BILDER_LOG, log.join(''));
}
const giveUp = async () => (await stop(), process.exit(1));
process.on('SIGINT', giveUp);

async function start({ files, steps }) {
  const [diffusion, llm, vae] = files.map((name) => join(home, 'modelle', name));
  const missing = [diffusion, llm, vae].find((path) => !existsSync(path));
  if (missing) {
    console.error(`Die Datei ${missing} fehlt.`);
    process.exit(1);
  }
  log = [];
  gone = false;
  painter = spawn(join(home, 'programm', 'sd-server.exe'), ['--listen-ip', '127.0.0.1', '--listen-port', String(PORT), '--diffusion-model', diffusion, '--llm', llm, '--vae', vae, '--attn-type', 'flash', '--steps', String(steps), '--cfg-scale', '1.0'], { cwd: join(home, 'programm'), windowsHide: true });
  for (const stream of [painter.stdout, painter.stderr]) stream.on('data', (part) => (log.push(String(part)), log.length > 400 && log.shift()));
  painter.on('exit', () => (gone = true));
  for (let tries = 0; ; tries++) {
    if (gone || tries > 240) {
      console.error(`Das Bildprogramm startet nicht.\n${log.join('').slice(-3000)}`);
      await giveUp();
    }
    if (await fetch(`${base}/v1/models`).then(({ ok }) => ok, () => false)) return;
    await new Promise((done) => setTimeout(done, 500));
  }
}

const post = async (path, body) => {
  const response = await fetch(`${base}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(280_000) });
  if (!response.ok) throw new Error(`${response.status} ${(await response.text()).slice(0, 300)}`);
  return response.json();
};

async function paint({ prompt, extra, template }) {
  if (!template) {
    const { data } = await post('/v1/images/generations', { prompt: `${prompt} <sd_cpp_extra_args>${JSON.stringify(extra)}</sd_cpp_extra_args>`, size: '1024x768', n: 1, output_format: 'webp', output_compression: 82 });
    return data[0].b64_json;
  }
  const { id } = await post('/sdcpp/v1/img_gen', { prompt, ...extra, width: 1024, height: 768, batch_count: 1, ref_images: [readFileSync(template).toString('base64')], output_format: 'webp', output_compression: 82 });
  for (let waited = 0; waited < 280; waited++) {
    await new Promise((done) => setTimeout(done, 1000));
    const { status, error, result } = await fetch(`${base}/sdcpp/v1/jobs/${id}`).then((response) => response.json());
    if (status === 'completed') return result.images[0].b64_json;
    if (status === 'failed' || status === 'cancelled') throw new Error(JSON.stringify(error));
  }
  throw new Error('Zeit überschritten');
}

let spent = 0;
let done = 0;
for (const [model, recipes] of [[zImage, open.filter(({ title }) => !fluxOf(title))], [flux, open.filter(({ title }) => fluxOf(title))]]) {
  if (!recipes.length || Date.now() >= until) continue;
  await start(model);
  let failed = 0;
  for (const recipe of recipes) {
    if (Date.now() >= until) break;
    const started = Date.now();
    let image;
    done++;
    try {
      image = await paint(model.request(recipe));
    } catch ({ message }) {
      console.error(`${recipe.title}: ${message}`);
      if (gone || ++failed >= 5) await giveUp();
      continue;
    }
    failed = 0;
    const file = join(target, `${recipe.id}.webp`);
    writeFileSync(`${file}.neu`, Buffer.from(image, 'base64'));
    renameSync(`${file}.neu`, file);
    spent += Date.now() - started;
    console.log(`${done}/${open.length} ${recipe.title}: ${((Date.now() - started) / 1000).toFixed(1)} s, noch etwa ${Math.round(((spent / done) * (open.length - done)) / 60_000)} min`);
  }
  await stop();
}
if (done < open.length) console.log(`Schluss für heute, ${open.length - done} Bilder sind noch offen.`);
