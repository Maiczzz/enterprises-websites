import { statSync } from 'node:fs';
import { site } from '../config.js';
import { dictionaries, languages } from '../i18n/index.js';
import { html } from '../html.js';
import { icon } from './icons.js';

/** Adds the file's date to its address, so browsers fetch it again whenever it changes. */
export const asset = (path) => `${path}?v=${Math.round(statSync(new URL(`../../public${path}`, import.meta.url)).mtimeMs).toString(36)}`;

export const contactLinks = () => html`
  ${site.email && html`<a href="mailto:${site.email}">${site.email}</a>`}
  ${site.phone && html`<a href="tel:${site.phone.replace(/[^\d+]/g, '')}">${site.phone}</a>`}`;

const flag = (lang) => html`<img src="/img/flags/${{ en: 'gb' }[lang] ?? lang}.svg" alt="" width="24" height="24">`;

const languageMenu = (lang, path) => html`
    <details class="langs" id="langs">
      <summary>${flag(lang)}<span class="hidden">${dictionaries[lang].nav.language}: </span>${dictionaries[lang].langName} ${icon('down')}</summary>
      <ul>${languages.map((l) => html`<li><a href="/${l}${path}" hreflang="${l}" lang="${l}"${l === lang ? html` aria-current="true"` : ''}>${flag(l)}${dictionaries[l].langName}</a></li>`)}</ul>
    </details>`;

export function layout({ lang, path, title, description, body, head, status, overlay }) {
  const t = dictionaries[lang];
  return html`<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  ${description && html`<meta name="description" content="${description}">`}
  <meta name="theme-color" content="#0d3f63">
  ${!status && html`
  <link rel="canonical" href="${site.url}/${lang}${path}">
  ${languages.map((l) => html`<link rel="alternate" hreflang="${l}" href="${site.url}/${l}${path}">
  `)}  <link rel="alternate" hreflang="x-default" href="${site.url}/en${path}">`}
  <link rel="icon" href="/img/icon.svg" type="image/svg+xml">
  <link rel="preload" href="/fonts/figtree.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${asset('/css/site.css')}">
  <script type="module" src="${asset('/js/menu.js')}"></script>
  ${head}
</head>
<body>
  <a class="skip" href="#main">${t.skip}</a>
  <header class="top${overlay ? ' over' : ''}">
    <a class="brand" href="/${lang}">${site.name}</a>
    <nav>
      <a href="/${lang}#rooms">${t.nav.rooms}</a>
      <a href="/${lang}#extras">${t.nav.extras}</a>
      <a href="/${lang}#rent">${t.nav.rent}</a>
      <a href="/${lang}#area">${t.nav.area}</a>
      <a href="/${lang}/about">${t.about.title}</a>
    </nav>${languageMenu(lang, path)}
    ${path !== '/book' && html`<a class="button small" href="/${lang}/book">${t.nav.book}</a>`}
  </header>
  <main id="main">${body}</main>
  <footer>
    <div>
      <p class="brand">${site.name}</p>
      <p>${site.address ?? `${site.town}, Sardegna`}</p>
    </div>
    <div>
      <p class="label">${t.footer.contact}</p>
      <p class="links">${site.email || site.phone ? contactLinks() : t.footer.soon}</p>
    </div>
    <div>
      <p><a href="/${lang}/about">${t.about.title}</a></p>
      <p><a href="/${lang}/privacy">${t.footer.privacy}</a></p>
      <p><a href="/${lang}/credits">${t.footer.credits}</a></p>
      ${site.cin && html`<p>CIN ${site.cin}</p>`}
      ${site.iun && html`<p>IUN ${site.iun}</p>`}
    </div>
  </footer>
</body>
</html>`.toString();
}
