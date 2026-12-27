import { books } from './books.js?v=catalog8';
import { createBook } from './model.js?v=catalog8';
import { phrase, templateLabel } from './i18n.js?v=catalog8';

// Match the immutable book/page/item IDs, then confirm the current label is
// unchanged from its template. Translation is a display concern only.
const defaults = new Map();
function original(bookId, page) {
  if (!defaults.has(bookId)) defaults.set(bookId, createBook(bookId).pages);
  return defaults.get(bookId).find(entry => entry.id === page.id);
}
export function pageLabel(bookId, page) {
  if (original(bookId, page)?.title !== page.title) return page.title;
  const label = templateLabel(page.title);
  return books[bookId].region === 'US' ? label.replace(/\bWallys\b/g, 'Waldos').replace(/\bWally\b/g, 'Waldo') : label;
}
export function itemLabel(bookId, page, item) {
  const initial = original(bookId, page)?.items.find(entry => entry.id === item.id);
  if (initial?.name !== item.name || initial.group !== item.group) return item.name;
  // Proper names identify the physical version, even in a French interface.
  const book = books[bookId];
  if (book.language === 'en' && item.name === book.protagonist) return item.name;
  return templateLabel(item.name);
}
export function bookTitle(bookId) {
  const book = books[bookId];
  return phrase(book.title, book.album + ' — Edition ' + book.year);
}
