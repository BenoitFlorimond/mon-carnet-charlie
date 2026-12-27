import { t, phrase } from './i18n.js?v=catalog8';
import { books, bookIds } from './books.js?v=catalog8';
import { byId as $, button, element, bookIcon } from './dom.js?v=catalog8';

const normalise = value => String(value).toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'").trim();

export function editionLanguage(book) {
  if (book.language !== 'en') return phrase('Français', 'French');
  return book.region === 'US' ? phrase('Anglais (États-Unis)', 'English (US)') :
    phrase('Anglais (Royaume-Uni)', 'English (UK)');
}
export function catalogMatches(book, query) {
  const language = book.language === 'en' ?
    (book.region === 'US' ? 'anglais english états-unis us usa' : 'anglais english royaume-uni uk gb') :
    'français french fr';
  const haystack = normalise([book.album, book.year, book.isbn, language].join(' '));
  return normalise(query).split(/\s+/).every(word => haystack.includes(word));
}

export function showLibrary(collection, onToggle, onClose) {
  const modal = $('libraryDialog');
  modal.replaceChildren(element('h2', '', t('Catalogue des livres')));
  modal.append(element('p', 'account-message', t('Choisis les éditions que tu possèdes. Retirer un livre ne supprime pas tes trouvailles.')));
  const search = element('input');
  search.type = 'search';
  search.placeholder = phrase('Titre, langue, année ou ISBN', 'Title, language, year or ISBN');
  search.setAttribute('aria-label', t('Rechercher dans le catalogue'));
  const list = element('div', 'catalog-list');
  const render = () => {
    list.replaceChildren();
    const found = bookIds.filter(id => catalogMatches(books[id], search.value));
    for (const id of found) {
      const book = books[id], row = element('div', 'catalog-row');
      const info = element('div', 'catalog-info');
      info.append(element('b', '', book.album), element('small', '', phrase('Édition ', 'Edition ') + book.year + ' · ' + book.isbn + ' · ' + editionLanguage(book)));
      info.append(element('small', 'catalog-note', book.manual ? t('Recherches à saisir') :
        book.language === 'en' ? phrase('Recherches de base uniquement · complète selon ton exemplaire', 'Core searches only · complete from your copy') : t('Recherches partielles à confirmer')));
      const toggle = button(collection[id].owned ? t('Retirer') : t('+ Ajouter'), collection[id].owned ? '' : 'primary', () => {
        onToggle(id);
        render();
      });
      toggle.setAttribute('aria-label', phrase(collection[id].owned ? 'Retirer ' : 'Ajouter ', collection[id].owned ? 'Remove ' : 'Add ') + book.album + phrase(', édition ', ', edition ') + book.year);
      row.append(bookIcon(book), info, toggle);
      list.append(row);
    }
    if (!found.length) list.append(element('p', 'empty', t('Aucun livre correspondant.')));
  };
  search.oninput = render;
  modal.append(search, list, button(t('Terminé'), 'primary catalog-close', () => modal.close()));
  modal.onclose = onClose;
  render();
  modal.showModal();
}
