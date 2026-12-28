import { t, phrase } from './i18n.js?v=notebook11';
import { pageLabel, itemLabel, bookTitle } from './catalog-labels.js?v=notebook11';
import { books } from './books.js?v=notebook11';
import { ownedBookIds } from './storage.js?v=notebook11';
import { GROUPS, tally, percentage } from './model.js?v=notebook11';
import { byId as $, element, bookIcon } from './dom.js?v=notebook11';
import { objectIconIndex } from './object-icons.js?v=notebook11';
import { isSpreadComplete, rewardSummary } from './rewards.js?v=notebook14';
import { rewardEmblem } from './reward-art.js?v=notebook16';

function progressBar(counts) {
  const bar = element('div', 'mini');
  const fill = element('i');
  fill.style.width = percentage(counts) + '%';
  bar.append(fill);
  return bar;
}

function renderBooks(collection, activeBook, actions) {
  $('brandBook').textContent = activeBook ? bookTitle(activeBook) : t('Ma bibliothèque');
  const lists = [$('bookList'), $('drawerBookList')];
  for (const list of lists) list.replaceChildren();

  const owned = ownedBookIds(collection);
  $('mobileBookPicker').hidden = !owned.length;
  $('mobileBookTitle').textContent = owned.includes(activeBook) ? bookTitle(activeBook) : t('Ma bibliothèque');
  $('mobileBookIcon').replaceChildren();
  if (owned.includes(activeBook)) $('mobileBookIcon').append(bookIcon(books[activeBook]));

  // Both desktop and mobile navigation share the same strict ownership filter.
  for (const id of owned) {
    const book = books[id];
    const counts = tally(collection[id].pages.flatMap((page) => page.items));
    const selected = id === activeBook;
    const rewards = rewardSummary(collection[id]);
    for (const list of lists) {
      const card = element('button', 'book-card' + (selected ? ' active' : ''));
      card.type = 'button';
      card.setAttribute('data-book-id', id);
      card.setAttribute('aria-pressed', String(selected));
      card.setAttribute('aria-label', bookTitle(id) + ' · ' + counts.found + '/' + counts.total + ' · ' + phrase(rewards.stars + ' étoiles', rewards.stars + ' stars') + (rewards.trophy ? phrase(' · Trophée gagné', ' · Trophy earned') : rewards.medal ? phrase(' · Médaille gagnée', ' · Medal earned') : ''));
      card.title = bookTitle(id);
      card.onclick = () => {
        actions.switchBook(id);
        if (list === lists[1]) actions.closeLibraryDrawer();
      };

      const info = element('div', 'book-info');
      info.append(element('b', '', phrase(book.short, book.album + ' (' + book.year + ')')), element('small', '', counts.found + ' / ' + counts.total));
      info.append(progressBar(counts));
      if (rewards.stars) {
        const marker = element('span', 'book-rewards', '⭐ ' + rewards.stars + '/' + rewards.total + (rewards.medal ? '  🏅' : '') + (rewards.trophy ? '  🏆' : ''));
        marker.setAttribute('aria-hidden', 'true');
        info.append(marker);
      }
      card.append(bookIcon(book), info);
      list.append(card);
    }
  }
  return owned.length > 0;
}

function renderSummary(state) {
  const counts = tally(state.pages.flatMap((page) => page.items));
  const percent = percentage(counts);
  const rewards = rewardSummary(state);
  const completed = rewards.stars;

  $('found').textContent = counts.found;
  $('total').textContent = counts.total;
  $('globalbar').style.width = percent + '%';
  $('ring').style.setProperty('--pct', percent + '%');
  $('percent').textContent = percent + ' %';
  renderRewards(rewards, state.pages);
  $('complete').textContent = phrase(completed + (completed === 1 ? ' recherche terminée' : ' recherches terminées') + ' sur ' + state.pages.length, completed + (completed === 1 ? ' search completed' : ' searches completed') + ' of ' + state.pages.length);
}

