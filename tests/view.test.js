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
      setAttribute(name, value) { this[name] = value; },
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
  const calls = [];
  const actions = { switchBook: id => calls.push(id), closeLibraryDrawer: () => calls.push("closed") };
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
    const editingControls = ['editModeBar','pageEditActions','addPage','mobileAddPage','editPage','addItem'];
    const itemRows = () => elements.get('sections').children.flatMap(group=>group.children[1].children).filter(row=>row.className?.startsWith('item'));
    const editMenus = () => itemRows().flatMap(row=>row.children).filter(control=>control.className==='dots');
    assert.ok(editingControls.every(id=>elements.get(id).hidden));
    assert.equal(editMenus().length,0);
    actions.editingBook = true;
    book.hide = true;
    book.pages[0].items[0].found = book.pages[0].items[0].goal;
    render(collection, 'magic', book, book.pages[0], actions);
    assert.ok(editingControls.every(id=>!elements.get(id).hidden));
    assert.equal(editMenus().length,book.pages[0].items.length);
    assert.equal(elements.get('hideFoundFilter').hidden,true);
    actions.editingBook = false;
    render(collection, 'magic', book, book.pages[0], actions);
    assert.ok(editingControls.every(id=>elements.get(id).hidden));
    assert.equal(editMenus().length,0);
    assert.equal(elements.get('hideFound').checked,true);
    book.hide = false;
    book.pages[0].items[0].found = 0;
    render(collection, 'magic', book, book.pages[0], actions);

    const rewardTiles = () => elements.get('rewardShelf').children;
    assert.equal(rewardTiles().length,3);
    assert.ok(rewardTiles().every(tile=>tile.className.includes('locked')));
    for (const item of book.pages[0].items) item.found = item.goal;
    render(collection, 'magic', book, book.pages[0], actions);
    assert.ok(rewardTiles()[0].className.includes('earned'));
    assert.equal(rewardTiles()[0].children[1].children.length,book.pages.length);
    assert.equal(rewardTiles()[0].children[1].children.filter(star=>star.className.includes('collected')).length,1);
    assert.equal(rewardTiles()[0].children[0].children[1].textContent,'1 / '+book.pages.length);
    assert.ok(rewardTiles()[2].className.includes('locked'));
    for (const page of book.pages) for (const item of page.items) item.found = item.goal;
    render(collection, 'magic', book, book.pages[0], actions);
    assert.ok(rewardTiles().every(tile=>tile.className.includes('earned')));
    assert.equal(rewardTiles()[0].children[1].children.filter(star=>star.className.includes('collected')).length,book.pages.length);
    for (const page of book.pages) for (const item of page.items) item.found = 0;
    render(collection, 'magic', book, book.pages[0], actions);
    assert.ok(rewardTiles().every(tile=>tile.className.includes('locked')));

    // During a transient selection change, ownership still controls onboarding.
    render(collection, null, null, null, actions);
    assert.deepEqual(readVisibility(), [1, true, true]);
    collection.original.owned = true;
    render(collection, 'magic', book, book.pages[0], actions);
    assert.deepEqual(readVisibility(), [2, true, false]);
    const ids = list => elements.get(list).children.map(card => card['data-book-id']);
    assert.deepEqual(ids('bookList'), ['original', 'magic']);
    assert.deepEqual(ids('drawerBookList'), ids('bookList'));
    elements.get('drawerBookList').children[0].onclick();
    assert.deepEqual(calls, ['original', 'closed']);
    // A book with saved progress but no ownership never appears.
    collection.magic.pages[0].items[0].found = 1;
    collection.magic.owned = false;
    const original = collection.original;
    render(collection, "original", original, original.pages[0], actions);
    assert.deepEqual(ids("drawerBookList"), ["original"]);
    assert.deepEqual(ids("bookList"), ["original"]);
    collection.original.owned = false;
    render(collection, null, null, null, actions);
    assert.deepEqual(readVisibility(), [0, false, true]);
    assert.deepEqual(ids('drawerBookList'), []);
    assert.equal(elements.get('mobileBookPicker').hidden, true);
    assert.deepEqual(ids('bookList'), []);
  } finally { globalThis.document = previous; }
});
