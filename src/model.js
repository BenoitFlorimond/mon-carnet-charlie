import { books, bookIds, characters, sceneTitles, accessories, hollywoodAccessories, originalExtras } from './books.js?v=catalog8';

// Group labels are persisted in existing backups; preserve their French values.
export const GROUPS = Object.freeze({ characters: 'Personnages', objects: 'Objets et autres défis' });
const aliases = [
  ['cle', 'cle de charlie'],
  ['appareil photo', 'appareil photo de felicie', 'camera'],
  ['jumelles', 'jumelles de pouah'],
  ['parchemin', 'parchemin de blanchebarbe', 'rouleau'],
  ['os', 'os de ouaf'],
];

export const newId = () => globalThis.crypto?.randomUUID?.() ||
  Date.now().toString(36) + Math.random().toString(36).slice(2);
const normalize = (value) => value.toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').trim();

export function createItem(name, group = GROUPS.objects) {
  return { id: newId(), name, goal: 1, found: 0, group };
}

export function createPage(number, bookId = 'magic') {
  const book = books[bookId];
  if (book.manual || !book.scenes[number - 1]) {
    return { id: newId(), title: 'Double page ' + number, items: [] };
  }
  if (book.language === 'en') {
    // The protagonist is confirmed for each main scene. Extra challenges
    // are intentionally not guessed for a particular ISBN.
    const extra = book.targets === 'english-scroll' ? ['Parchemin de Blanchebarbe'] :
      book.targets === 'english-paper' ? ['Feuille du carnet secret'] : [];
    return {
      id: newId(), title: book.scenes[number - 1],
      items: [createItem(book.protagonist, GROUPS.characters), ...extra.map(name => createItem(name))],
    };
  }
  const original = bookId === 'original' || book.targets === 'revised-original';
  const hollywood = bookId === 'hollywood' || book.targets === 'revised-hollywood';
  const extras = hollywood ? ['Bobine de film'] : original ?
    [originalExtras[number - 1] || 'Équipement perdu de Charlie (à préciser)'] : [];
  const people = ['original-time', 'original-fantastic'].includes(book.targets) ||
    bookId === 'original' ? ['Charlie'] : characters;
  const objects = bookId === 'original' || book.targets === 'original-time' ? [] :
    book.targets === 'original-fantastic' ? ['Parchemin de Blanchebarbe'] :
    bookId === 'hollywood' ? hollywoodAccessories :
    book.targets === 'paper' ? ['Feuille du carnet secret'] : accessories;

  return {
    id: newId(),
    title: books[bookId].scenes[number - 1] || 'Double page ' + number,
    items: [
      ...people.map((name) => createItem(name, GROUPS.characters)),
      ...[...objects, ...extras].map((name) => createItem(name)),
    ],
  };
}

export function createBook(bookId = 'magic') {
  return {
    pages: books[bookId].scenes.map((_, index) => {
      const page = createPage(index + 1, bookId);
      // Stable IDs for untouched templates across devices and catalog upgrades.
      page.id = bookId + '-page-' + (index + 1);
      page.items.forEach((item, i) => { item.id = page.id + '-item-' + (i + 1); });
      return page;
    }),
    owned: false,
    selected: null,
    hide: false,
    editionVersion: 2,
    catalogVersion: 3,
    ...(bookId === 'original' ? { originalEdition: 1987 } :
      bookId === 'hollywood' ? { hollywoodEdition: 1993 } : {}),
  };
}

function migrateMagic(state) {
  if (state.editionVersion === 2) return;
  for (const [index, page] of state.pages.entries()) {
    const match = /^Double page (\d+)$/.exec(page.title);
    if (match && sceneTitles[Number(match[1]) - 1]) {
      page.title = sceneTitles[Number(match[1]) - 1];
    }
    if (!sceneTitles.includes(page.title) && !match && index >= 12) continue;
    accessories.forEach((name, i) => {
      if (!page.items.some((item) => aliases[i].includes(normalize(item.name)))) {
        page.items.push(createItem(name));
      }
    });
  }
  state.editionVersion = 2;
}

