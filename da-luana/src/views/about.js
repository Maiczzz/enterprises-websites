import { site } from '../config.js';
import { dictionaries } from '../i18n/index.js';
import { html } from '../html.js';
import { layout } from './layout.js';

/** The names shown, and their photos in public/img/team. The texts are in src/i18n. */
const NAMES = { luana: 'Luana', dennis: 'Dennis', michael: 'Michael' };

export function aboutPage(lang) {
  const { about: a, home } = dictionaries[lang];
  const person = ([id, name]) => html`
    <article class="person" id="${id}">
      <img src="/img/team/${id}.webp" alt="${name}" width="480" height="600">
      <div><h2>${name}</h2><p class="role">${a.people[id].role}</p>${a.people[id].text.map((p) => html`<p>${p}</p>`)}</div>
    </article>`;
  return layout({
    lang, path: '/about', title: `${a.title} | ${site.name}`, description: a.description,
    body: html`<section class="band about"><h1>${a.heading}</h1><p class="lead">${a.intro}</p>
      <div class="team">${Object.entries(NAMES).map(person)}</div>
      <p class="actions"><a class="button" href="/${lang}/book">${home.cta}</a></p></section>`,
  });
}
