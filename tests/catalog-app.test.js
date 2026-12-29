import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('the page list no longer contains a verification note', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /<div class="pages" id="pages"><\/div>\s*<\/aside>/);
  assert.doesNotMatch(html, /id="bookNote"/);
});

test('guest entry point selects revised catalog entries, records finds and restores progress', async () => {
  function node(tag = 'div') {
    return {
      tag, value: '', children: [], attrs: {}, open: false,
      style: { setProperty() {} }, dataset: {}, classList: { add() {}, remove() {}, toggle() {} },
      addEventListener() {},
      getAttribute(key) { return this.attrs[key]; },
      querySelector(selector) { return this.querySelectorAll(selector)[0] ?? (selector === 'summary' ? node('summary') : null); },
      setAttribute(key, value) { this.attrs[key] = value; },
      append(...children) { this.children.push(...children); },
      replaceChildren(...children) { this.children = children; },
      click() { this.onclick?.(); },
      showModal() { this.open = true; },
      close() { this.open = false; this.onclose?.(); },
      scrollIntoView() {},
      focus() {},
      querySelectorAll(selector) {
        const descendants = n => [n, ...n.children.flatMap(descendants)];
        const tags = selector.split(',');
        return this.children.flatMap(descendants).filter(n => tags.includes(n.tag));
      },
    };
  }
  const elements = new Map(), values = new Map();
  const previous = { document: globalThis.document, window: globalThis.window, matchMedia: globalThis.matchMedia };
  globalThis.document = {
    createElement: node, body: node('body'),
    addEventListener() {}, querySelectorAll() { return []; },
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, node());
      return elements.get(id);
    },
  };
  globalThis.window = { localStorage: {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  }};
  globalThis.matchMedia = () => ({ matches: true, addEventListener() {} });
  const $ = id => document.getElementById(id);
  const descendants = n => [n, ...n.children.flatMap(descendants)];
  const clickAria = (root, label) => {
    const target = descendants(root).find(n => n.attrs['aria-label'] === label);
    assert.ok(target, label); target.click();
  };
  const waitForOffline = async () => {
    for (let i = 0; i < 10 && !$('accountButton').title; i++) {
      await new Promise(resolve => setImmediate(resolve));
    }
    assert.match($('accountButton').title, /indisponible/);
  };
  try {
    const archived = { pages: [{ id: 'old-page', title: 'My old page', items: [{ id: 'old-find', name: 'My find', goal: 1, found: 1, group: 'Personnages' }] }], owned: true };
    values.set('carnet-charlie-v1-expo-2006', JSON.stringify(archived));
    values.set('carnet-charlie-active-book', 'expo-2006');
    await import('../src/app.js?catalog-integration-test');
    await waitForOffline();
    assert.equal($('emptyLibrary').hidden, false);
    $('manageLibrary').click();
    assert.equal(descendants($('libraryDialog')).filter(n => n.className === 'catalog-row').length, 22);
    assert.ok(!descendants($('libraryDialog')).some(n => n.textContent?.includes?.('Grande Expo')));
    const icons = descendants($('libraryDialog')).filter(n => n.className === 'book-icon');
    assert.equal(icons.length, 6); // One icon per album family.
    assert.equal(new Set(icons.map(n => n.src)).size, 6);
    assert.ok(icons.every(n => n.alt === '' && n.attrs['aria-hidden'] === 'true'));
    clickAria($('libraryDialog'), 'Ajouter Charlie remonte le temps, édition 1988, Français');
    $('libraryDialog').close();
    assert.equal($('mobileSelect').children.length, 12);
    assert.equal($('pageTitle').textContent, 'La préhistoire');
    clickAria($('sections'), 'Cocher Charlie');
    assert.equal($('found').textContent, 1);
    const before = new Map(values);
    $('languageSelect').onchange({target:{value:'en'}});
    assert.equal($('pageTitle').textContent, 'Prehistoric times');
    assert.equal($('found').textContent, 1);
    assert.equal(document.title, "My Where's Wally? notebook — My books");
    assert.equal($('save').textContent, '✓ Saved locally');
    assert.equal($('accountButton').textContent, 'Sign in');
    assert.equal(values.get('carnet-charlie-ui-language'), 'en');
    for (const [key,value] of before) assert.equal(values.get(key), value);
    clickAria($('sections'), 'Uncheck Wally');
    assert.equal($('found').textContent, 0);
    clickAria($('sections'), 'Check Wally');
    assert.equal($('found').textContent, 1);
    $('accountButton').title = '';
    await import('../src/app.js?catalog-integration-english-reload');
    assert.equal($('pageTitle').textContent, 'Prehistoric times');
    assert.equal($('found').textContent, 1);
    assert.equal($('languageSelect').value, 'en');
    $('editBookMode').click();
    clickAria($('sections'), 'Edit Wally');
    const edit = $('dialog');
    assert.equal(edit.children[0].textContent, 'Edit target');
    assert.equal(edit.querySelectorAll('input')[0].value, 'Wally');
    descendants(edit).find(n => n.textContent === 'Save').click();
    assert.equal($('found').textContent, 1);
    $('editPage').click();
    assert.equal(edit.querySelectorAll('input')[0].value, 'Prehistoric times');
    descendants(edit).find(n => n.textContent === 'Save').click();
    assert.equal($('pageTitle').textContent, 'Prehistoric times');
    $('manageLibrary').click();
    assert.equal($('libraryDialog').children[0].textContent, 'Book catalogue');
    assert.ok(descendants($('libraryDialog')).some(n => n.textContent?.includes?.('French · 9782700041118')));
    $('libraryDialog').close();
    $('languageSelect').onchange({target:{value:'fr'}});
    await waitForOffline();
    assert.equal($('pageTitle').textContent, 'La préhistoire');
    assert.equal($('found').textContent, 1);
    $('manageLibrary').click();
    clickAria($('libraryDialog'), 'Ajouter Le Carnet secret, édition 2009, Français');
    $('libraryDialog').close();
    assert.equal($('mobileSelect').children.length, 7);
    assert.equal($('pageTitle').textContent, 'Recherche 1');
    clickAria($('sections'), 'Cocher Feuille du carnet secret');
    assert.equal($('found').textContent, 1);
    // Reinitialize the application from its persisted storage, without network.
    $('accountButton').title = '';
    await import('../src/app.js?catalog-integration-reload');
    await waitForOffline();
    assert.equal($('pageTitle').textContent, 'Recherche 1');
    assert.equal($('found').textContent, 1);
    const oldBook = $('bookList').children.find(n => descendants(n).some(c => c.textContent === 'Charlie remonte le temps (1988)'));
    oldBook.click();
    assert.equal($('found').textContent, 1);
    assert.equal($('mobileSelect').children.length, 12);
    assert.equal(elements.has('bookNote'), false);
    const libraryIcons = descendants($('bookList')).filter(n => n.className === 'book-icon');
    assert.deepEqual(libraryIcons.map(n => n.src), [
      './assets/book-icons/time-1988.svg', './assets/book-icons/secret-2009.svg',
    ]);
    $('manageLibrary').click();
    const search = descendants($('libraryDialog')).find(n=>n.type==='search');
    search.value='9781536210651'; search.oninput();
    assert.equal(descendants($('libraryDialog')).filter(n=>n.className==='catalog-row').length,1);
    clickAria($('libraryDialog'), "Ajouter Where's Waldo?, édition 2019, Anglais (États-Unis)");
    $('libraryDialog').close();
    assert.equal($('total').textContent,132);
    assert.ok(descendants($('sections')).some(n=>n.textContent==="Waldo's key"));
    clickAria($('sections'), 'Cocher Wenda');
    clickAria($('sections'), 'Cocher Waldo');
    assert.equal($('found').textContent,2);
    $('languageSelect').onchange({target:{value:'en'}});
    assert.equal($('pageTitle').textContent,'In town');
    assert.equal($('found').textContent,2);
    clickAria($('sections'), 'Uncheck Wenda');
    clickAria($('sections'), 'Uncheck Waldo');
    assert.equal($('found').textContent,0);
    $('manageLibrary').click();
    clickAria($('libraryDialog'), "Add Where's Wally?, edition 2007, English (UK)");
    $('libraryDialog').close();
    assert.equal($('found').textContent,0);
    clickAria($('sections'), 'Check Wally');
    assert.equal($('found').textContent,1);
    // Issue #56: use the actual guest application, preserving existing books.
    $('languageSelect').onchange({target:{value:'fr'}});
    $('manageLibrary').click();
    clickAria($('libraryDialog'), 'Ajouter Le Livre magique, édition 1997, Français');
    $('libraryDialog').close();
    $('mobileSelect').onchange({target:{value:'magic-page-11'}});
    assert.equal($('pageTitle').textContent, 'Les couloirs du temps');
    clickAria($('sections'), 'Cocher Charlie');
    assert.equal($('found').textContent, 1);
    $('accountButton').title = '';
    await import('../src/app.js?catalog-integration-magic-reload');
    await waitForOffline();
    assert.equal($('pageTitle').textContent, 'Les couloirs du temps');
    assert.equal($('found').textContent, 1);
    assert.deepEqual(JSON.parse(values.get('carnet-charlie-v1-expo-2006')), archived);
  } finally {
    for (const [k,v] of Object.entries(previous)) {
      if (v === undefined) delete globalThis[k]; else globalThis[k] = v;
    }
  }
});
