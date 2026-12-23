import { extras, rentals, rooms, roomTypes, rules, site } from '../config.js';
import { addDays, recurring, today } from '../dates.js';
import { dictionaries } from '../i18n/index.js';
import { html, json } from '../html.js';
import { asset, contactLinks, layout } from './layout.js';

export function bookPage(lang) {
  const t = dictionaries[lang], b = t.book;
  const now = today(site.timezone);
  const first = addDays(now, rules.minNoticeDays), last = addDays(now, rules.horizonDays);
  const boot = {
    lang, locale: t.locale, t: b, roomNames: t.rooms, extraNames: t.extras,
    rooms, roomTypes, first, last, maxNights: rules.maxNights,
    extras: Object.fromEntries(Object.entries(extras).map(([k, { price, perPerson, units }]) => [k, { price, perPerson, units }])), rentals,
    classDates: recurring(extras.masterclass, first, last),
  };
  const field = (id, type, autocomplete, hint) => html`
    <div class="field">
      <label for="${id}">${b[id]}</label>
      <input id="${id}" name="${id}" type="${type}" autocomplete="${autocomplete}" required${hint ? html` aria-describedby="${id}-hint ${id}-error"` : html` aria-describedby="${id}-error"`}>
      ${hint && html`<p class="hint" id="${id}-hint">${hint}</p>`}
      <p class="error" id="${id}-error" hidden></p>
    </div>`;

  const body = html`
  <div class="booking band" id="booking">
    <h1>${b.heading}</h1>
    <noscript><p class="notice">${b.noscript} ${contactLinks()}</p></noscript>
    <form id="form" novalidate>
      <section id="dates" aria-labelledby="dates-title">
        <h2 id="dates-title">${b.datesTitle}</h2>
        <p class="error" id="dates-error" role="alert" hidden></p>
        <p id="dates-status" aria-live="polite">${b.loading}</p>
        <div id="calendar"></div>
      </section>
      <section id="rooms" aria-labelledby="rooms-title">
        <h2 id="rooms-title">${b.roomsTitle}</h2>
        <p class="error" id="rooms-error" role="alert" hidden></p>
        <div id="room-list"></div>
      </section>
      <section id="extras" aria-labelledby="extras-title">
        <h2 id="extras-title">${b.extrasTitle}</h2>
        <p class="error" id="extras-error" role="alert" hidden></p>
        <div id="extra-list"></div>
      </section>
      <section id="details" aria-labelledby="details-title">
        <h2 id="details-title">${b.detailsTitle}</h2>
        <div class="fields">
          ${field('name', 'text', 'name')}
          ${field('email', 'email', 'email', b.emailHint)}
          ${field('phone', 'tel', 'tel', b.phoneHint)}
          <div class="field wide">
            <label for="notes">${b.notes} <span class="optional">${b.optional}</span></label>
            <textarea id="notes" name="notes" rows="3" maxlength="1000" aria-describedby="notes-hint"></textarea>
            <p class="hint" id="notes-hint">${b.notesHint}</p>
          </div>
          <div class="trap" aria-hidden="true"><label for="fax2">Fax</label><input id="fax2" name="fax2" tabindex="-1" autocomplete="off"></div>
        </div>
        <div id="final"></div>
        <p class="error" id="submit-error" role="alert" hidden></p>
        <button class="button" id="submit" type="submit">${b.submit}</button>
        <p class="hint">${b.payLater} ${b.privacy} <a href="/${lang}/privacy" target="_blank">${b.privacyLink}</a></p>
      </section>
    </form>
    <aside id="summary" aria-label="${b.summary}"></aside>
  </div>`;
  const head = html`<script type="application/json" id="boot">${json(boot)}</script>
  <script type="module" src="${asset('/js/book.js')}"></script>`;
  return layout({ lang, path: '/book', title: b.title, description: b.description, body, head });
}
