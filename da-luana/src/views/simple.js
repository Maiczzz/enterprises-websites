import { site } from '../config.js';
import { dictionaries, fill } from '../i18n/index.js';
import { html } from '../html.js';
import { layout } from './layout.js';

export function privacyPage(lang) {
  const { privacy: p } = dictionaries[lang];
  const values = {
    owner: site.owner ? `${site.name} (${site.owner})` : site.name,
    contact: [site.address, site.email, site.phone].filter(Boolean).join(', '),
  };
  return layout({
    lang, path: '/privacy', title: `${p.title} | Da Luana`,
    body: html`<article class="band prose"><h1>${p.title}</h1>
      ${p.sections.map(([title, text]) => html`<h2>${title}</h2><p>${fill(text, values)}</p>`)}</article>`,
  });
}

export function notFoundPage(lang) {
  const { notFound: n } = dictionaries[lang];
  return layout({
    lang, path: '', status: 404, title: `${n.title} | Da Luana`,
    body: html`<article class="band prose"><h1>${n.title}</h1><p>${n.text}</p><p><a href="/${lang}">${n.link}</a></p></article>`,
  });
}
