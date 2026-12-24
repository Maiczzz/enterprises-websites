import de from './de.js';
import en from './en.js';
import fr from './fr.js';
import it from './it.js';
import nl from './nl.js';

export const dictionaries = { en, it, fr, de, nl };
export const languages = Object.keys(dictionaries);

/** Fills {placeholders}. */
export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? '');

export function formatters(lang) {
  const { locale, book } = dictionaries[lang];
  const dateFormat = (options) => {
    const f = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options });
    return (iso) => f.format(new Date(`${iso}T00:00:00Z`));
  };
  const count = (key, n) => fill(book[`${key}_${n === 1 ? 'one' : 'other'}`], { n });
  const dayMonth = dateFormat({ weekday: 'short', day: 'numeric', month: 'long' });
  return {
    money: (cents) => new Intl.NumberFormat(locale, {
      style: 'currency', currency: 'EUR', minimumFractionDigits: cents % 100 ? 2 : 0,
    }).format(cents / 100),
    longDate: dateFormat({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    shortDate: dateFormat({ day: 'numeric', month: 'short', year: 'numeric' }),
    dayMonth,
    count,
    /** What was chosen for one extra, e.g. "2 people, Sat 23 January" or "3 days from Thu 21 January". */
    extra: (x) => (x.roundTrip ? book.roundTrip : x.days
      ? `${x.quantity > 1 ? `${x.quantity} × ` : ''}${fill(book.daysFrom, { days: count('days', x.days), date: dayMonth(x.from) })}`
      : [count('people', x.people), x.date && dayMonth(x.date), x.time].filter(Boolean).join(', ')),
  };
}