function renderRewards(rewards, pages) {
  const shelf = $('rewardShelf');
  shelf.replaceChildren();
  shelf.setAttribute('role', 'group');
  shelf.setAttribute('aria-label', phrase('Mes récompenses', 'My rewards'));

  const collection = element('div', 'reward-tile star-collection' + (rewards.stars ? ' earned' : ' locked'));
  const info = element('div', 'reward-info star-heading');
  info.append(element('b', '', phrase('Mes étoiles', 'My stars')), element('small', 'star-total', rewards.stars + ' / ' + rewards.total));
  const trail = element('div', 'star-trail');
  trail.setAttribute('aria-hidden', 'true');
  // Show the actual spread states, in book order, without overloading long custom books.
  const visible = pages.slice(0, 24);
  for (const page of visible) {
    const star = element('span', 'star-sticker' + (isSpreadComplete(page) ? ' collected' : ''));
    trail.append(star);
  }
  if (pages.length > visible.length) trail.append(element('small', 'star-overflow', '+' + (pages.length - visible.length)));
  collection.append(info, trail);
  shelf.append(collection);

  const tiles = [
    ['medal', phrase('Médaille', 'Medal'), rewards.medal ? phrase('Gagnée !', 'Earned!') : phrase(rewards.halfway + ' pages', rewards.halfway + ' spreads'), rewards.medal],
    ['trophy', phrase('Trophée', 'Trophy'), rewards.trophy ? phrase('Gagné !', 'Earned!') : phrase('Livre entier', 'Full book'), rewards.trophy],
  ];
  for (const [kind, title, detail, earned] of tiles) {
    const tile = element('div', 'reward-tile badge-tile ' + kind + '-tile' + (earned ? ' earned' : ' locked'));
    const info = element('div', 'reward-info');
    info.append(element('b', '', title), element('small', '', detail));
    tile.append(rewardEmblem(kind), info);
    shelf.append(tile);
  }
}

function renderPages(bookId, state, page, actions) {
  $('pages').replaceChildren();
  $('mobileSelect').replaceChildren();

  state.pages.forEach((entry, index) => {
    const counts = tally(entry.items);
    const completed = isSpreadComplete(entry);
    const selected = entry.id === page.id;
    const card = element('button', 'page' + (selected ? ' active' : '') + (completed ? ' done' : ''));
    card.setAttribute('aria-current', selected ? 'true' : 'false');
    card.onclick = () => actions.selectPage(entry.id);
    card.append(element('div', 'num', completed ? '★' : String(index + 1)));

    const info = element('div', 'detail');
    info.append(element('b', '', pageLabel(bookId, entry)), element('small', '', counts.found + ' / ' + counts.total + ' ' + t('trouvés')));
    info.append(progressBar(counts));
    card.append(info);
    $('pages').append(card);

    const option = element('option', '', (completed ? '★ ' : '') + (index + 1) + ' · ' + pageLabel(bookId, entry) + ' · ' + counts.found + '/' + counts.total);
    option.value = entry.id;
    $('mobileSelect').append(option);
  });
  $('mobileSelect').value = page.id;
}

