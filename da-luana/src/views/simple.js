import { rooms, site } from '../config.js';
import { dictionaries, fill } from '../i18n/index.js';
import { html } from '../html.js';
import { sardiniaCredits, exampleSources, photosOf } from '../photos.js';
import { layout } from './layout.js';

export function privacyPage(lang) {
  const { privacy: p } = dictionaries[lang];
  const values = {
    owner: site.owner ? `${site.name} (${site.owner})` : site.name,
    contact: [site.address, site.email, site.phone].filter(Boolean).join(', '),
  };
  return layout({
    lang, path: '/privacy', title: `${p.title} | ${site.name}`,
    body: html`<article class="band prose"><h1>${p.title}</h1>
      ${p.sections.map(([title, text]) => html`<h2>${title}</h2><p>${fill(text, values)}</p>`)}</article>`,
  });
}

export function creditsPage(lang) {
  const { credits: c, photos } = dictionaries[lang];
  const examples = Object.entries(exampleSources).filter(([name]) => !photosOf(name).length);
  return layout({
    lang, path: '/credits', title: `${c.title} | ${site.name}`,
    body: html`<article class="band prose"><h1>${c.title}</h1>
      <h2>${c.area}</h2><p>${c.areaText}</p>
      <ul>${sardiniaCredits.filter((p) => !p.example || !photosOf(p.example).length).map((p) => html`<li><a href="${p.source}">${p.title}</a> ${c.by} ${p.by}, <a href="${p.licenseUrl}">${p.license}</a></li>`)}</ul>
      ${examples.length > 0 && html`<h2>${c.examples}</h2><p>${c.examplesText}</p>
      <ul>${examples.map(([name, pages]) => html`<li>${rooms.find((r) => r.photos === name)?.name ?? photos[name]}:
        ${pages.map((page, i) => html`${i > 0 && ', '}<a href="https://unsplash.com/photos/${page}">${c.photo} ${i + 1}</a>`)}</li>`)}</ul>`}</article>`,
  });
}

export function notFoundPage(lang) {
  const { notFound: n } = dictionaries[lang];
  return layout({
    lang, path: '', status: 404, title: `${n.title} | ${site.name}`,
    body: html`<article class="band prose"><h1>${n.title}</h1><p>${n.text}</p><p><a href="/${lang}">${n.link}</a></p></article>`,
  });
}
