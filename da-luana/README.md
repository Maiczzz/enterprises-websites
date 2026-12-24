# B&B Da Luana

Website and booking system for the B&B Da Luana in San Giovanni Suergiu, in English, Italian, French, German and Dutch.

## Run it

Needs Node.js 24 or newer.

In a terminal, from the `da-luana` folder:

```
npm install
npm start
```

If Windows PowerShell says that running scripts is disabled, type `npm.cmd` instead of `npm` (`npm.cmd install`, `npm.cmd start`). Press Ctrl+C to stop the site.

Open http://localhost:3000. Without mail settings it runs in test mode: confirmation emails are saved in `data/outbox` instead of being sent. Run the tests with `npm test`.

For the owner's page at `/admin`, copy `.env.example` to `.env` and set `ADMIN_PASSWORD`. The browser asks for a user name and password; the user name can be anything.

## Change things

| What | Where |
| --- | --- |
| Room names, prices, extras, rentals, masterclass dates, address, CIN/IUN, check-in times | `src/config.js` |
| Email, phone, mail account, passwords | `.env` |
| Texts | `src/i18n/en.js`, `it.js`, `fr.js`, `de.js`, `nl.js` |
| Photos | `public/photos` |
| Colours and layout | `public/css/site.css` |
| About us page | texts in `src/i18n` (`about`), portraits in `public/img/team` |
| Photo credits | `src/photos.js`, shown at `/en/credits` |

At start, the server prints the settings that are still empty.

To add a language, copy `src/i18n/en.js`, translate it, add it to `src/i18n/index.js` and put its flag in `public/img/flags` (named after the language code). Also add its Italian name in `src/mail.js`.

### Photos

Put the files in `public/photos` with these names (`.jpg`, `.png`, `.webp` or `.avif`). Each one replaces the example photo from `public/examples`. Don't go live with example photos of the rooms: guests must see the real ones.

`nettuno` · `corallo` · `maestrale` · `terrace` · `kitchen` · `aperitivo` · `breakfast` · `barbecue` · `masterclass` · `car` · `sup` · `kite`

For more photos of the same thing add a number: `nettuno.jpg`, `nettuno-2.jpg`, `nettuno-3.jpg`. They become a gallery with arrows under the picture. Resize them to about 1600 px wide first, or pages will load slowly on phones.

## How bookings work

- Bookings are in one SQLite file, `data/bookings.db`. **Back it up.**
- The database holds one row per room per night and refuses a second one, so a room can't be booked twice.
- Guests pick the rooms by name. Names are in `src/config.js`; never change a room's `id`, because existing bookings refer to it.
- The server recalculates every price. Extras with `price: null` are shown as "to be confirmed" and left out of the total.
- Rentals (car, SUP, kitesurf) are blocked per day. Set how many you own with `units` in `src/config.js`.
- A cancelled booking frees its nights and rentals. The guest isn't emailed about it.

## Put it online

It needs a host that runs Node.js and has a **permanent disk** for the database; static hosting such as GitHub Pages can't take bookings. Set the variables in `.env.example`, plus `NODE_ENV=production`. In production the server won't start without working mail settings, `SITE_URL` and `ADMIN_PASSWORD`.
