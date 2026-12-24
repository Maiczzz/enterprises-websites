import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import nodemailer from 'nodemailer';
import { extraAmount } from '../public/js/price.js';
import { extras as extraConfig, roomById, roomTypes, site } from './config.js';
import { dictionaries, fill, formatters } from './i18n/index.js';
import { html } from './html.js';

/** French puts a space before a colon. */
const colon = (lang) => (lang === 'fr' ? '\u00a0: ' : ': ');

/** The rows describing a booking, shared by the guest's email and the owner's. */
function rowsFor(b, lang) {
  const t = dictionaries[lang], f = formatters(lang), m = t.mail;
  const time = (text, value) => (value ? `, ${fill(text, { t: value })}` : '');
  const extra = ([name, x]) => {
    const amount = extraAmount(extraConfig[name], x);
    return `${t.extras[name]}, ${f.extra(x)}${colon(lang)}${amount === null ? t.book.toConfirm.toLowerCase() : f.money(amount)}`;
  };
  return [
    [m.code, [b.code]],
    [m.arrival, [f.longDate(b.checkIn) + time(m.from, site.checkInFrom)]],
    [m.departure, [f.longDate(b.checkOut) + time(m.by, site.checkOutBy)]],
    [m.guests, [String(b.guests)]],
    [m.rooms, b.roomIds.map((id) => {
      const { name, type } = roomById[id];
      return `${name} (${t.rooms[type]}), ${f.count('nights', b.nights)}${colon(lang)}${f.money(b.nights * roomTypes[type].price)}`;
    })],
    [m.extras, Object.entries(b.extras).map(extra)],
    [t.book.aperitivo, [`${f.dayMonth(b.checkIn)}, ${f.count('guests', b.guests)}, ${t.book.included.toLowerCase()}`]],
    [m.total, [f.money(b.total) + (b.unpriced.length ? ` + ${b.unpriced.map((x) => t.extras[x]).join(', ')}` : '')]],
    [m.address, site.address ? [site.address] : []],
    [m.notes, b.notes ? [b.notes] : []],
  ].filter(([, lines]) => lines.length);
}

function layout({ lang, heading, intro, rows, closing }) {
  const text = [heading, ...intro, '', ...rows.map(([k, lines]) => `${k}${colon(lang)}${lines.join('\n  ')}`), '', ...closing].join('\n');
  const body = html`<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:24px 12px;background:#dcecf8;font:16px/1.5 Helvetica,Arial,sans-serif;color:#0c2536">
<table role="presentation" width="100%" style="max-width:560px;margin:0 auto;background:#fff;border-collapse:collapse">
<tr><td style="background:#0d3f63;color:#fff;padding:20px 28px;font-size:24px;font-weight:bold">${site.name}</td></tr>
<tr><td style="padding:28px">
<p style="margin:0 0 8px;font-size:20px;font-weight:bold">${heading}</p>
${intro.map((p) => html`<p style="margin:0 0 16px">${p}</p>`)}
<table role="presentation" width="100%" style="border-collapse:collapse;margin:8px 0 20px">
${rows.map(([k, lines]) => html`<tr>
<td style="padding:10px 12px 10px 0;border-top:1px solid #cdd9de;vertical-align:top;color:#4d626d;width:34%">${k}</td>
<td style="padding:10px 0;border-top:1px solid #cdd9de;vertical-align:top">${lines.map((l, i) => html`${i ? html`<br>` : ''}${l}`)}</td></tr>`)}
</table>
${closing.map((p) => html`<p style="margin:0 0 16px;white-space:pre-line">${p}</p>`)}
</td></tr></table></body></html>`;
  return { text, html: body.toString() };
}

export function guestEmail(b) {
  const { mail: m, book } = dictionaries[b.lang], f = formatters(b.lang);
  return {
    to: b.email,
    replyTo: site.email ?? undefined,
    subject: fill(m.subject, { in: f.shortDate(b.checkIn), out: f.shortDate(b.checkOut), code: b.code }),
    ...layout({
      lang: b.lang,
      heading: fill(m.hello, { name: b.name }),
      intro: [m.confirmed],
      rows: rowsFor(b, b.lang),
      closing: [book.payLater, ...(b.unpriced.length ? [book.plusExtras] : []), site.email ? m.change : m.changeNoReply, m.bye],
    }),
  };
}

export function ownerEmail(b, to) {
  const f = formatters('it');
  return {
    to,
    replyTo: b.email,
    subject: `Nuova prenotazione ${b.code}: ${b.name}, ${f.shortDate(b.checkIn)} - ${f.shortDate(b.checkOut)}`,
    ...layout({
      lang: 'it',
      heading: `Nuova prenotazione di ${b.name}`,
      intro: [`Telefono: ${b.phone}`, `Email: ${b.email}`, `Lingua: ${{ it: 'italiano', en: 'inglese', fr: 'francese', de: 'tedesco', nl: 'olandese' }[b.lang]}`],
      rows: rowsFor(b, 'it').map(([k, v]) => [k === 'Le tue note' ? 'Note dell’ospite' : k, v]),
      closing: [`Gestisci le prenotazioni: ${site.url}/admin`],
    }),
  };
}

/** Real email when SMTP is configured; otherwise messages are saved to a folder so they can be checked. */
export function createMailer(env, outbox) {
  const live = Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
  const port = Number(env.SMTP_PORT || 465);
  const transport = live && nodemailer.createTransport({
    host: env.SMTP_HOST, port, secure: port === 465, auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000,
  });
  const from = { name: site.name, address: env.MAIL_FROM || env.SMTP_USER || 'test@localhost' };

  async function send(message, label) {
    if (live) return transport.sendMail({ from, ...message });
    mkdirSync(outbox, { recursive: true });
    writeFileSync(join(outbox, `${label}.html`), message.html);
    writeFileSync(join(outbox, `${label}.txt`), `To: ${message.to}\nSubject: ${message.subject}\n\n${message.text}`);
  }

  return {
    live,
    /** Tells guest and owner. Returns 'sent', 'preview' or 'failed' for the guest's copy. */
    async announce(booking) {
      const owner = env.OWNER_EMAIL || site.email;
      const [guest, own] = await Promise.allSettled([
        send(guestEmail(booking), `${booking.code}-guest`),
        owner || !live ? send(ownerEmail(booking, owner || 'owner@localhost'), `${booking.code}-owner`) : null,
      ]);
      for (const r of [guest, own]) if (r.status === 'rejected') console.error(`Email for ${booking.code} failed:`, r.reason.message);
      return guest.status === 'rejected' ? 'failed' : live ? 'sent' : 'preview';
    },
  };
}
