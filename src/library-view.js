import { t, phrase } from './i18n.js?v=catalog7';
import { books, bookIds } from './books.js?v=catalog7';
import { byId as $, button, element, bookIcon } from './dom.js?v=catalog7';

export function showLibrary(collection, onToggle, onClose) {
  const modal = $('libraryDialog');
  modal.replaceChildren(element('h2', '', t('Catalogue des livres')));
  modal.append(element('p', 'account-message', t('Choisis les éditions que tu possèdes. Retirer un livre ne supprime pas tes trouvailles.')));
  const search = element('input');
  search.type = 'search';
  search.placeholder = t('Titre, année ou ISBN');
  search.setAttribute('aria-label', t('Rechercher dans le catalogue'));
  const list = element('div', 'catalog-list');
  const render = () => {
    list.replaceChildren();
    const query = search.value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
    const found = bookIds.filter(id => {
      const { album, year, isbn } = books[id];
      return (album + ' ' + year + ' ' + isbn + ' français french').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(query);
    });
    for (const id of found) {
      const book = books[id], row = element('div', 'catalog-row');
      const info = element('div', 'catalog-info');
      info.append(element('b', '', book.album), element('small', '', phrase('Édition ', 'Edition ') + book.year + ' · ' + book.isbn + ' · ' + phrase('Français', 'French')));
      info.append(element('small', 'catalog-note', book.manual ? t('Recherches à saisir') : t('Recherches partielles à confirmer')));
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
