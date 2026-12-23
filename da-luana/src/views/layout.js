import { statSync } from 'node:fs';
import { site } from '../config.js';
import { dictionaries } from '../i18n/index.js';
import { html } from '../html.js';

/** Adds the file's date to its address, so browsers fetch it again whenever it changes. */
export const asset = (path) => `${path}?v=${Math.round(statSync(new URL(`../../public${path}`, import.meta.url)).mtimeMs).toString(36)}`;

export const contactLinks = () => html`
  ${site.email && html`<a href="mailto:${site.email}">${site.email}</a>`}
  ${site.phone && html`<a href="tel:${site.phone.replace(/[^\d+]/g, '')}">${site.phone}</a>`}`;

export function layout({ lang, path, title, description, body, head, status, overlay }) {
  const t = dictionaries[lang], other = lang === 'en' ? 'it' : 'en';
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
  <link rel="alternate" hreflang="en" href="${site.url}/en${path}">
  <link rel="alternate" hreflang="it" href="${site.url}/it${path}">
  <link rel="alternate" hreflang="x-default" href="${site.url}/en${path}">`}
  <link rel="icon" href="/img/icon.svg" type="image/svg+xml">
  <link rel="preload" href="/fonts/marcellus-400.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${asset('/css/site.css')}">
  ${head}
</head>
<body>
  <a class="skip" href="#main">${t.skip}</a>
  <header class="top${overlay ? ' over' : ''}">
    <a class="brand" href="/${lang}">Da Luana</a>
    <nav>
      <a href="/${lang}#rooms">${t.nav.rooms}</a>
      <a href="/${lang}#extras">${t.nav.extras}</a>
      <a href="/${lang}#rent">${t.nav.rent}</a>
      <a href="/${lang}#area">${t.nav.area}</a>
    </nav>
    <a class="lang" href="/${other}${path}" hreflang="${other}" lang="${other}">${t.otherLang}</a>
    ${path !== '/book' && html`<a class="button small" href="/${lang}/book">${t.nav.book}</a>`}
  </header>
  <main id="main">${body}</main>
  <footer>
    <div>
      <p class="brand">Da Luana</p>
      <p>${site.address ?? `${site.town}, Sardegna`}</p>
    </div>
    <div>
      <p class="label">${t.footer.contact}</p>
      <p class="links">${site.email || site.phone ? contactLinks() : t.footer.soon}</p>
    </div>
    <div>
      <p><a href="/${lang}/privacy">${t.footer.privacy}</a></p>
      <p><a href="/${lang}/credits">${t.footer.credits}</a></p>
      ${site.cin && html`<p>CIN ${site.cin}</p>`}
      ${site.iun && html`<p>IUN ${site.iun}</p>`}
    </div>
  </footer>
</body>
</html>`.toString();
}
