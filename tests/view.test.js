import test from 'node:test';
import assert from 'node:assert/strict';
import { render } from '../src/view.js';
import { emptyCollection } from '../src/sync-model.js';

test('welcome panel follows ownership across empty, populated and removed states', () => {
  // Minimal DOM fixture exercises the actual view, without browser or network.
  function node() {
    return {
      children: [],
      style: { setProperty() {} },
      setAttribute() {},
      append(...children) { this.children.push(...children); },
      replaceChildren(...children) { this.children = children; },
    };
  }
  const elements = new Map();
  const previous = globalThis.document;
  globalThis.document = {
    createElement: node,
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, node());
      return elements.get(id);
    }
  };
  const collection = emptyCollection();
  const actions = {};
  try {
    const readVisibility = () => [
      elements.get('bookList').children.length,
      elements.get('emptyLibrary').hidden,
      elements.get('bookContent').hidden
    ];
    render(collection, null, null, null, actions);
    assert.deepEqual(readVisibility(), [0, false, true]);
    collection.magic.owned = true;
    const book = collection.magic;
    render(collection, 'magic', book, book.pages[0], actions);
    assert.deepEqual(readVisibility(), [1, true, false]);
    // During a transient selection change, ownership still controls onboarding.
    render(collection, null, null, null, actions);
    assert.deepEqual(readVisibility(), [1, true, true]);
    collection.original.owned = true;
    render(collection, 'magic', book, book.pages[0], actions);
    assert.deepEqual(readVisibility(), [2, true, false]);
    collection.magic.owned = false;
    collection.original.owned = false;
    render(collection, null, null, null, actions);
    assert.deepEqual(readVisibility(), [0, false, true]);
  } finally { globalThis.document = previous; }
});
