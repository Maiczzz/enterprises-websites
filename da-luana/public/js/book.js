// The booking page: calendar, rooms, extras, live price and confirmation.
// Prices shown here are only a preview; the server works out the real total.
import { extraAmount } from './price.js';
import { addDays, between, count as countIn, createCalendar, dateFormat, draw, esc, fill, forgetStay, loadStay, moneyFormat, saveStay, stepper as stepperIn } from './calendar.js';

const boot = JSON.parse(document.getElementById('boot').textContent);
const { t, lang, locale, rooms, roomTypes, extras, rentals, classDates, extraNames } = boot;
const $ = (id) => document.getElementById(id);
const roomById = Object.fromEntries(rooms.map((r) => [r.id, r]));
const typeOf = (id) => roomTypes[roomById[id].type];
const CONTACT = ['name', 'email', 'phone', 'notes'];

const count = (key, n) => countIn(t, key, n);
const stepper = (...args) => stepperIn(t, ...args);
const money = moneyFormat(locale), midDate = dateFormat(locale, { weekday: 'short', day: 'numeric', month: 'long' });
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const goTo = (el) => el.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });

/* ---------- state, kept in this tab so switching language loses nothing ---------- */
const newId = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
const state = {
  checkIn: null, checkOut: null, guests: 2, rooms: [], // ids of the rooms added
  breakfast: false, transfer: false, barbecue: null, masterclass: null, ...Object.fromEntries(rentals.map((x) => [x, null])), month: null, requestId: newId(),
};
let rented = {}; // { item: { day: how many are out } }

const save = () => saveStay({ ...state, contact: Object.fromEntries(CONTACT.map((k) => [k, $(k).value])) });
const { contact, ...saved } = loadStay();
Object.assign(state, saved);
for (const k of CONTACT) $(k).value = contact?.[k] ?? '';

// Coming from a room on the home page: that room replaces an earlier choice, or joins it if the group needs more beds.
const preferred = new URLSearchParams(location.search).get('room');
if (roomById[preferred]) {
  const others = state.guests > typeOf(preferred).sleeps ? state.rooms.filter((id) => id !== preferred) : [];
  state.rooms = [...others, preferred];
  history.replaceState(null, '', location.pathname + location.hash);
}

/* ---------- availability ---------- */
const { load, tidyDates, drawMonths, ready, roomFree, isLoaded } = createCalendar({
  boot, state, box: $('calendar'), status: $('dates-status'),
  changed(tabStop, answer) {
    if (answer) rented = answer.rentals;
    else showError('dates');
    update(tabStop);
  },
});
const nights = () => between(state.checkIn, state.checkOut);
const sleeps = (ids) => ids.reduce((sum, id) => sum + typeOf(id).sleeps, 0);
const chosenBeds = () => sleeps(state.rooms);
const classOptions = () => classDates.filter((d) => d >= state.checkIn && d <= state.checkOut);
const evenings = () => Array.from({ length: nights() }, (_, i) => addDays(state.checkIn, i));

/* Rentals are by the day, and the day of departure counts too. */
const stayDays = () => [...evenings(), state.checkOut];
const leftOn = (item, day) => extras[item].units - (rented[item]?.[day] ?? 0);
const rentStarts = (item) => stayDays().filter((d) => leftOn(item, d) > 0);
function longestRent(item, from, quantity) {
  let n = 0;
  for (let d = from; d <= state.checkOut && leftOn(item, d) >= quantity; d = addDays(d, 1)) n++;
  return n;
}

/** Drops choices that no longer fit the dates or the group. */
function tidy() {
  tidyDates();
  if (!ready()) return;
  state.rooms = state.rooms.filter(roomFree);
  if (state.barbecue && !evenings().includes(state.barbecue.date)) state.barbecue.date = state.checkIn;
  if (state.masterclass && !classOptions().includes(state.masterclass.date)) {
    state.masterclass = classOptions().length ? { ...state.masterclass, date: classOptions()[0] } : null;
  }
  for (const item of rentals) {
    const r = state[item], starts = rentStarts(item);
    if (!r) continue;
    if (!starts.length) { state[item] = null; continue; }
    if (!starts.includes(r.from)) r.from = starts[0];
    r.quantity = Math.min(r.quantity, leftOn(item, r.from));
    r.days = Math.min(r.days, longestRent(item, r.from, r.quantity));
  }
  if (!state.car) state.transfer = false; // the transfer comes with the car only
  for (const x of [state.barbecue, state.masterclass]) if (x) x.people = Math.min(x.people, state.guests);
}

/* ---------- rooms ---------- */
function roomProblem() {
  if (!chosenBeds()) return t.errors.rooms;
  if (state.guests <= chosenBeds()) return null;
  const most = sleeps(rooms.map((r) => r.id).filter(roomFree));
  return state.guests > most ? fill(t.tooMany, { n: most })
    : fill(t.needRooms, { n: typeOf(rooms[0].id).sleeps, guests: state.guests });
}

