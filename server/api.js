import { isLoose } from '../public/gleich.js';
import { daysBetween, isTooOld, isUsable, stateOf, today } from '../public/haltbar.js';
import { SESSION_DAYS, nameKey } from './konten.js';
import { passwordProblem, readLines, readName, readRecipeId, readSave, readStock } from './pruefen.js';
import { COURSES, TIMES, WISHES } from './rezepte.js';

const COOKIE = 'kochapp';
const MAX_BODY = 1_000_000;
const WINDOW = 15 * 60 * 1000;

class Refusal extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const cookie = (token, seconds) => `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${seconds}`;
const KEEP = SESSION_DAYS * 24 * 60 * 60;

function createLimiter() {
  const seen = new Map();
  const recent = (key) => (seen.get(key) ?? []).filter((time) => Date.now() - time < WINDOW);
  return {
    take(limits) {
      if (seen.size > 5000) for (const key of seen.keys()) if (!recent(key).length) seen.delete(key);
      if (limits.some(([key, max]) => recent(key).length >= max)) throw new Refusal(429, 'Zu viele Versuche. Warte 15 Minuten und versuch es dann noch einmal.');
      for (const [key] of limits) seen.set(key, [...recent(key), Date.now()]);
    },
    giveBack(limits) {
      for (const [key] of limits) seen.set(key, recent(key).slice(0, -1));
    },
  };
}

async function readBody(request) {
  if (!/^application\/json\b/i.test(request.headers['content-type'] ?? '')) throw new Refusal(415, 'Diese Anfrage passt nicht zur App.');
  const parts = [];
  let size = 0;
  for await (const part of request) {
    size += part.length;
    if (size > MAX_BODY) throw new Refusal(413, 'Das ist zu viel auf einmal.');
    parts.push(part);
  }
  try {
    const body = JSON.parse(Buffer.concat(parts).toString('utf8'));
    if (typeof body === 'object' && body !== null) return body;
  } catch {}
  throw new Refusal(400, 'Diese Anfrage passt nicht zur App.');
}

function checkOrigin({ headers }) {
  let host = null;
  try {
    host = new URL(headers.origin).host;
  } catch {}
  if (!host || host !== headers.host) throw new Refusal(403, 'Diese Anfrage kommt nicht aus der App.');
}

