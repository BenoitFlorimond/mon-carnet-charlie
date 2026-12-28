import { t, phrase } from './i18n.js?v=notebook11';
import { books, bookIds } from './books.js?v=notebook11';
import { byId as $, button, element, bookIcon } from './dom.js?v=notebook11';

const normalise = value => String(value).toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'").trim();

const COUNTRY_KEY = 'carnet-charlie-catalog-country';
const COUNTRIES = ['all', 'FR', 'GB', 'US'];
const validCountry = value => COUNTRIES.includes(value) ? value : 'all';

export function loadCatalogCountry(storage) {
  try { return validCountry((storage ?? globalThis.localStorage).getItem(COUNTRY_KEY)); }
  catch { return 'all'; }
}

export function saveCatalogCountry(value, storage) {
  const country = validCountry(value);
  try { (storage ?? globalThis.localStorage).setItem(COUNTRY_KEY, country); }
  catch { /* The filter still works when storage is unavailable. */ }
  return country;
}

export const editionCountry = book => book.language === 'en' ?
  (book.region === 'US' ? 'US' : 'GB') : 'FR';

export function editionLanguage(book) {
  if (book.language !== 'en') return phrase('Français', 'French');
  return book.region === 'US' ? phrase('Anglais (États-Unis)', 'English (US)') :
    phrase('Anglais (Royaume-Uni)', 'English (UK)');
}

export function catalogMatches(book, query) {
  const language = book.language === 'en' ?
    (book.region === 'US' ? 'anglais english états-unis us usa' : 'anglais english royaume-uni uk gb') :
    'français french fr france';
  const haystack = normalise([book.album, book.year, book.isbn, language].join(' '));
  return normalise(query).split(/\s+/).every(word => haystack.includes(word));
}

export function catalogGroups(country = 'all', query = '') {
  country = validCountry(country);
  const groups = new Map();
  for (const id of bookIds) {
    const book = books[id];
    const family = book.family ?? id;
    if (!groups.has(family)) groups.set(family, { family, allIds: [], ids: [] });
    const group = groups.get(family);
    group.allIds.push(id);
    if ((country === 'all' || editionCountry(book) === country) && catalogMatches(book, query)) group.ids.push(id);
  }
  const compare = (a, b) => books[a].year - books[b].year || a.localeCompare(b);
  for (const group of groups.values()) {
    group.allIds.sort(compare);
    group.ids.sort(compare);
  }
  return [...groups.values()].filter(group => group.ids.length)
    .sort((a, b) => compare(a.allIds[0], b.allIds[0]));
}

function editionCount(count) {
  return count + ' ' + (count === 1 ? phrase('édition', 'edition') : phrase('éditions', 'editions'));
}
function ownedCount(count) {
  return count + ' ' + (count === 1 ? phrase('possédée', 'owned') : phrase('possédées', 'owned'));
}

function groupTitle(group, country) {
  const regional = region => group.allIds.find(id => editionCountry(books[id]) === region);
  const preferred = country === 'all' ? phrase(regional('FR'), regional('GB')) : regional(country);
  return books[preferred ?? group.ids[0]].album;
}