function drawRooms() {
  draw($('guests'), `<div class="guests"><span class="label">${esc(t.guests)}</span>${stepper('guests', state.guests, 1, sleeps(rooms.map((r) => r.id)), t.guests)}</div>`);
  $('rooms-hint').hidden = ready();
  for (const card of $('room-list').children) {
    const id = card.dataset.room, added = state.rooms.includes(id), free = !ready() || roomFree(id);
    const button = card.querySelector('.pick');
    card.classList.toggle('on', added);
    card.classList.toggle('taken', !free);
    button.hidden = !free;
    button.classList.toggle('remove', added);
    button.textContent = added ? t.remove : t.add;
    button.setAttribute('aria-label', `${added ? t.remove : t.add}: ${roomById[id].name}`);
    card.querySelector('.none').hidden = free;
    const { price } = typeOf(id), whole = ready() && free;
    card.querySelector('.price').innerHTML = whole
      ? `<strong>${money(price * nights())}</strong> ${esc(fill(t.forNights, { nights: count('nights', nights()) }))} <span>${money(price)} ${esc(t.units.room)}</span>`
      : `<strong>${money(price)}</strong> ${esc(t.units.room)}`;
  }
  const short = ready() && chosenBeds() ? roomProblem() : null;
  $('rooms-note').hidden = !short;
  $('rooms-note').textContent = short ?? '';
}
$('guests').addEventListener('click', (e) => {
  const by = e.target.closest('button')?.dataset.by;
  if (!by) return;
  state.guests += +by;
  showError('rooms');
  update();
});
$('room-list').addEventListener('click', (e) => {
  if (!e.target.closest('.pick')) return;
  const id = e.target.closest('[data-room]').dataset.room;
  state.rooms = state.rooms.includes(id) ? state.rooms.filter((x) => x !== id) : [...state.rooms, id];
  showError('rooms');
  update();
});

/* ---------- extras ---------- */
function drawExtras() {
  if (!ready()) return draw($('extra-list'), `<p class="hint">${esc(t.lockedExtras)}</p>`);
  const options = classOptions();
  const upcoming = classDates.filter((d) => d > state.checkOut).slice(0, 2);
  const when = (name, list, label) => state[name] ? `<div class="when">
      <div class="field"><label for="${name}-date">${esc(label)}</label><select id="${name}-date" data-key="${name}-date" data-extra="${name}">
        ${list.map((d) => `<option value="${d}" ${d === state[name].date ? 'selected' : ''}>${esc(midDate(d))}</option>`).join('')}</select></div>
      <div><span class="label">${esc(t.people)}</span>${stepper(`${name}.people`, state[name].people, 1, state.guests, `${extraNames[name]}, ${t.people}`)}</div></div>` : '';
  const transfer = () => `<label class="add-on"><input type="checkbox" data-key="transfer" data-check="transfer" ${state.transfer ? 'checked' : ''}>
      <span><strong>${esc(extraNames.transfer)}: + ${money(extras.transfer.price)}</strong>, ${esc(t.units.transfer)}<span>${esc(t.transferLine)}</span></span></label>`;
  const rental = (item) => {
    const r = state[item], starts = rentStarts(item);
    const more = r ? `<div class="when">
      <div class="field"><label for="${item}-from">${esc(t.from)}</label><select id="${item}-from" data-key="${item}-from" data-from="${item}">
        ${starts.map((d) => `<option value="${d}" ${d === r.from ? 'selected' : ''}>${esc(midDate(d))}</option>`).join('')}</select></div>
      <div><span class="label">${esc(t.days)}</span>${stepper(`${item}.days`, r.days, 1, longestRent(item, r.from, r.quantity), `${extraNames[item]}, ${t.days}`)}</div>
      ${extras[item].units > 1 ? `<div><span class="label">${esc(t.quantity)}</span>${stepper(`${item}.quantity`, r.quantity, 1, leftOn(item, r.from), `${extraNames[item]}, ${t.quantity}`)}</div>` : ''}
      ${item === 'car' ? transfer() : ''}</div>` : '';
    return row(item, starts.length ? t[`${item}Line`] : t.rentedOut, more, !starts.length);
  };
  const row = (name, line, more = '', off = false) => `<li class="choice${state[name] ? ' on' : ''}">
      <label><input type="checkbox" data-key="${name}" data-check="${name}" ${state[name] ? 'checked' : ''} ${off ? 'disabled' : ''}>
        <span><strong>${esc(extraNames[name])}</strong><span>${esc(line)}</span></span></label>
      <p class="price">${extras[name].price === null ? `<span>${esc(t.priceToConfirm)}</span>` : `<strong>${money(extras[name].price)}</strong><span>${esc(t.units[name])}</span>`}</p>${more}</li>`;
  const noClass = upcoming.length ? fill(t.noClass, { dates: upcoming.map(midDate).join('; ') }) : t.noClassEver;
  draw($('extra-list'), `<h3>${esc(t.foodTitle)}</h3><ul class="choices">
    ${row('breakfast', t.breakfastLine)}
    ${row('barbecue', t.barbecueLine, when('barbecue', evenings(), t.evening))}
    ${row('masterclass', options.length ? fill(t.masterclassLine, extras.masterclass) : noClass, when('masterclass', options, t.day), !options.length)}</ul>
    <h3>${esc(t.rentTitle)}</h3><ul class="choices">${rentals.map(rental).join('')}</ul>`);
}
$('extra-list').addEventListener('change', (e) => {
  const { check, extra, from } = e.target.dataset;
  if (check === 'breakfast' || check === 'transfer') state[check] = e.target.checked;
  else if (rentals.includes(check)) {
    const start = rentStarts(check)[0];
    state[check] = e.target.checked ? { from: start, days: Math.min(nights(), longestRent(check, start, 1)), quantity: 1 } : null;
  } else if (check) state[check] = e.target.checked ? { date: check === 'barbecue' ? state.checkIn : classOptions()[0], people: state.guests } : null;
  else if (extra) state[extra].date = e.target.value;
  else if (from) state[from].from = e.target.value;
  showError('extras');
  update();
});
$('extra-list').addEventListener('click', (e) => {
  const { step, by } = e.target.closest('button')?.dataset ?? {};
  if (!step) return;
  const [name, field] = step.split('.');
  state[name][field] += +by;
  showError('extras');
  update();
});