export function createApi(accounts, recipes) {
  const limiter = createLimiter();
  const readToken = (request) =>
    (request.headers.cookie ?? '')
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${COOKIE}=`))
      ?.slice(COOKIE.length + 1);

  const whoIs = (request) => {
    const token = readToken(request);
    return token ? accounts.readSession(token) : null;
  };

  const book = () => {
    if (!recipes) throw new Refusal(503, 'Die Rezepte sind auf dem PC noch nicht eingerichtet.');
    return recipes;
  };

  const atHome = (user) => {
    const now = today();
    const usable = accounts.stock(user).filter((entry) => isUsable(entry, now) && !isLoose(entry.name));
    const soon = new Map();
    for (const entry of usable) if (stateOf(entry, now) === 'bald') soon.set(entry.name, Math.min(daysBetween(now, entry.until), soon.get(entry.name) ?? Infinity));
    return { names: new Set(usable.map(({ name }) => name)), soon };
  };

  const whenFull = (work, message) => {
    try {
      return work();
    } catch (error) {
      if (error instanceof RangeError) throw new Refusal(409, message);
      throw error;
    }
  };
  const STOCK_FULL = 'Dein Vorrat ist voll. Räum erst Aufgebrauchtes weg.';

  function readSearch(params) {
    const pick = (name, allowed) => (allowed.includes(params.get(name)) ? params.get(name) : null);
    const from = Number(params.get('ab'));
    return {
      suche: (params.get('suche') ?? '').slice(0, 100),
      was: pick('was', COURSES),
      woher: (params.get('woher') ?? '').slice(0, 40) || null,
      wann: pick('wann', TIMES),
      fuer: (params.get('fuer') ?? '').split(',').filter((wish) => WISHES.includes(wish)),
      ab: Number.isInteger(from) && from > 0 ? Math.min(from, 20_000) : 0,
    };
  }

  const signedIn = (request) => {
    const token = readToken(request);
    const user = token ? accounts.readSession(token) : null;
    if (!user) throw new Refusal(401, 'Du bist nicht mehr angemeldet.');
    return { ...user, token };
  };

  async function confirm(request, name, password, wrong) {
    const limits = [[`von ${request.socket.remoteAddress}`, 20], [`für ${nameKey(name)}`, 10]];
    limiter.take(limits);
    const user = typeof password === 'string' && password.length <= 200 ? await accounts.check(name, password) : null;
    if (!user) throw new Refusal(403, wrong);
    limiter.giveBack(limits);
    return user;
  }

  const welcome = (user, status = 200) => {
    const token = accounts.startSession(user);
    return { status, cookie: cookie(token, KEEP), body: accounts.everything(accounts.readSession(token)) };
  };

  const routes = {
    'GET /api/ich': (request) => {
      const token = readToken(request);
      const user = token ? accounts.readSession(token) : null;
      if (!user) return { body: { user: null, purchases: [], learned: {}, saved: [], list: [], stock: [] } };
      return { body: accounts.everything(user), cookie: user.renewed ? cookie(token, KEEP) : null };
    },
    'POST /api/konto': async (request) => {
      const body = await readBody(request);
      const name = readName(body.name);
      if (!name) throw new Refusal(400, 'Der Name braucht 2 bis 30 Buchstaben oder Ziffern.');
      const problem = passwordProblem(body.password, name);
      if (problem) throw new Refusal(400, problem);
      limiter.take([[`neu ${request.socket.remoteAddress}`, 10]]);
      const user = await accounts.create(name, body.password);
      if (!user) throw new Refusal(409, 'Diesen Namen gibt es schon. Nimm einen anderen oder melde dich an.');
      return welcome(user, 201);
    },
    'POST /api/anmelden': async (request) => {
      const body = await readBody(request);
      const name = readName(body.name);
      const wrong = 'Name oder Passwort stimmt nicht.';
      if (!name) throw new Refusal(403, wrong);
      return welcome(await confirm(request, name, body.password, wrong));
    },
    'POST /api/abmelden': (request) => {
      const token = readToken(request);
      const user = token ? accounts.readSession(token) : null;
      if (user) accounts.endSession(user);
      return { status: 204, cookie: cookie('', 0) };
    },
    'POST /api/andere-abmelden': (request) => {
      const user = signedIn(request);
      accounts.endOthers(user);
      return { body: accounts.everything(user) };
    },
    'PUT /api/passwort': async (request) => {
      const user = signedIn(request);
      const body = await readBody(request);
      const problem = passwordProblem(body.next, user.name);
      if (problem) throw new Refusal(400, problem);
      await confirm(request, user.name, body.password, 'Das bisherige Passwort stimmt nicht.');
      await accounts.setPassword(user, body.next, user.hash);
      return { body: accounts.everything(user) };
    },
    'DELETE /api/konto': async (request) => {
      const user = signedIn(request);
      const body = await readBody(request);
      await confirm(request, user.name, body.password, 'Das Passwort stimmt nicht.');
      accounts.remove(user);
      return { status: 204, cookie: cookie('', 0) };
    },
    'POST /api/einkaeufe': async (request) => {
      const user = signedIn(request);
      const data = readSave(await readBody(request));
      if (!data) throw new Refusal(400, 'Der Einkauf ist nicht vollständig.');
      if (!whenFull(() => accounts.save(user, data.purchases, data.learned), STOCK_FULL)) throw new Refusal(409, 'Dein Konto ist voll. Lösche alte Einkäufe.');
      return { status: 201, body: accounts.everything(user) };
    },
    'POST /api/liste': async (request) => {
      const user = signedIn(request);
      const lines = readLines(await readBody(request));
      if (!lines) throw new Refusal(400, 'Die Liste ist nicht vollständig.');
      whenFull(() => accounts.write(user, lines), 'Die Liste ist voll. Räum erst Erledigtes weg.');
      return { body: accounts.everything(user) };
    },
    'POST /api/vorrat': async (request) => {
      const user = signedIn(request);
      const entries = readStock(await readBody(request));
      if (!entries) throw new Refusal(400, 'Diese Zutat ist nicht vollständig.');
      if (entries.some(({ until, sure, frozen }) => until && sure && !frozen && isTooOld(until))) throw new Refusal(400, 'Das Datum liegt zu weit zurück. Stimmt das Jahr?');
      whenFull(() => accounts.putStock(user, entries), STOCK_FULL);
      return { body: accounts.everything(user) };
    },
    'GET /api/rezepte': (request, params) => {
      const wanted = readSearch(params);
      const mine = params.get('mein');
      if (mine === 'gemerkt') return { body: book().find({ ...wanted, only: accounts.saved(signedIn(request)) }) };
      if (mine === 'vorrat') return { body: book().find({ ...wanted, names: atHome(signedIn(request)).names }) };
      if (mine === 'bald') return { body: book().find({ ...wanted, ...atHome(signedIn(request)) }) };
      return { body: book().find(wanted) };
    },
    'GET /api/rezepte/start': (request) => {
      const user = whoIs(request);
      return { body: book().start(user ? atHome(user) : {}) };
    },
  };

  const single = [
    [
      'DELETE',
      /^\/api\/einkaeufe\/([\w-]{8,40})$/,
      (request, id) => {
        const user = signedIn(request);
        accounts.dropPurchase(user, id);
        return { body: accounts.everything(user) };
      },
    ],
    [
      'DELETE',
      /^\/api\/vorrat\/([\w-]{8,44})$/,
      (request, id) => {
        const user = signedIn(request);
        accounts.dropStock(user, id);
        return { body: accounts.everything(user) };
      },
    ],
    [
      'GET',
      /^\/api\/rezepte\/([\w-]{3,90})$/,
      (request, id) => {
        const recipe = readRecipeId(id) && book().read(id);
        if (!recipe) throw new Refusal(404, 'Dieses Rezept gibt es nicht.');
        return { body: recipe };
      },
    ],
    [
      'PUT',
      /^\/api\/gemerkt\/([\w-]{3,90})$/,
      (request, id) => {
        const user = signedIn(request);
        if (!book().has(id)) throw new Refusal(404, 'Dieses Rezept gibt es nicht.');
        if (!accounts.keep(user, id)) throw new Refusal(409, 'Du hast schon sehr viele Rezepte gemerkt. Nimm erst welche heraus.');
        return { body: accounts.everything(user) };
      },
    ],
    [
      'DELETE',
      /^\/api\/gemerkt\/([\w-]{3,90})$/,
      (request, id) => {
        const user = signedIn(request);
        accounts.unkeep(user, id);
        return { body: accounts.everything(user) };
      },
    ],
  ];

  return async function answer(request, response, headers) {
    const send = (status, body, setCookie) => {
      response.writeHead(status, {
        ...headers,
        'Cache-Control': 'no-store',
        ...(setCookie ? { 'Set-Cookie': setCookie } : {}),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json; charset=utf-8' }),
        ...(request.complete ? {} : { Connection: 'close' }),
      });
      response.end(body === undefined ? undefined : JSON.stringify(body));
    };
    try {
      const { pathname, searchParams } = new URL(request.url, 'http://localhost');
      if (request.method !== 'GET') checkOrigin(request);
      const [, pattern, work] = single.find(([method, path]) => method === request.method && path.test(pathname)) ?? [];
      const route = routes[`${request.method} ${pathname}`] ?? (work && (() => work(request, pathname.match(pattern)[1])));
      if (!route) throw new Refusal(404, 'Das gibt es hier nicht.');
      const { status = 200, body, cookie: setCookie } = await route(request, searchParams);
      send(status, body, setCookie);
    } catch (error) {
      if (error instanceof Refusal) return send(error.status, { error: error.message });
      if (response.destroyed || request.errored) return;
      console.error(error);
      send(500, { error: 'Auf dem Server ist etwas schiefgegangen.' });
    }
  };
}
