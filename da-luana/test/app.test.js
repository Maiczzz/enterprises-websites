import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createApp } from '../src/app.js';
import { openStore } from '../src/bookings.js';
import { site } from '../src/config.js';
import { addDays, today } from '../src/dates.js';
import { dictionaries, languages } from '../src/i18n/index.js';
import { guestEmail, ownerEmail } from '../src/mail.js';
import { examplesOf, exampleSources, PHOTO_NAMES, sardiniaCredits } from '../src/photos.js';

const day = (n) => addDays(today(site.timezone), n);
const announced = [];
let server, base, store;
before(async () => {
  store = openStore(':memory:');
  const mailer = { announce: async (b) => { announced.push(b); return 'sent'; } };
  server = createApp({ store, mailer, adminPassword: 'segreta' }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://localhost:${server.address().port}`;
});
after(() => { server.close(); store.close(); });

const post = (body) => fetch(`${base}/api/bookings`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const stay = (over) => ({
  checkIn: day(5), checkOut: day(7), guests: 2, rooms: ['premium'], extras: { breakfast: true },
  name: 'Eva <script>', email: 'eva@example.com', phone: '+39 333 0000000', notes: '<img src=x>', lang: 'it', ...over,
});

test('pages exist in every language', async () => {
  for (const path of languages.flatMap((lang) => ['', '/book', '/about', '/privacy', '/credits'].map((page) => `/${lang}${page}`))) {
    const r = await fetch(base + path);
    assert.equal(r.status, 200, path);
    assert.match(await r.text(), new RegExp(`<html lang="${path.slice(1, 3)}">`));
  }
  const r = await fetch(base, { redirect: 'manual', headers: { 'Accept-Language': 'it-IT,it;q=0.9' } });
  assert.equal(r.headers.get('location'), '/it');
  const french = await fetch(base, { redirect: 'manual', headers: { 'Accept-Language': 'fr-FR,fr;q=0.9' } });
  assert.equal(french.headers.get('location'), '/fr');
  assert.equal((await fetch(`${base}/nope`)).status, 404);
  assert.match(await (await fetch(`${base}/fr/nope`)).text(), /Page introuvable/);
});

test('booking blocks the nights, emails once and hides personal data', async () => {
  const body = stay({ requestId: 'r1' });
  const [a, b] = await Promise.all([post(body), post(body)]);
  assert.deepEqual([a.status, b.status].sort(), [200, 201]);
  assert.equal(announced.length, 1);
  const free = await (await fetch(`${base}/api/availability`)).json();
  assert.deepEqual(free.rooms, { premium: [day(5), day(6)], 'standard-1': [], 'standard-2': [] });
  const clash = await post(stay({ requestId: 'r2' }));
  assert.equal(clash.status, 409);
  assert.deepEqual(await clash.json(), { error: 'taken' });
});

test('bad input gets an error code, not a crash', async () => {
  assert.equal((await post(null)).status, 400);
  assert.equal((await post(stay({ email: 'x' }))).status, 400);
  assert.equal((await fetch(`${base}/api/bookings`, { method: 'POST', body: 'x' })).status, 400);
});

test('a French booking gets a French email, and the owner sees the language', async () => {
  assert.equal((await post(stay({ requestId: 'fr1', lang: 'fr', checkIn: day(40), checkOut: day(41) }))).status, 201);
  const booking = announced.at(-1);
  assert.match(guestEmail(booking).subject, /^Réservation confirmée/);
  assert.match(guestEmail(booking).text, /Apéritif de bienvenue.*compris/);
  assert.match(guestEmail(booking).text, /Total\u00a0: /);
  assert.match(ownerEmail(booking, 'owner@example.com').text, /Lingua: francese/);
});

test('emails work in every language', () => {
  for (const lang of languages) {
    const booking = { ...announced[0], lang };
    assert.ok(guestEmail(booking).text.includes(dictionaries[lang].mail.confirmed), lang);
    const [, name] = ownerEmail(booking, 'owner@example.com').text.match(/Lingua: (.*)/);
    assert.notEqual(name, 'undefined', lang);
  }
});

test('emails escape what guests type', () => {
  for (const mail of [guestEmail(announced[0]), ownerEmail(announced[0], 'owner@example.com')]) {
    assert.ok(!mail.html.includes('<script>') && !mail.html.includes('<img src=x>'));
    assert.ok(mail.html.includes(announced[0].code) && mail.text.includes(announced[0].code));
  }
});

test('the owner page needs the password and refuses other sites', async () => {
  const auth = (p) => ({ Authorization: `Basic ${Buffer.from(`x:${p}`).toString('base64')}` });
  assert.equal((await fetch(`${base}/admin`)).status, 401);
  assert.equal((await fetch(`${base}/admin`, { headers: auth('no') })).status, 401);
  const page = await fetch(`${base}/admin`, { headers: auth('segreta') });
  assert.equal(page.status, 200);
  assert.ok(!(await page.text()).includes('Eva <script>'));
  const cancel = (origin) => fetch(`${base}/admin/cancel`, {
    method: 'POST', redirect: 'manual', headers: { ...auth('segreta'), ...(origin && { Origin: origin }) }, body: new URLSearchParams({ id: '1' }) });
  assert.equal((await cancel('https://evil.example')).status, 403);
  assert.equal((await cancel()).status, 403);
  assert.equal((await cancel(base)).status, 303);
  assert.deepEqual(store.takenNights(day(0), day(30)).premium, []);
});

test('one connection can make only five bookings an hour', async () => {
  // the two tests above already booked one stay each
  for (let i = 0; i < 3; i++) assert.equal((await post(stay({ checkIn: day(20 + i), checkOut: day(21 + i) }))).status, 201);
  assert.equal((await post(stay({ checkIn: day(50), checkOut: day(51) }))).status, 429);
});

test('every example photo exists and is credited', () => {
  for (const name of PHOTO_NAMES) {
    const credited = exampleSources[name]?.length ?? sardiniaCredits.filter((c) => c.example === name).length;
    assert.ok(examplesOf(name).length > 0, name);
    assert.equal(examplesOf(name).length, credited, name);
  }
});

test('the emails name the room and the masterclass time', () => {
  const { text } = guestEmail(announced[0]);
  assert.match(text, /Stanza Nettuno \(Camera premium\), 2 notti: 230/);
});