/* ---------- price summary ---------- */
function linesFor(s) {
  const lines = rooms.filter((r) => s.rooms.includes(r.id)).map((r) =>
    [`${r.name}, ${count('nights', s.nights)}`, s.nights * roomTypes[r.type].price]);
  for (const [name, x] of Object.entries(s.extras)) {
    const what = x.roundTrip ? t.roundTrip : x.days
      ? `${x.quantity > 1 ? `${x.quantity} × ` : ''}${fill(t.daysFrom, { days: count('days', x.days), date: midDate(x.from) })}`
      : `${count('people', x.people)}${x.date ? `, ${midDate(x.date)}` : ''}${x.time ? `, ${x.time}` : ''}`;
    lines.push([`${extraNames[name]}, ${what}`, extraAmount(extras[name], x)]);
  }
  return lines;
}
function chosenExtras() {
  const x = {};
  if (state.breakfast) x.breakfast = { people: state.guests, mornings: nights() };
  if (state.barbecue) x.barbecue = state.barbecue;
  for (const name of ['masterclass', ...rentals]) if (state[name]) x[name] = state[name];
  if (state.car && state.transfer) x.transfer = { roundTrip: true };
  if (x.masterclass) x.masterclass = { ...x.masterclass, time: extras.masterclass.start };
  return x;
}
const stayDates = (s) => `<p class="stay"><strong>${esc(midDate(s.checkIn))}</strong> → <strong>${esc(midDate(s.checkOut))}</strong><br>${esc(count('nights', s.nights))}, ${esc(count('guests', s.guests))}</p>`;
const bill = (lines, total) => `<dl class="bill">${lines.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v === null ? esc(t.toConfirm) : money(v)}</dd></div>`).join('')}
  <div><dt>${esc(t.aperitivo)}</dt><dd>${esc(t.included)}</dd></div>
  <div class="total"><dt>${esc(t.total)}</dt><dd>${money(total)}</dd></div></dl>
  ${lines.some(([, v]) => v === null) ? `<p class="hint">${esc(t.plusExtras)}</p>` : ''}`;

function drawSummary() {
  $('final').innerHTML = '';
  if (!ready()) return draw($('summary'), `<h2>${esc(t.summary)}</h2><p>${esc(t.empty)}</p>`);
  const s = { ...state, nights: nights(), extras: chosenExtras() };
  const lines = linesFor(s);
  const costs = chosenBeds() ? bill(lines, lines.reduce((sum, [, v]) => sum + (v ?? 0), 0)) : '';
  if (costs) $('final').innerHTML = stayDates(s) + costs; // phones: the full bill, right above the confirm button
  draw($('summary'), `<h2>${esc(t.summary)}</h2>${stayDates(s)}${costs}
    <button type="button" class="button" data-key="continue">${esc(t.next)}</button>`);
}
$('summary').addEventListener('click', (e) => {
  if (!e.target.closest('button')) return;
  if (roomProblem()) { showError('rooms', roomProblem()); return goTo($('rooms')); }
  goTo($($('extras').getBoundingClientRect().top > 120 ? 'extras' : 'details'));
});
// The phone version of the summary sticks to the bottom; hide it once the form's own button is near.
new IntersectionObserver(([e]) => document.body.classList.toggle('at-details', e.isIntersecting), { rootMargin: '0px 0px -30% 0px' }).observe($('details'));

/* ---------- steps at the top ---------- */
const steps = [...document.querySelectorAll('.steps a')];
function drawSteps() {
  const done = {
    dates: ready(), rooms: ready() && !roomProblem(), extras: ready() && Object.keys(chosenExtras()).length > 0,
    details: Object.values(fieldProblem).every((wrong) => !wrong()),
  };
  for (const a of steps) a.classList.toggle('done', done[a.hash.slice(1)]);
}
const watch = new IntersectionObserver((seen) => {
  const now = seen.find((x) => x.isIntersecting);
  if (now) for (const a of steps) a.setAttribute('aria-current', a.hash === `#${now.target.id}` ? 'step' : 'false');
}, { rootMargin: '-25% 0px -74% 0px' });
for (const a of steps) watch.observe($(a.hash.slice(1)));

