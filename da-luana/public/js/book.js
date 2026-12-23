// The booking page: calendar, rooms, extras, live price and confirmation.
// Prices shown here are only a preview; the server works out the real total.
import { extraAmount } from './price.js';

const boot = JSON.parse(document.getElementById('boot').textContent);
const { t, lang, locale, rooms, roomTypes, first, last, maxNights, extras, rentals, classDates, roomNames, extraNames } = boot;
const $ = (id) => document.getElementById(id);
const types = Object.keys(roomTypes);
const CONTACT = ['name', 'email', 'phone', 'notes'];

/* ---------- helpers ---------- */
const DAY = 86_400_000;
const utc = (iso) => new Date(`${iso}T00:00:00Z`);
const addDays = (iso, n) => new Date(+utc(iso) + n * DAY).toISOString().slice(0, 10);
const between = (a, b) => Math.round((utc(b) - utc(a)) / DAY);
const addMonths = (month, n) => new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7) - 1 + n, 1)).toISOString().slice(0, 7);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');
const count = (key, n) => fill(t[`${key}_${n === 1 ? 'one' : 'other'}`], { n });
const dates = (options) => {
  const f = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options });
  return (iso) => f.format(utc(iso));
};
const longDate = dates({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const midDate = dates({ weekday: 'short', day: 'numeric', month: 'long' });
const monthName = dates({ month: 'long', year: 'numeric' });
const weekdayShort = dates({ weekday: 'short' }), weekdayLong = dates({ weekday: 'long' });
const money = (cents) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR', minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const goTo = (el) => el.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });

/** Replaces an element's content and keeps the keyboard focus where it was. */
function draw(el, markup) {
  const key = el.contains(document.activeElement) && document.activeElement.dataset.key;
  el.innerHTML = markup;
  if (key) el.querySelector(`[data-key="${key}"]:not(:disabled)`)?.focus({ preventScroll: true });
}

/* ---------- state, kept in this tab so switching language loses nothing ---------- */
const newId = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
const state = {
  checkIn: null, checkOut: null, guests: 2, rooms: Object.fromEntries(types.map((x) => [x, 0])),
  breakfast: false, barbecue: null, masterclass: null, ...Object.fromEntries(rentals.map((x) => [x, null])), month: first.slice(0, 7), requestId: newId(),
};
let taken = null; // { roomId: Set of nights }
let rented = {}; // { item: { day: how many are out } }

const load = () => { try { return JSON.parse(sessionStorage.getItem('stay')); } catch { return null; } };
const save = () => {
  try { sessionStorage.setItem('stay', JSON.stringify({ ...state, contact: Object.fromEntries(CONTACT.map((k) => [k, $(k).value])) })); } catch { /* storage is optional */ }
};
const saved = load();
if (saved) {
  const { contact, ...rest } = saved;
  Object.assign(state, rest);
  for (const k of CONTACT) $(k).value = contact?.[k] ?? '';
}
const preferred = new URLSearchParams(location.search).get('room');
if (roomTypes[preferred] && !types.some((x) => state.rooms[x])) state.rooms[preferred] = 1;

/* ---------- availability ---------- */
const isFree = (roomId, night) => !taken[roomId].has(night);
const anyFree = (night) => night >= first && night < last && rooms.some((r) => isFree(r.id, night));
/** The latest departure that at least one room allows for this arrival. */
function latestOut(checkIn) {
  const limit = [addDays(checkIn, maxNights), last].sort()[0];
  let best = checkIn;
  for (const { id } of rooms) {
    let d = checkIn;
    while (d < limit && isFree(id, d)) d = addDays(d, 1);
    if (d > best) best = d;
  }
  return best;
}
function freeRooms(type) {
  let n = 0;
  for (const r of rooms) {
    if (r.type !== type) continue;
    let d = state.checkIn;
    while (d < state.checkOut && isFree(r.id, d)) d = addDays(d, 1);
    if (d >= state.checkOut) n++;
  }
  return n;
}
const ready = () => Boolean(taken && state.checkIn && state.checkOut);
const nights = () => between(state.checkIn, state.checkOut);
const sleeps = (howMany) => types.reduce((sum, x) => sum + howMany(x) * roomTypes[x].sleeps, 0);
const chosenBeds = () => sleeps((x) => state.rooms[x]);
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
  if (state.checkIn && !anyFree(state.checkIn)) state.checkIn = state.checkOut = null;
  if (state.checkOut && state.checkOut > latestOut(state.checkIn)) state.checkOut = null;
  if (!ready()) return;
  for (const x of types) state.rooms[x] = Math.min(state.rooms[x], freeRooms(x));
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
  for (const x of [state.barbecue, state.masterclass]) if (x) x.people = Math.min(x.people, state.guests);
}

/* ---------- calendar ---------- */
const pickingOut = () => state.checkIn && !state.checkOut;

function monthTable(month, limit, tabStop) {
  const start = `${month}-01`;
  const lead = (utc(start).getUTCDay() + 6) % 7; // weeks start on Monday
  const cells = Array(lead).fill('<td></td>');
  for (let d = start; d.startsWith(month); d = addDays(d, 1)) {
    const canArrive = anyFree(d);
    const canLeave = pickingOut() && d > state.checkIn && d <= limit;
    const inRange = d >= first && d <= last;
    const cls = [], says = [longDate(d)];
    if (d === state.checkIn) { cls.push('start'); says.push(t.arrival); }
    if (d === state.checkOut) { cls.push('end'); says.push(t.departure); }
    if (state.checkOut && d > state.checkIn && d < state.checkOut) cls.push('between');
    if (inRange && d < last && !canArrive) { cls.push('full'); if (!canLeave && d !== state.checkOut) says.push(t.full); }
    if (!inRange) says.push(t.closed);
    if (canLeave) cls.push('leave');
    const usable = canArrive || canLeave;
    cells.push(`<td class="${cls.join(' ')}"><button type="button" data-day="${d}" data-key="${d}" tabindex="${d === tabStop ? 0 : -1}"
      ${usable ? '' : 'aria-disabled="true"'} aria-pressed="${d === state.checkIn || d === state.checkOut}" aria-label="${esc(says.join(', '))}">${+d.slice(8)}</button></td>`);
  }
  while (cells.length % 7) cells.push('<td></td>');
  const week = Array.from({ length: 7 }, (_, i) => addDays('2024-01-01', i));
  return `<table><caption>${esc(monthName(start))}</caption>
    <thead><tr>${week.map((d) => `<th scope="col" abbr="${esc(weekdayLong(d))}">${esc(weekdayShort(d))}</th>`).join('')}</tr></thead>
    <tbody>${Array.from({ length: cells.length / 7 }, (_, i) => `<tr>${cells.slice(i * 7, i * 7 + 7).join('')}</tr>`).join('')}</tbody></table>`;
}

function drawCalendar(tabStop) {
  const months = [state.month, addMonths(state.month, 1)];
  const inView = (d) => d && months.includes(d.slice(0, 7));
  const stop = [tabStop, state.checkOut, state.checkIn, first].find(inView) ?? `${state.month}-01`;
  const limit = pickingOut() ? latestOut(state.checkIn) : null;
  draw($('calendar'), `
    <div class="turn">
      <button type="button" class="round" data-turn="-1" data-key="prev" aria-label="${esc(t.prev)}" ${state.month <= first.slice(0, 7) ? 'disabled' : ''}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6"/></svg></button>
      <button type="button" class="round" data-turn="1" data-key="next" aria-label="${esc(t.next)}" ${state.month >= last.slice(0, 7) ? 'disabled' : ''}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.5 4 6 6-6 6"/></svg></button>
    </div>
    <div class="months${pickingOut() ? ' leaving' : ''}">${months.map((m) => monthTable(m, limit, stop)).join('')}</div>
    <p class="legend"><span class="sample">12</span> ${esc(t.legendFull)}
      ${state.checkIn ? `<button type="button" class="link" data-clear data-key="clear">${esc(t.clear)}</button>` : ''}</p>`);
  $('dates-status').textContent = !state.checkIn ? t.pickIn : !state.checkOut ? t.pickOut
    : fill(t.picked, { in: longDate(state.checkIn), out: longDate(state.checkOut), nights: count('nights', nights()) });
}

$('calendar').addEventListener('click', (e) => {
  const button = e.target.closest('button');
  if (!button) return;
  if (button.dataset.turn) { state.month = addMonths(state.month, +button.dataset.turn); return update(); }
  if ('clear' in button.dataset) { state.checkIn = state.checkOut = null; return update(); }
  const d = button.dataset.day;
  if (!d || button.getAttribute('aria-disabled')) return;
  if (pickingOut() && d > state.checkIn && d <= latestOut(state.checkIn)) state.checkOut = d;
  else { state.checkIn = d; state.checkOut = null; }
  showError('dates');
  update(d);
});
$('calendar').addEventListener('keydown', (e) => {
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
  const from = e.target.dataset.day;
  if (!step || !from) return;
  e.preventDefault();
  const to = addDays(from, step), month = to.slice(0, 7);
  if (to < first || to > last) return;
  const secondShown = $('calendar').querySelectorAll('table')[1].offsetParent;
  if (month < state.month) state.month = month;
  else if (month > (secondShown ? addMonths(state.month, 1) : state.month)) state.month = addMonths(state.month, 1);
  drawCalendar(to);
  $('calendar').querySelector(`[data-day="${to}"]`)?.focus();
});
// While choosing the departure, show the stay that the pointer would select.
$('calendar').addEventListener('pointerover', (e) => {
  const d = e.target.dataset?.day;
  if (!pickingOut()) return;
  const ok = d && d > state.checkIn && e.target.closest('td').classList.contains('leave');
  for (const b of $('calendar').querySelectorAll('[data-day]'))
    b.parentElement.classList.toggle('preview', Boolean(ok && b.dataset.day > state.checkIn && b.dataset.day <= d));
});

/* ---------- rooms ---------- */
const stepper = (key, value, min, max, label) => `
  <div class="stepper" role="group" aria-label="${esc(label)}">
    <button type="button" class="round" data-key="${key}-less" data-step="${key}" data-by="-1" aria-label="${esc(`${label}: ${t.fewer}`)}" ${value <= min ? 'disabled' : ''}>−</button>
    <output aria-live="polite">${value}</output>
    <button type="button" class="round" data-key="${key}-more" data-step="${key}" data-by="1" aria-label="${esc(`${label}: ${t.more}`)}" ${value >= max ? 'disabled' : ''}>+</button>
  </div>`;

function roomProblem() {
  if (!chosenBeds()) return t.errors.rooms;
  if (state.guests <= chosenBeds()) return null;
  const most = sleeps(freeRooms);
  return state.guests > most ? fill(t.tooMany, { n: most })
    : fill(t.needRooms, { n: roomTypes[types[0]].sleeps, guests: state.guests });
}

function drawRooms() {
  const allBeds = sleeps((x) => rooms.filter((r) => r.type === x).length);
  const list = types.map((x) => {
    const free = ready() ? freeRooms(x) : null, n = state.rooms[x], name = roomNames[x];
    const control = !ready() ? ''
      : free === 0 ? `<p class="none">${esc(t.none)}</p>`
        : rooms.filter((r) => r.type === x).length > 1
          ? `<div>${stepper(`room-${x}`, n, 0, free, name)}<p class="hint">${esc(count('left', free))}</p></div>`
          : `<button type="button" class="toggle" data-key="room-${x}" data-toggle="${x}" aria-pressed="${n > 0}" aria-label="${esc(`${name}: ${n ? t.remove : t.add}`)}">${esc(n ? t.added : t.add)}</button>`;
    return `<li class="choice${n && ready() ? ' on' : ''}">
      <div><h3>${esc(name)}</h3><p>${esc(fill(t.roomLine, { n: roomTypes[x].sleeps }))}</p></div>
      <p class="price"><strong>${money(roomTypes[x].price)}</strong><span>${esc(t.units.room)}</span></p>${control}</li>`;
  }).join('');
  const short = ready() && chosenBeds() && roomProblem();
  draw($('room-list'), `
    <div class="guests"><span class="label">${esc(t.guests)}</span>${stepper('guests', state.guests, 1, allBeds, t.guests)}</div>
    ${ready() ? '' : `<p class="hint">${esc(t.lockedRooms)}</p>`}
    <ul class="choices">${list}</ul>
    ${short ? `<p class="notice" role="status">${esc(short)}</p>` : ''}`);
}
$('room-list').addEventListener('click', (e) => {
  const { step, by, toggle } = e.target.closest('button')?.dataset ?? {};
  if (step === 'guests') state.guests += +by;
  else if (step) state.rooms[step.slice(5)] += +by;
  else if (toggle) state.rooms[toggle] = state.rooms[toggle] ? 0 : 1;
  else return;
  showError('rooms');
  update();
});

/* ---------- extras ---------- */
function drawExtras() {
  if (!ready()) return draw($('extra-list'), `<p class="hint">${esc(t.lockedRooms)}</p>`);
  const options = classOptions();
  const upcoming = classDates.filter((d) => d > state.checkOut).slice(0, 2);
  const when = (name, list, label) => state[name] ? `<div class="when">
      <div class="field"><label for="${name}-date">${esc(label)}</label><select id="${name}-date" data-key="${name}-date" data-extra="${name}">
        ${list.map((d) => `<option value="${d}" ${d === state[name].date ? 'selected' : ''}>${esc(midDate(d))}</option>`).join('')}</select></div>
      <div><span class="label">${esc(t.people)}</span>${stepper(`${name}.people`, state[name].people, 1, state.guests, `${extraNames[name]}, ${t.people}`)}</div></div>` : '';
  const rental = (item) => {
    const r = state[item], starts = rentStarts(item);
    const more = r ? `<div class="when">
      <div class="field"><label for="${item}-from">${esc(t.from)}</label><select id="${item}-from" data-key="${item}-from" data-from="${item}">
        ${starts.map((d) => `<option value="${d}" ${d === r.from ? 'selected' : ''}>${esc(midDate(d))}</option>`).join('')}</select></div>
      <div><span class="label">${esc(t.days)}</span>${stepper(`${item}.days`, r.days, 1, longestRent(item, r.from, r.quantity), `${extraNames[item]}, ${t.days}`)}</div>
      ${extras[item].units > 1 ? `<div><span class="label">${esc(t.quantity)}</span>${stepper(`${item}.quantity`, r.quantity, 1, leftOn(item, r.from), `${extraNames[item]}, ${t.quantity}`)}</div>` : ''}</div>` : '';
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
    ${row('masterclass', options.length ? t.masterclassLine : noClass, when('masterclass', options, t.day), !options.length)}</ul>
    <h3>${esc(t.rentTitle)}</h3><ul class="choices">${rentals.map(rental).join('')}</ul>`);
}
$('extra-list').addEventListener('change', (e) => {
  const { check, extra, from } = e.target.dataset;
  if (check === 'breakfast') state.breakfast = e.target.checked;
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
  const lines = types.filter((x) => s.rooms[x]).map((x) =>
    [`${s.rooms[x]} × ${roomNames[x]}, ${count('nights', s.nights)}`, s.rooms[x] * s.nights * roomTypes[x].price]);
  for (const [name, x] of Object.entries(s.extras)) {
    const what = x.days
      ? `${x.quantity > 1 ? `${x.quantity} × ` : ''}${fill(t.daysFrom, { days: count('days', x.days), date: midDate(x.from) })}`
      : `${count('people', x.people)}${x.date ? `, ${midDate(x.date)}` : ''}`;
    lines.push([`${extraNames[name]}, ${what}`, extraAmount(extras[name], x)]);
  }
  return lines;
}
function chosenExtras() {
  const x = {};
  if (state.breakfast) x.breakfast = { people: state.guests, mornings: nights() };
  if (state.barbecue) x.barbecue = state.barbecue;
  for (const name of ['masterclass', ...rentals]) if (state[name]) x[name] = state[name];
  return x;
}
const stayDates = (s) => `<p class="stay"><strong>${esc(midDate(s.checkIn))}</strong> → <strong>${esc(midDate(s.checkOut))}</strong><br>${esc(count('nights', s.nights))}, ${esc(count('guests', s.guests))}</p>`;
const bill = (lines, total) => `<dl class="bill">${lines.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v === null ? esc(t.toConfirm) : money(v)}</dd></div>`).join('')}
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

/* ---------- drawing everything ---------- */
function update(tabStop) {
  tidy();
  drawCalendar(tabStop);
  drawRooms();
  drawExtras();
  drawSummary();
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
  save();
});

/* ---------- sending ---------- */
$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!taken || $('submit').disabled) return;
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
    await loadDates();
    const place = !ready() ? 'dates' : error === 'rented' ? 'extras' : 'rooms';
    showError(place, t.errors[error]);
    goTo($(place));
  } else if (fieldProblem[error]) {
    showError(error, t.errors[error]);
    $(error).focus();
  } else showError('submit', t.errors[error]);
});

function finish(b) {
  try { sessionStorage.removeItem('stay'); } catch { /* storage is optional */ }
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
async function loadDates() {
  try {
    const answer = await fetch('/api/availability', { cache: 'no-store' });
    if (!answer.ok) throw new Error(answer.status);
    const data = await answer.json();
    taken = Object.fromEntries(rooms.map((r) => [r.id, new Set(data.rooms[r.id])]));
    rented = data.rentals;
    update();
  } catch {
    if (taken) return;
    $('dates-status').textContent = t.loadError;
    $('calendar').innerHTML = `<button type="button" class="button" id="retry">${esc(t.retry)}</button>`;
    $('retry').addEventListener('click', loadDates);
  }
}
if (state.month < first.slice(0, 7)) state.month = first.slice(0, 7);
drawSummary();
loadDates();
