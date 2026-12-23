// The owner's page, in Italian only.
import { rooms, site } from '../config.js';
import { today } from '../dates.js';
import { dictionaries, formatters } from '../i18n/index.js';
import { html } from '../html.js';

const f = formatters('it'), t = dictionaries.it;
const roomName = (id) => ({ premium: 'Premium', 'standard-1': 'Standard 1', 'standard-2': 'Standard 2' })[id] ?? id;

const cancelForm = (b, label, question) => html`
  <details class="confirm"><summary>${label}</summary>
    <form method="post" action="/admin/cancel"><input type="hidden" name="id" value="${b.id}">
      <p>${question}</p><button class="button small">Sì, ${label.toLowerCase()}</button></form></details>`;

export function adminPage(list, message) {
  const bookings = list.filter((b) => b.status !== 'blocked' ), blocks = list.filter((b) => b.status === 'blocked');
  const extra = ([name, x]) => html`<br>${t.extras[name]}: ${f.count('people', x.people)}${x.date && `, ${f.dayMonth(x.date)}`}`;
  return html`<!doctype html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Prenotazioni | Da Luana</title>
<link rel="icon" href="/img/sun.svg" type="image/svg+xml"><link rel="stylesheet" href="/css/site.css"></head>
<body><header class="top"><a class="brand" href="/it"><img src="/img/sun.svg" alt="" width="38" height="38">Da Luana</a></header>
<main class="band admin">
  <h1>Prenotazioni</h1>
  ${message && html`<p class="notice" role="status">${message}</p>`}
  ${bookings.length === 0 ? html`<p>Non ci sono prenotazioni in arrivo.</p>` : html`<div class="scroll"><table>
    <thead><tr><th>Date</th><th>Ospite</th><th>Camere ed extra</th><th>Totale</th><th></th></tr></thead>
    <tbody>${bookings.map((b) => html`<tr class="${b.status}">
      <td><strong>${f.shortDate(b.checkIn)}</strong><br>→ ${f.shortDate(b.checkOut)}<br>${f.count('nights', b.nights)}</td>
      <td><strong>${b.name}</strong> (${f.count('guests', b.guests)})<br><a href="mailto:${b.email}">${b.email}</a><br><a href="tel:${b.phone}">${b.phone}</a>
        ${b.notes && html`<br><em>${b.notes}</em>`}</td>
      <td>${b.roomIds.map(roomName).join(', ')}${Object.entries(b.extras).map(extra)}</td>
      <td>${f.money(b.total)}${b.unpriced.length > 0 && ' + extra'}<br>${b.code}</td>
      <td>${b.status === 'cancelled' ? 'Annullata' : cancelForm(b, 'Annulla', 'Le date tornano libere. L’ospite non riceve un’email: avvisalo tu.')}</td>
    </tr>`)}</tbody></table></div>`}

  <h2>Chiudi una camera</h2>
  <p>Per prenotazioni prese al telefono o su altri siti, o quando la camera non è disponibile.</p>
  <form class="fields" method="post" action="/admin/block">
    <div class="field"><label for="roomId">Camera</label><select id="roomId" name="roomId">${rooms.map((r) => html`<option value="${r.id}">${roomName(r.id)}</option>`)}</select></div>
    <div class="field"><label for="checkIn">Prima notte</label><input id="checkIn" name="checkIn" type="date" min="${today(site.timezone)}" required></div>
    <div class="field"><label for="checkOut">Di nuovo libera dal</label><input id="checkOut" name="checkOut" type="date" min="${today(site.timezone)}" required></div>
    <div class="field"><label for="note">Nota</label><input id="note" name="note" maxlength="100"></div>
    <div class="field"><button class="button">Chiudi le date</button></div>
  </form>
  ${blocks.length > 0 && html`<h2>Date chiuse</h2><ul class="blocks">${blocks.map((b) => html`<li>
    <span><strong>${b.roomIds.map(roomName).join(', ')}</strong>: ${f.shortDate(b.checkIn)} → ${f.shortDate(b.checkOut)}${b.name && ` (${b.name})`}</span>
    ${cancelForm(b, 'Riapri', 'Le date tornano prenotabili sul sito.')}</li>`)}</ul>`}
</main></body></html>`.toString();
}