function archiveExcludedItems(state, excludedNames) {
  const excluded = new Set(excludedNames.map(normalize));
  for (const page of state.pages) {
    const removed = page.items.filter((item) => excluded.has(normalize(item.name)));
    if (removed.length) {
      // Preserve the removed records in backups, but exclude them from scores.
      const archive = Array.isArray(page.archivedEditionItems) ? page.archivedEditionItems : [];
      page.archivedEditionItems = [...archive, ...removed];
      page.items = page.items.filter((item) => !excluded.has(normalize(item.name)));
    }
  }
}

export function hasBookProgress(state, bookId) {
  const fingerprint = value => JSON.stringify(value.pages.map(page =>
    [page.title, page.items.map(({name, group, goal, found}) => [name, group, goal, found])]));
  return fingerprint(state) !== fingerprint(createBook(bookId));
}

// Update only untouched generated starter content. Saved discoveries, edits,
// removed pages and custom IDs cannot safely be reinterpreted as new targets.
function migrateCatalog(state, bookId) {
  if (state.catalogVersion === 3) return;
  const previousManual = ['original-1998', 'time-1988', 'time-1998', 'fantastic-1989',
    'fantastic-1998', 'hollywood-1998', 'secret-2009'];
  const oldStarter = state.pages.length === 1 && state.pages[0].id === bookId + '-page-1' &&
    state.pages[0].title === 'Double page 1' && state.pages[0].items.length === 0;
  if (previousManual.includes(bookId) && oldStarter) {
    state.pages = createBook(bookId).pages;
  }
  if (bookId === 'original') {
    // Pages 5/6 had unverified assignments. Preserve any recorded find.
    const oldNames = { 5: 'Sac de couchage de Charlie', 6: 'Pelle de Charlie' };
    for (const n of [5, 6]) {
      const expectedId = bookId + '-page-' + n;
      const page = state.pages.find(p => p.id === expectedId && p.title === books[bookId].scenes[n - 1]);
      const item = page?.items.find(i => i.id === expectedId + '-item-2');
      if (item?.name === oldNames[n] && item.group === GROUPS.objects && item.goal === 1 && item.found === 0) {
        item.name = 'Équipement perdu de Charlie (à préciser)';
      }
    }
  }
  state.catalogVersion = 3;
}

export function migrateBook(state, bookId) {
  if (bookId === 'magic') migrateMagic(state);
  if (bookId === 'original' && state.originalEdition !== 1987) {
    archiveExcludedItems(state, [...characters.slice(1), ...accessories]);
    state.originalEdition = 1987;
  }
  if (bookId === 'hollywood' && state.hollywoodEdition !== 1993) {
    archiveExcludedItems(state, ['Appareil photo de Félicie', 'Jumelles de Pouah']);
    state.hollywoodEdition = 1993;
  }
  migrateCatalog(state, bookId);
  if (!state.pages.some((page) => page.id === state.selected)) {
    state.selected = state.pages[0].id;
  }
  state.hide = Boolean(state.hide);
  if (typeof state.owned !== 'boolean') state.owned = hasBookProgress(state, bookId);
  return state;
}

export function isValidBook(state) {
  if (!state || !Array.isArray(state.pages) || !state.pages.length || state.pages.length > 500) return false;
  const pageIds = new Set();
  return state.pages.every((page) => {
    if (!page || typeof page.id !== 'string' || typeof page.title !== 'string' ||
      pageIds.has(page.id) || !Array.isArray(page.items)) return false;
    pageIds.add(page.id);
    const itemIds = new Set();
    return page.items.every((item) => {
      if (!item || typeof item.id !== 'string' || itemIds.has(item.id) ||
        typeof item.name !== 'string' || !Number.isInteger(item.goal) ||
        item.goal < 1 || item.goal > 999 || !Number.isInteger(item.found) ||
        item.found < 0 || item.found > item.goal ||
        !Object.values(GROUPS).includes(item.group)) return false;
      itemIds.add(item.id);
      return true;
    });
  });
}

export function parseBackup(text) {
  const state = JSON.parse(text);
  if (!isValidBook(state)) throw new Error('Invalid backup');
  const bookId = state.bookId === undefined ? 'magic' : state.bookId;
  if (!bookIds.includes(bookId)) throw new Error('Unknown book');
  return { bookId, state: migrateBook(state, bookId) };
}

export const tally = (items) => items.reduce(
  (counts, item) => ({ found: counts.found + item.found, total: counts.total + item.goal }),
  { found: 0, total: 0 },
);
export const percentage = ({ found, total }) => total ? Math.round(found / total * 100) : 0;
