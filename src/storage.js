import { bookIds } from './books.js';
import { createBook, isValidBook, migrateBook } from './model.js';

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
  let activeBook = 'magic';
  try {
    const saved = storage.getItem(ACTIVE_BOOK_KEY);
    if (bookIds.includes(saved)) activeBook = saved;
  } catch {
    // The application can still run when browser storage is disabled.
  }
  const collection = Object.fromEntries(bookIds.map((id) => [id, loadBook(id, storage)]));
  return { activeBook, collection };
}

export function saveBook(storage, bookId, state) {
  storage.setItem(keyFor(bookId), JSON.stringify(state));
  storage.setItem(ACTIVE_BOOK_KEY, bookId);
}
