// The search on the home page: free dates and guests, carried over to the booking page.
import { between, count, createCalendar, dateFormat, draw, esc, fill, loadStay, moneyFormat, saveStay, stepper } from './calendar.js';

const boot = JSON.parse(document.getElementById('boot').textContent);
const { t, locale, rooms, roomTypes } = boot;
const $ = (id) => document.getElementById(id);
const day = dateFormat(locale, { weekday: 'short', day: 'numeric', month: 'short' }), money = moneyFormat(locale);
const mostGuests = rooms.reduce((sum, r) => sum + roomTypes[r.type].sleeps, 0);

const { checkIn = null, checkOut = null, guests = 2, month = null } = loadStay();
const state = { checkIn, checkOut, guests, month };

const calendar = createCalendar({
  boot, state, box: $('calendar'), status: $('dates-status'),
  changed(tabStop, answer) {
    update(tabStop);
    if (!answer && tabStop && state.checkOut) { close(); $('go').focus(); }
  },
});

/* ---------- the calendar panel ---------- */
let opener = null, before = null;
function open(button) {
  close();
  opener = button;
  before = { ...state };
  if (button.id === 'check-out') state.checkOut = null; // choose only a new departure
  button.setAttribute('aria-expanded', 'true');
  $('when').hidden = $('shade').hidden = false;
  if (calendar.isLoaded()) update();
  $('when').scrollIntoView({ block: 'nearest' });
}
function close() {
  if (!opener) return;
  opener.setAttribute('aria-expanded', 'false');
  opener = null;
  $('when').hidden = $('shade').hidden = true;
  if (!state.checkOut && state.checkIn === before.checkIn) state.checkOut = before.checkOut;
  if (calendar.isLoaded()) update();
}
for (const id of ['check-in', 'check-out']) $(id).addEventListener('click', (e) => (opener === e.currentTarget ? close() : open(e.currentTarget)));
const isOutside = (el) => el === $('shade') || !(el.closest?.('#when, #check-in, #check-out'));
document.addEventListener('pointerdown', (e) => { if (isOutside(e.target)) close(); });
document.addEventListener('focusin', (e) => { if (isOutside(e.target)) close(); });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !opener) return;
  const button = opener;
  close();
  button.focus();
});

/* ---------- drawing ---------- */
function drawRooms() {
  const known = calendar.ready();
  for (const card of document.querySelectorAll('[data-room]')) {
    const room = rooms.find((r) => r.id === card.dataset.room), link = card.querySelector('.button'), line = card.querySelector('.stay-price');
    const free = known && calendar.roomFree(room.id), stay = known && between(state.checkIn, state.checkOut);
    link.dataset.label ??= link.textContent;
    link.textContent = free ? boot.bookRoom : link.dataset.label;
    link.hash = free ? 'rooms' : '';
    line.hidden = !known;
    line.classList.toggle('gone', known && !free);
    line.innerHTML = !known ? '' : free
      ? `<strong>${money(stay * roomTypes[room.type].price)}</strong> ${esc(fill(t.forNights, { nights: count(t, 'nights', stay) }))}` : esc(t.none);
  }
}
function drawGuests() {
  draw($('guests'), stepper(t, 'guests', state.guests, 1, mostGuests, t.guests));
}
function update(tabStop) {
  calendar.tidyDates();
  calendar.drawMonths(tabStop);
  for (const [id, date] of [['check-in', state.checkIn], ['check-out', state.checkOut]]) {
    $(id).querySelector('.value').textContent = date ? day(date) : boot.searchDate;
    $(id).classList.toggle('active', Boolean(opener) && (id === 'check-out') === Boolean(state.checkIn && !state.checkOut));
  }
  drawRooms();
  if (!opener) saveStay(state);
}
$('guests').addEventListener('click', (e) => {
  const by = e.target.closest('button')?.dataset.by;
  if (!by) return;
  state.guests += +by;
  drawGuests();
  saveStay({ guests: state.guests });
});
$('search').addEventListener('submit', (e) => {
  e.preventDefault();
  if (calendar.ready()) { saveStay(state); location.assign(`${$('search').action}#rooms`); }
  else open($(state.checkIn ? 'check-out' : 'check-in'));
});

// Phones: a bar with the price and the button, once the search has scrolled away.
new IntersectionObserver(([e]) => $('book-bar').classList.toggle('show', !e.isIntersecting && e.boundingClientRect.top < 0)).observe($('search'));

// Coming back with the browser's back button: read the choices again.
addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

drawGuests();
calendar.load();
