// Shared by the search on the home page and the booking page: dates, the calendar and what is still free.

const DAY = 86_400_000;
const utc = (iso) => new Date(`${iso}T00:00:00Z`);
export const addDays = (iso, n) => new Date(+utc(iso) + n * DAY).toISOString().slice(0, 10);
export const between = (a, b) => Math.round((utc(b) - utc(a)) / DAY);
const addMonths = (month, n) => new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7) - 1 + n, 1)).toISOString().slice(0, 7);
export const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');
export const count = (t, key, n) => fill(t[`${key}_${n === 1 ? 'one' : 'other'}`], { n });
export const dateFormat = (locale, options) => {
  const f = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options });
  return (iso) => f.format(utc(iso));
};
export const moneyFormat = (locale) => (cents) =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR', minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);

/** Replaces an element's content and keeps the keyboard focus where it was. */
export function draw(el, markup) {
  const key = el.contains(document.activeElement) && document.activeElement.dataset.key;
  el.innerHTML = markup;
  if (key) el.querySelector(`[data-key="${key}"]:not(:disabled)`)?.focus({ preventScroll: true });
}

export const stepper = (t, key, value, min, max, label) => `
  <div class="stepper" role="group" aria-label="${esc(label)}">
    <button type="button" class="round" data-key="${key}-less" data-step="${key}" data-by="-1" aria-label="${esc(`${label}: ${t.fewer}`)}" ${value <= min ? 'disabled' : ''}>−</button>
    <output aria-live="polite">${value}</output>
    <button type="button" class="round" data-key="${key}-more" data-step="${key}" data-by="1" aria-label="${esc(`${label}: ${t.more}`)}" ${value >= max ? 'disabled' : ''}>+</button>
  </div>`;

/* The guest's choices live in this tab, so they survive a change of page or language. */
const KEY = 'da-luana-stay';
export const loadStay = () => { try { return JSON.parse(sessionStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
export const saveStay = (changes) => { try { sessionStorage.setItem(KEY, JSON.stringify({ ...loadStay(), ...changes })); } catch { /* storage is optional */ } };
export const forgetStay = () => { try { sessionStorage.removeItem(KEY); } catch { /* storage is optional */ } };

/**
 * The availability calendar. It reads and changes checkIn, checkOut and month in `state`
 * and calls `changed` after every change; the page then calls tidyDates and drawMonths.
 */
export function createCalendar({ boot, state, box, status, changed }) {
  const { t, locale, rooms, first, last, maxNights } = boot;
  const longDate = dateFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const monthName = dateFormat(locale, { month: 'long', year: 'numeric' });
  const weekdayShort = dateFormat(locale, { weekday: 'short' }), weekdayLong = dateFormat(locale, { weekday: 'long' });
  let taken = null; // { roomId: Set of nights }
  if (!state.month || state.month < first.slice(0, 7)) state.month = first.slice(0, 7);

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
  /** Is the room free for the whole stay? */
  function roomFree(id) {
    let d = state.checkIn;
    while (d < state.checkOut && isFree(id, d)) d = addDays(d, 1);
    return d >= state.checkOut;
  }
  const ready = () => Boolean(taken && state.checkIn && state.checkOut);
  const pickingOut = () => state.checkIn && !state.checkOut;

  function tidyDates() {
    if (state.checkIn && !anyFree(state.checkIn)) state.checkIn = state.checkOut = null;
    if (state.checkOut && state.checkOut > latestOut(state.checkIn)) state.checkOut = null;
  }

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

  function drawMonths(tabStop) {
    const months = [state.month, addMonths(state.month, 1)];
    const inView = (d) => d && months.includes(d.slice(0, 7));
    const stop = [tabStop, state.checkOut, state.checkIn, first].find(inView) ?? `${state.month}-01`;
    const limit = pickingOut() ? latestOut(state.checkIn) : null;
    draw(box, `
      <div class="turn">
        <button type="button" class="round" data-turn="-1" data-key="prev" aria-label="${esc(t.prev)}" ${state.month <= first.slice(0, 7) ? 'disabled' : ''}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6"/></svg></button>
        <button type="button" class="round" data-turn="1" data-key="next" aria-label="${esc(t.next)}" ${state.month >= last.slice(0, 7) ? 'disabled' : ''}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.5 4 6 6-6 6"/></svg></button>
      </div>
      <div class="months${pickingOut() ? ' leaving' : ''}">${months.map((m) => monthTable(m, limit, stop)).join('')}</div>
      <p class="legend"><span class="sample">12</span> ${esc(t.legendFull)}
        ${state.checkIn ? `<button type="button" class="link" data-clear data-key="clear">${esc(t.clear)}</button>` : ''}</p>`);
    status.textContent = !state.checkIn ? t.pickIn : !state.checkOut ? t.pickOut
      : fill(t.picked, { in: longDate(state.checkIn), out: longDate(state.checkOut), nights: count(t, 'nights', between(state.checkIn, state.checkOut)) });
  }

  box.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button.dataset.turn) { state.month = addMonths(state.month, +button.dataset.turn); return changed(); }
    if ('clear' in button.dataset) { state.checkIn = state.checkOut = null; return changed(); }
    const d = button.dataset.day;
    if (!d || button.getAttribute('aria-disabled')) return;
    if (pickingOut() && d > state.checkIn && d <= latestOut(state.checkIn)) state.checkOut = d;
    else { state.checkIn = d; state.checkOut = null; }
    changed(d);
  });
  box.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    const from = e.target.dataset.day;
    if (!step || !from) return;
    e.preventDefault();
    const to = addDays(from, step), month = to.slice(0, 7);
    if (to < first || to > last) return;
    const secondShown = box.querySelectorAll('table')[1].offsetParent;
    if (month < state.month) state.month = month;
    else if (month > (secondShown ? addMonths(state.month, 1) : state.month)) state.month = addMonths(state.month, 1);
    drawMonths(to);
    box.querySelector(`[data-day="${to}"]`)?.focus();
  });
  // While choosing the departure, show the stay that the pointer would select.
  box.addEventListener('pointerover', (e) => {
    const d = e.target.dataset?.day;
    if (!pickingOut()) return;
    const ok = d && d > state.checkIn && e.target.closest('td').classList.contains('leave');
    for (const b of box.querySelectorAll('[data-day]'))
      b.parentElement.classList.toggle('preview', Boolean(ok && b.dataset.day > state.checkIn && b.dataset.day <= d));
  });

  /** Fetches what is free, then calls `changed` with the server's answer. */
  async function load() {
    let data;
    try {
      const answer = await fetch('/api/availability', { cache: 'no-store' });
      if (!answer.ok) throw new Error(answer.status);
      data = await answer.json();
    } catch {
      if (taken) return;
      status.textContent = t.loadError;
      box.innerHTML = `<button type="button" class="button" id="retry">${esc(t.retry)}</button>`;
      box.querySelector('#retry').addEventListener('click', load);
      return;
    }
    taken = Object.fromEntries(rooms.map((r) => [r.id, new Set(data.rooms[r.id])]));
    changed(undefined, data);
  }

  return { load, tidyDates, drawMonths, ready, roomFree, isLoaded: () => Boolean(taken) };
}
