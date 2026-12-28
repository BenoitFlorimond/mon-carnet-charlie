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

    const rewards = () => elements.get('rewardShelf').children;
    const earned = index => rewards()[index].className.includes('earned');
    const count = () => rewards()[0].children[1].textContent;
    assert.equal(rewards().length,3);
    assert.deepEqual(rewards().map(node=>node.className), ['reward-stars locked','reward-medal locked','reward-trophy locked']);
    assert.equal(count(),'0/'+book.pages.length);
    assert.equal(rewards()[0].children.length,2);
    assert.equal(rewards()[0].children[0].className,'star-sticker collected');
    assert.match(rewards()[2]['aria-label'],/Trophée à gagner/);
    for (const item of book.pages[0].items) item.found = item.goal;
    render(collection, 'magic', book, book.pages[0], actions);
    assert.equal(count(),'1/'+book.pages.length);
    assert.equal(earned(0),true);
    assert.equal(earned(1),false);
    assert.equal(earned(2),false);
    assert.equal(rewards()[0].children.length,2);
    for (const page of book.pages.slice(0,Math.ceil(book.pages.length/2))) {
      for (const item of page.items) item.found = item.goal;
    }
    render(collection, 'magic', book, book.pages[0], actions);
    assert.equal(earned(1),true);
    assert.equal(earned(2),false);
    assert.match(rewards()[1]['aria-label'],/gagnée/);
    for (const page of book.pages) for (const item of page.items) item.found = item.goal;
    render(collection, 'magic', book, book.pages[0], actions);
    assert.ok(rewards().every(node=>node.className.includes('earned')));
    assert.equal(count(),book.pages.length+'/'+book.pages.length);
    assert.match(rewards()[2]['aria-label'],/Trophée gagné/);
    // Undoing a finding immediately relocks the trophy without separate storage.
    book.pages[0].items[0].found = 0;
    render(collection, 'magic', book, book.pages[0], actions);
    assert.equal(earned(2),false);
    assert.equal(earned(1),true);
    for (const page of book.pages) for (const item of page.items) item.found = 0;
    render(collection, 'magic', book, book.pages[0], actions);
    assert.ok(rewards().every(node=>node.className.includes('locked')));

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
