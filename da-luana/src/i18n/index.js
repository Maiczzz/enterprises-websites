import en from './en.js';
import it from './it.js';

export const dictionaries = { en, it };

/** Fills {placeholders}. */
export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? '');

export function formatters(lang) {
  const { locale, book } = dictionaries[lang];
  const dateFormat = (options) => {
    const f = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options });
    return (iso) => f.format(new Date(`${iso}T00:00:00Z`));
  };
  return {
    money: (cents) => new Intl.NumberFormat(locale, {
      style: 'currency', currency: 'EUR', minimumFractionDigits: cents % 100 ? 2 : 0,
    }).format(cents / 100),
    longDate: dateFormat({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    shortDate: dateFormat({ day: 'numeric', month: 'short', year: 'numeric' }),
    dayMonth: dateFormat({ weekday: 'short', day: 'numeric', month: 'long' }),
    count: (key, n) => fill(book[`${key}_${n === 1 ? 'one' : 'other'}`], { n }),
  };
}
