// Calendar days are plain 'YYYY-MM-DD' strings; arithmetic is done in UTC so
// daylight saving never shifts a day.
const DAY = 86_400_000;
const parse = (iso) => Date.parse(`${iso}T00:00:00Z`);

export const isDate = (v) =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(parse(v)) &&
  new Date(parse(v)).toISOString().slice(0, 10) === v;

export const addDays = (iso, n) => new Date(parse(iso) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / DAY);

/** Every night slept: check-in included, check-out excluded. */
export const nightsOf = (checkIn, checkOut) =>
  Array.from({ length: daysBetween(checkIn, checkOut) }, (_, i) => addDays(checkIn, i));

export const today = (timeZone) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date());

/** Dates of an event repeating every `everyDays` from `firstDate`, within [from, to]. */
export function recurring({ firstDate, everyDays }, from, to) {
  const skip = Math.max(0, Math.ceil(daysBetween(firstDate, from) / everyDays));
  const dates = [];
  for (let d = addDays(firstDate, skip * everyDays); d <= to; d = addDays(d, everyDays)) dates.push(d);
  return dates;
}
