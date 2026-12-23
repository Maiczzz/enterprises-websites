const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

class Safe {
  constructor(value) { this.value = value; }
  toString() { return this.value; }
}

const render = (v) => {
  if (v instanceof Safe) return v.value;
  if (Array.isArray(v)) return v.map(render).join('');
  if (v === null || v === undefined || v === false) return '';
  return String(v).replace(/[&<>"']/g, (c) => ESCAPES[c]);
};

/** Template tag: everything inserted is escaped unless it is itself html`…` or raw(). */
export const html = (strings, ...values) =>
  new Safe(strings.reduce((out, s, i) => out + render(values[i - 1]) + s));

export const raw = (value) => new Safe(value);

/** JSON that is safe inside a <script type="application/json">. */
export const json = (value) => raw(JSON.stringify(value).replace(/</g, '\\u003c'));
