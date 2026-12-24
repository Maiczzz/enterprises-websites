import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dictionaries } from '../src/i18n/index.js';

const shape = (v, path = '') =>
  v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => shape(x, `${path}.${k}`))
    : [`${path} ${[...String(v).matchAll(/\{\w+\}/g)].map(String).sort()}`];

test('every language has the same texts and placeholders', () => {
  for (const [lang, texts] of Object.entries(dictionaries)) assert.deepEqual(shape(texts), shape(dictionaries.en), lang);
});
