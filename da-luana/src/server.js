import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { openStore } from './bookings.js';
import { missingSettings, site } from './config.js';
import { createMailer } from './mail.js';
import { PHOTO_NAMES, photosOf } from './photos.js';

const env = process.env;
const dataDir = env.DATA_DIR ? resolve(env.DATA_DIR) : fileURLToPath(new URL('../data', import.meta.url));
mkdirSync(dataDir, { recursive: true });

const mailer = createMailer(env, join(dataDir, 'outbox'));
if (env.NODE_ENV === 'production') {
  const missing = [!mailer.live && 'SMTP_HOST, SMTP_USER and SMTP_PASS', !env.ADMIN_PASSWORD && 'ADMIN_PASSWORD', !env.SITE_URL && 'SITE_URL'].filter(Boolean);
  if (missing.length) {
    console.error(`Not starting: guests would book without getting a confirmation, or you couldn't manage bookings.\nSet these first: ${missing.join('; ')}`);
    process.exit(1);
  }
}

const store = openStore(join(dataDir, 'bookings.db'));
const app = createApp({ store, mailer, adminPassword: env.ADMIN_PASSWORD, trustProxy: env.TRUST_PROXY === '1' });
const port = Number(env.PORT || 3000);
const server = app.listen(port, (error) => {
  if (error) throw error;
  console.log(`B&B Da Luana is running at http://localhost:${port}`);
  if (!mailer.live) console.log(`Test mode: emails are saved in ${join(dataDir, 'outbox')} instead of being sent.`);
  if (!env.ADMIN_PASSWORD) console.log('Set ADMIN_PASSWORD to open the owner page at /admin.');
  const todo = missingSettings();
  const examples = PHOTO_NAMES.filter((name) => !photosOf(name).length);
  if (examples.length) console.log(`Example photos still in use; add your own to public/photos: ${examples.join(', ')}`);
  if (todo.length) console.log(`Still to fill in before going live (src/config.js or .env): ${todo.join(', ')}`);
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => { store.close(); process.exit(0); }));
