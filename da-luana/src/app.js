import { createHash, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { BookingError } from './bookings.js';
import { rules, site } from './config.js';
import { addDays, today } from './dates.js';
import { languages } from './i18n/index.js';
import { aboutPage } from './views/about.js';
import { adminPage } from './views/admin.js';
import { bookPage } from './views/book.js';
import { homePage } from './views/home.js';
import { creditsPage, notFoundPage, privacyPage } from './views/simple.js';

const HOUR = 3_600_000;

/** Counts events per visitor over the last hour. */
function hourlyLimit(max) {
  const seen = new Map();
  const recent = (ip) => (seen.get(ip) ?? []).filter((time) => time > Date.now() - HOUR);
  return {
    reached: (ip) => recent(ip).length >= max,
    count(ip) {
      if (seen.size > 5000) for (const key of seen.keys()) if (!recent(key).length) seen.delete(key);
      seen.set(ip, [...recent(ip), Date.now()]);
    },
  };
}

export function createApp({ store, mailer, adminPassword, trustProxy = false }) {
  const app = express();
  app.disable('x-powered-by');
  if (trustProxy) app.set('trust proxy', 1);

  app.use((req, res, next) => {
    res.set({
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Cache-Control': 'no-cache',
    });
    next();
  });
  app.use(express.static(fileURLToPath(new URL('../public', import.meta.url)), {
    index: false,
    maxAge: '1h',
    // Styles and scripts are checked for changes on every visit, so nobody keeps seeing an old design.
    setHeaders: (res, file) => { if (/\.(css|js)$/.test(file)) res.set('Cache-Control', 'no-cache'); },
  }));

  /* ---------- pages ---------- */
  app.get('/', (req, res) => res.vary('Accept-Language').redirect(302, `/${req.acceptsLanguages(...languages) || 'en'}`));
  for (const lang of languages) {
    app.get(`/${lang}`, (req, res) => res.send(homePage(lang)));
    app.get(`/${lang}/book`, (req, res) => res.send(bookPage(lang)));
    app.get(`/${lang}/about`, (req, res) => res.send(aboutPage(lang)));
    app.get(`/${lang}/privacy`, (req, res) => res.send(privacyPage(lang)));
    app.get(`/${lang}/credits`, (req, res) => res.send(creditsPage(lang)));
  }
  app.get('/robots.txt', (req, res) => res.type('text').send('User-agent: *\nDisallow: /admin\nDisallow: /api\n'));

  /* ---------- booking ---------- */
  app.get('/api/availability', (req, res) => {
    const now = today(site.timezone);
    const end = addDays(now, rules.horizonDays);
    res.set('Cache-Control', 'no-store').json({ rooms: store.takenNights(now, end), rentals: store.rentedOut(now, end) });
  });

  const bookingLimit = hourlyLimit(5);
  const announced = new Map(); // so that a repeated request never sends the email twice
  app.post('/api/bookings', express.json({ limit: '20kb' }), async (req, res) => {
    if (req.body?.fax2) throw new BookingError('server'); // hidden field that only robots fill in
    if (bookingLimit.reached(req.ip)) throw new BookingError('busy', 429);
    const { booking, isNew } = store.book(req.body);
    if (isNew) bookingLimit.count(req.ip);
    if (!announced.has(booking.code)) announced.set(booking.code, mailer.announce(booking));
    const { code, name, email, checkIn, checkOut, nights, guests, roomIds, extras, total, unpriced } = booking;
    res.status(isNew ? 201 : 200).json({
      code, name, email, checkIn, checkOut, nights, guests, rooms: roomIds, extras, total, unpriced,
      mail: await announced.get(code),
    });
  });

  /* ---------- owner's page ---------- */
  const loginLimit = hourlyLimit(20);
  const digest = (v) => createHash('sha256').update(v).digest();
  const admin = express.Router();
  admin.use((req, res, next) => {
    if (!adminPassword) return res.status(404).send(notFoundPage('it'));
    if (loginLimit.reached(req.ip)) return res.status(429).type('text').send('Troppi tentativi. Riprova tra un’ora.');
    const [, encoded = ''] = (req.get('authorization') ?? '').split(' ');
    const given = Buffer.from(encoded, 'base64').toString().split(':').slice(1).join(':');
    if (!timingSafeEqual(digest(given), digest(adminPassword))) {
      if (encoded) loginLimit.count(req.ip);
      return res.set('WWW-Authenticate', 'Basic realm="Da Luana", charset="UTF-8"').status(401).type('text').send('Password richiesta.');
    }
    // Changes are accepted only from this site's own pages.
    if (req.method === 'POST' && URL.parse(req.get('origin') ?? '')?.host !== req.get('host')) return res.sendStatus(403);
    res.set('Cache-Control', 'no-store');
    next();
  });
  admin.use(express.urlencoded({ extended: false, limit: '20kb' }));
  const MESSAGES = {
    cancelled: 'Fatto: le date sono di nuovo libere.', blocked: 'Fatto: le date sono chiuse.',
    taken: 'La camera è già occupata in quelle date.', dates: 'Controlla le date: la fine deve venire dopo l’inizio.',
  };
  admin.get('/', (req, res) => res.send(adminPage(store.upcoming(today(site.timezone)), MESSAGES[req.query.m])));
  admin.post('/cancel', (req, res) => {
    store.cancel(Number(req.body.id));
    res.redirect(303, '/admin?m=cancelled');
  });
  admin.post('/block', (req, res) => {
    try {
      store.block(req.body);
      res.redirect(303, '/admin?m=blocked');
    } catch (error) {
      if (!(error instanceof BookingError)) throw error;
      res.redirect(303, `/admin?m=${error.code}`);
    }
  });
  app.use('/admin', admin);

  /* ---------- everything else ---------- */
  app.use((req, res) => {
    const first = req.path.split('/')[1];
    res.status(404).send(notFoundPage(languages.includes(first) ? first : 'en'));
  });
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const known = error instanceof BookingError;
    if (!known && !(error.status < 500)) console.error(error);
    res.status(error.status ?? 500).json({ error: known ? error.code : 'server' });
  });
  return app;
}