/* ---------- drawing everything ---------- */
function update(tabStop) {
  tidy();
  drawMonths(tabStop);
  drawRooms();
  drawExtras();
  drawSummary();
  drawSteps();
  save();
}

/* ---------- errors ---------- */
function showError(id, message) {
  const el = $(`${id}-error`);
  el.hidden = !message;
  el.textContent = message ?? '';
  if (CONTACT.includes(id)) $(id).toggleAttribute('aria-invalid', Boolean(message));
  return Boolean(message);
}
const fieldProblem = {
  name: () => $('name').value.trim().length < 2,
  email: () => !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test($('email').value.trim()),
  phone: () => $('phone').value.replace(/\D/g, '').length < 6,
};
for (const k of CONTACT) $(k).addEventListener('input', () => {
  if (fieldProblem[k] && !$(`${k}-error`).hidden && !fieldProblem[k]()) showError(k);
  drawSteps();
  save();
});

/* ---------- sending ---------- */
$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!isLoaded() || $('submit').disabled) return;
  showError('submit');
  let target = null;
  if (showError('dates', ready() ? null : t.errors.dates)) target = $('dates');
  if (showError('rooms', ready() ? roomProblem() : null)) target ??= $('rooms');
  for (const k of Object.keys(fieldProblem)) if (showError(k, fieldProblem[k]() ? t.errors[k] : null)) target ??= $(k);
  if (target) return target.matches('input') ? target.focus() : goTo(target);

  const button = $('submit');
  button.disabled = true;
  button.textContent = t.submitting;
  let error = null;
  try {
    const answer = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requestId: state.requestId, lang, checkIn: state.checkIn, checkOut: state.checkOut, guests: state.guests, rooms: state.rooms,
        extras: chosenExtras().breakfast ? { ...chosenExtras(), breakfast: true } : chosenExtras(),
        ...Object.fromEntries(CONTACT.map((k) => [k, $(k).value])), fax2: $('fax2').value,
      }),
    });
    const result = await answer.json().catch(() => ({ error: 'server' }));
    if (answer.ok && result.code) return finish(result);
    error = result.error in t.errors ? result.error : 'server';
  } catch {
    error = 'network';
  }
  button.disabled = false;
  button.textContent = t.submit;
  if (['taken', 'dates', 'rented'].includes(error)) {
    await load();
    const place = !ready() ? 'dates' : error === 'rented' ? 'extras' : 'rooms';
    showError(place, t.errors[error]);
    goTo($(place));
  } else if (fieldProblem[error]) {
    showError(error, t.errors[error]);
    $(error).focus();
  } else showError('submit', t.errors[error]);
});

function finish(b) {
  forgetStay();
  const mail = { sent: t.doneSent, preview: t.donePreview, failed: t.doneFailed }[b.mail];
  $('booking').className = 'band done';
  $('booking').innerHTML = `
    <h1 tabindex="-1">${esc(fill(t.doneTitle, { name: b.name }))}</h1>
    <p class="${b.mail === 'sent' ? '' : 'notice'}">${esc(fill(mail, { email: b.email }))}</p>
    <div class="ticket"><p class="label">${esc(t.doneCode)}</p><p class="code">${esc(b.code)}</p>
      ${stayDates(b)}${bill(linesFor(b), b.total)}<p class="hint">${esc(t.payLater)}</p></div>
    <p><a class="button" href="/${lang}">${esc(t.doneHome)}</a></p>`;
  document.body.classList.add('at-details');
  scrollTo(0, 0);
  $('booking').querySelector('h1').focus({ preventScroll: true });
}

/* ---------- start ---------- */
drawSummary();
await load();
if (location.hash === '#rooms' && ready()) goTo($('rooms')); // the dates were chosen on the home page
