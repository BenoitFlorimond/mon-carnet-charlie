import { books } from './books.js?v=catalog7';
import { createBook } from './model.js?v=catalog7';
import { phrase, templateLabel } from './i18n.js?v=catalog7';

// Match the immutable book/page/item IDs, then confirm the current label is
// unchanged from its template. Translation is a display concern only.
const defaults = new Map();
function original(bookId, page) {
  if (!defaults.has(bookId)) defaults.set(bookId, createBook(bookId).pages);
  return defaults.get(bookId).find(entry => entry.id === page.id);
}
export function pageLabel(bookId, page) {
  return original(bookId, page)?.title === page.title ? templateLabel(page.title) : page.title;
}
export function itemLabel(bookId, page, item) {
  const initial = original(bookId, page)?.items.find(entry => entry.id === item.id);
  return initial?.name === item.name && initial.group === item.group ? templateLabel(item.name) : item.name;
}
export function bookTitle(bookId) {
  const book = books[bookId];
  return phrase(book.title, book.album + ' — Edition ' + book.year);
}
