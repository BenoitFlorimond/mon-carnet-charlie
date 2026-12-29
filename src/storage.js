import { bookIds, legacyBookIds, retiredBookIds } from './books.js?v=notebook28';
import { createBook, isValidBook, migrateBook } from './model.js?v=notebook28';

// Keep these keys unchanged so previously saved scores remain available.
const STORAGE_KEY = 'carnet-charlie-v1';
const ACTIVE_BOOK_KEY = 'carnet-charlie-active-book';
export const keyFor = (id) => id === 'magic' ? STORAGE_KEY : STORAGE_KEY + '-' + id;

export function loadBook(bookId, storage) {
  let state;
  try {
    state = JSON.parse(storage.getItem(keyFor(bookId)));
  } catch {
    // Unavailable storage or an invalid local JSON document.
  }
  if (!isValidBook(state)) state = createBook(bookId);
  return migrateBook(state, bookId);
}

export function loadCollection(storage) {
  let activeBook = null;
  try {
    const saved = storage.getItem(ACTIVE_BOOK_KEY);
    if (bookIds.includes(saved)) activeBook = saved;
  } catch {
    // The application can still run when browser storage is disabled.
  }
  const collection = Object.fromEntries(bookIds.map((id) => [id, loadBook(id, storage)]));
  // Keep existing retired edition records out of the visible catalog, but
  // preserve them for backups and optional guest-to-account migration.
  for (const id of retiredBookIds) {
    try {
      const saved = JSON.parse(storage.getItem(keyFor(id)));
      if (isValidBook(saved)) collection[id] = saved;
    } catch {}
  }
  // Previously selected legacy title is a useful ownership hint even with zero scores.
  try {
    const saved = activeBook && JSON.parse(storage.getItem(keyFor(activeBook)));
    if (legacyBookIds.includes(activeBook) && isValidBook(saved) && typeof saved.owned !== 'boolean') {
      collection[activeBook].owned = true;
    }
  } catch {}
  return { activeBook: chooseActiveBook(collection, activeBook), collection };
}

export function saveBook(storage, bookId, state) {
  storage.setItem(keyFor(bookId), JSON.stringify(state));
  storage.setItem(ACTIVE_BOOK_KEY, bookId);
}

export function chooseActiveBook(collection, preferred) {
  return ownedBookIds(collection).includes(preferred) ? preferred : ownedBookIds(collection)[0] ?? null;
}

export function ownedBookIds(collection) {
  return bookIds.filter(id => collection[id]?.owned === true);
}

export function saveCollection(storage, activeBook, collection) {
  for (const id of bookIds) storage.setItem(keyFor(id), JSON.stringify(collection[id]));
  for (const id of retiredBookIds) {
    if (isValidBook(collection[id])) storage.setItem(keyFor(id), JSON.stringify(collection[id]));
  }
  storage.setItem(ACTIVE_BOOK_KEY, activeBook ?? '');
}
