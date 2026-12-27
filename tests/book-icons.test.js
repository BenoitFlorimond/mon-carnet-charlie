import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { books, bookIds } from '../src/books.js';

const families = [
  [
    "original",
    "original-1998",
    "uk-original-2007",
    "us-original-2019"
  ],
  [
    "time-1988",
    "time-1998",
    "uk-time-2007",
    "us-time-2019"
  ],
  [
    "fantastic-1989",
    "fantastic-1998",
    "uk-fantastic-2007",
    "us-fantastic-2019"
  ],
  [
    "hollywood",
    "hollywood-1998",
    "uk-hollywood-2007",
    "us-hollywood-2020"
  ],
  [
    "magic",
    "uk-wonder-2007",
    "us-wonder-2020"
  ],
  [
    "secret-2009",
    "uk-paper-2010",
    "us-paper-2020"
  ]
];

const readIcon = (id) => readFileSync(new URL('../' + books[id].icon, import.meta.url), 'utf8');
const artwork = (svg) => svg
  .replace(/>\d{4}<\/text>/, '>YEAR</text>')
  .replace(/<rect x="4" y="4"[^>]*\/><text[^>]*>(UK|US)<\/text>/, '')
  .replace(/\s+</g, '<')
  .trim();

test('every selectable edition has a family icon and a matching year', () => {
  assert.deepEqual(families.flat().sort(), [...bookIds].sort());
  for (const [base, ...editions] of families) {
    const reference = artwork(readIcon(base));
    for (const id of [base, ...editions]) {
      const svg = readIcon(id);
      assert.ok(svg.includes('>' + books[id].year + '</text>'), id + ': edition year');
      assert.equal(artwork(svg), reference, id + ': family artwork and colors');
      if (books[id].region) {
        assert.ok(svg.includes('>' + (books[id].region === 'GB' ? 'UK' : books[id].region) + '</text>'), id + ': region badge');
      }
    }
  }
});
