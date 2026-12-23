import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dictionaries } from '../src/i18n/index.js';

const shape = (v, path = '') =>
  v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => shape(x, `${path}.${k}`))
    : [`${path} ${[...String(v).matchAll(/\{\w+\}/g)].map(String).sort()}`];

test('English and Italian have the same texts and placeholders', () => {
  assert.deepEqual(shape(dictionaries.it), shape(dictionaries.en));
});
