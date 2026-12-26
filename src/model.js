import { books, bookIds, characters, sceneTitles, accessories, hollywoodAccessories, originalExtras } from './books.js?v=library2';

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
  if (books[bookId].manual) {
    return { id: newId(), title: 'Double page ' + number, items: [] };
  }
  const extras = bookId === 'hollywood' ? ['Bobine de film'] :
    bookId === 'original' && number <= 12 ?
      [originalExtras[number - 1] || 'Équipement perdu de Charlie (à préciser)'] : [];
  const people = bookId === 'original' ? ['Charlie'] : characters;
  const objects = bookId === 'original' ? [] :
    bookId === 'hollywood' ? hollywoodAccessories : accessories;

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