function renderItem(bookId, page, item, actions) {
  const name = itemLabel(bookId, page, item);
  const row = element('div', 'item' + (item.found === item.goal ? ' found' : ''));
  row.setAttribute('data-item-id', item.id);
  const iconIndex = item.group === GROUPS.objects ? objectIconIndex(item.name) : null;
  const illustration = () => {
    const icon = element('span', 'object-illustration object-' + iconIndex);
    icon.setAttribute('aria-hidden', 'true');
    return icon;
  };
  if (item.goal === 1) {
    const tick = element('button', 'tick');
    tick.setAttribute('aria-pressed', String(item.found === 1));
    tick.setAttribute('aria-label', phrase(item.found ? 'Décocher ' : 'Cocher ', item.found ? 'Uncheck ' : 'Check ') + name);
    if (iconIndex !== null) tick.append(illustration());
    tick.append(element('span', 'item-name', name), element('span', 'check', item.found ? '✓' : ''));
    tick.onclick = () => actions.setFound(item, 1 - item.found);
    row.append(tick);
  } else {
    const label = element('div', 'item-text');
    label.append(element('div', 'item-name', name),
      element('small', '', item.found === item.goal ? t('Terminé') : phrase('À trouver : ', 'Left to find: ') + (item.goal - item.found)));

    const counter = element('div', 'count');
    const minus = element('button', '', '−');
    const plus = element('button', '', '+');
    minus.setAttribute('aria-label', phrase('Retirer une trouvaille de ', 'Remove a find from ') + name);
    plus.setAttribute('aria-label', phrase('Ajouter une trouvaille de ', 'Add a find to ') + name);
    minus.disabled = item.found === 0;
    plus.disabled = item.found === item.goal;
    minus.onclick = () => actions.setFound(item, item.found - 1);
    plus.onclick = () => actions.setFound(item, item.found + 1);
    counter.append(minus, element('b', '', item.found + '/' + item.goal), plus);
    if (iconIndex !== null) row.append(illustration());
    row.append(label, counter);
  }

  if (actions.editingBook) {
    const menu = element('button', 'dots', '⋯');
    menu.setAttribute('aria-label', phrase('Modifier ', 'Edit ') + name);
    menu.onclick = () => actions.editItem(item);
    row.append(menu);
  }
  return row;
}

function renderDetails(bookId, state, page, actions) {
  const index = state.pages.indexOf(page);
  const counts = tally(page.items);
  $('pageIndex').textContent = phrase('Recherche ' + (index + 1) + ' sur ' + state.pages.length, 'Search ' + (index + 1) + ' of ' + state.pages.length);
  $('pageTitle').textContent = pageLabel(bookId, page);
  $('pageCount').textContent = counts.found + ' / ' + counts.total + ' ' + t('trouvés') +
    (isSpreadComplete(page) ? phrase(' · ★ Étoile gagnée !', ' · ★ Star earned!') : '');
  $('pagebar').style.width = percentage(counts) + '%';
  const filterFound = state.hide && !actions.editingBook;
  $('hideFound').checked = filterFound;
  $('sections').replaceChildren();

  for (const group of Object.values(GROUPS)) {
    const items = page.items.filter((item) => item.group === group && (!filterFound || item.found < item.goal));
    const groupPanel = element('section', 'target-group');
    groupPanel.append(element('h3', 'section-title', t(group)));
    const list = element('div', 'items');
    if (!items.length) {
      const allFound = filterFound && page.items.some((item) => item.group === group);
      list.append(element('div', 'empty', allFound ? t('Tout trouvé !') : t('Aucun élément ajouté.')));
    }
    for (const item of items) list.append(renderItem(bookId, page, item, actions));
    groupPanel.append(list);
    $('sections').append(groupPanel);
  }
  $('prev').disabled = index === 0;
  $('next').disabled = $('mobileNext').disabled = index === state.pages.length - 1;
  $('mobilePrev').disabled = index === 0;
}

export function render(collection, activeBook, state, page, actions) {
  const hasBooks = renderBooks(collection, activeBook, actions);
  $('emptyLibrary').hidden = hasBooks;
  $('bookContent').hidden = !activeBook;
  $('export').disabled = $('reset').disabled = !activeBook;
  const editing = Boolean(activeBook && state && page && actions.editingBook);
  const editMode = $('editBookMode');
  editMode.disabled = !activeBook;
  editMode.setAttribute('aria-pressed', String(editing));
  editMode.textContent = editing ? phrase('Quitter la modification', 'Exit editing') : phrase('Modifier le livre', 'Edit book');
  $('editModeLabel').textContent = phrase('Modification du livre', 'Editing book');
  $('editModeDone').textContent = phrase('Terminer', 'Done');
  for (const id of ['editModeBar','pageEditActions','addPage','mobileAddPage','editPage','addItem']) $(id).hidden = !editing;
  $('hideFoundFilter').hidden = editing;
  $('hideFound').disabled = editing;
  if (!state || !page) return;
  renderSummary(state);
  renderPages(activeBook, state, page, actions);
  renderDetails(activeBook, state, page, actions);
}