export function showLibrary(collection, onToggle, onClose, onRequest) {
  const modal = $('libraryDialog');
  modal.replaceChildren(element('h2', '', t('Catalogue des livres')));
  modal.append(element('p', 'account-message catalog-intro', t('Choisis les éditions que tu possèdes. Retirer un livre ne supprime pas tes trouvailles.')));

  let country = loadCatalogCountry();
  const expanded = new Set();
  const search = element('input');
  search.type = 'search';
  search.placeholder = phrase('Titre, langue, année ou ISBN', 'Title, language, year or ISBN');
  search.setAttribute('aria-label', t('Rechercher dans le catalogue'));

  const filters = element('div', 'catalog-filters');
  filters.setAttribute('role', 'group');
  filters.setAttribute('aria-label', phrase('Filtrer par pays', 'Filter by country'));
  const countryButtons = new Map();
  const options = [
    ['FR', 'Charlie', 'France', 'France'],
    ['GB', 'Wally', 'Royaume-Uni', 'United Kingdom'],
    ['US', 'Waldo', 'États-Unis', 'United States'],
  ];
  for (const [region, name, fr, en] of options) {
    const control = element('button', 'catalog-country country-' + region.toLowerCase());
    control.type = 'button';
    control.append(element('b', '', name), element('small', '', phrase(fr, en)));
    control.onclick = () => selectCountry(region);
    filters.append(control);
    countryButtons.set(region, control);
  }
  const summary = element('div', 'catalog-results');
  const count = element('span', 'catalog-count');
  count.setAttribute('aria-live', 'polite');
  const all = element('button', 'catalog-all', phrase('Tous les pays', 'All countries'));
  all.type = 'button';
  all.onclick = () => selectCountry('all');
  summary.append(count, all);
  countryButtons.set('all', all);

  const list = element('div', 'catalog-list');

  function selectCountry(region) {
    country = saveCatalogCountry(region);
    render();
  }

  function render() {
    for (const [region, control] of countryButtons) {
      control.setAttribute('aria-pressed', String(region === country));
    }
    const groups = catalogGroups(country, search.value);
    const total = groups.reduce((sum, group) => sum + group.ids.length, 0);
    count.textContent = editionCount(total) + ' · ' + groups.length + ' ' +
      (groups.length === 1 ? phrase('album', 'album') : phrase('albums', 'albums'));
    list.replaceChildren();
    const searching = Boolean(search.value.trim());
    for (const group of groups) {
      const details = element('details', 'catalog-group');
      const heading = element('summary', 'catalog-group-heading');
      const thumbnail = element('span', 'catalog-album-icon');
      thumbnail.append(bookIcon(books[group.allIds[0]]));
      const info = element('span', 'catalog-group-info');
      const stats = element('small', 'catalog-group-count');
      info.append(element('b', '', groupTitle(group, country)), stats);
      const arrow = element('span', 'catalog-chevron');
      arrow.setAttribute('aria-hidden', 'true');
      heading.append(thumbnail, info, arrow);
      const rows = element('div', 'catalog-editions');
      const updateStats = () => {
        const owned = group.ids.filter(id => collection[id]?.owned).length;
        stats.textContent = editionCount(group.ids.length) + ' · ' + ownedCount(owned);
      };
      for (const id of group.ids) {
        const book = books[id], row = element('div', 'catalog-row');
        const info = element('div', 'catalog-info');
        info.append(element('b', '', phrase('Édition ', 'Edition ') + book.year),
          element('small', '', editionLanguage(book) + ' · ' + book.isbn));
        const note = element('small', 'catalog-note', book.manual ? t('Recherches à saisir') :
          book.language === 'en' ? phrase('Recherches récurrentes · à compléter selon ton exemplaire', 'Recurring searches · complete from your copy') : t('Recherches partielles à confirmer'));
        info.append(note);
        const actions = element('div', 'catalog-edition-actions');
        const ownedLabel = element('span', 'catalog-owned', phrase('✓ Possédé', '✓ Owned'));
        const toggle = button('', '', () => {
          onToggle(id);
          updateOwnership();
          updateStats();
        });
        const updateOwnership = () => {
          const owned = Boolean(collection[id]?.owned);
          ownedLabel.hidden = !owned;
          toggle.textContent = owned ? t('Retirer') : t('+ Ajouter');
          toggle.className = 'btn' + (owned ? '' : ' primary');
          toggle.setAttribute('aria-label', phrase(owned ? 'Retirer ' : 'Ajouter ', owned ? 'Remove ' : 'Add ') +
            book.album + phrase(', édition ', ', edition ') + book.year + ', ' + editionLanguage(book));
        };
        updateOwnership();
        actions.append(ownedLabel, toggle);
        row.append(info, actions);
        rows.append(row);
      }
      updateStats();
      details.append(heading, rows);
      details.open = searching || expanded.has(group.family);
      // Preserve manually expanded albums across country changes and searches.
      heading.onclick = () => {
        if (!searching) {
          if (details.open) expanded.delete(group.family);
          else expanded.add(group.family);
        }
      };
      list.append(details);
    }
    if (!groups.length) list.append(element('p', 'empty', t('Aucun livre correspondant.')));
    list.scrollTop = 0;
  }

  search.oninput = render;
  modal.append(search, filters, summary, list);
  if (onRequest) modal.append(button(phrase('Demander un livre ou une édition', 'Request a book or edition'), '', () => { modal.close(); onRequest(); }));
  modal.append(button(t('Terminé'), 'primary catalog-close', () => modal.close()));
  modal.onclose = onClose;
  render();
  modal.showModal();
}
