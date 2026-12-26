import { books } from './books.js?v=library2';
import { ownedBookIds } from './storage.js?v=library2';
import { GROUPS, tally, percentage } from './model.js?v=library2';
import { byId as $, element } from './dom.js?v=library2';

function progressBar(counts) {
  const bar = element('div', 'mini');
  const fill = element('i');
  fill.style.width = percentage(counts) + '%';
  bar.append(fill);
  return bar;
}

function renderBooks(collection, activeBook, actions) {
  $('brandBook').textContent = activeBook ? books[activeBook].title : 'Ma bibliothèque';
  $('bookNote').textContent = activeBook ? books[activeBook].note : '';
  $('bookList').replaceChildren();

  const owned = ownedBookIds(collection);
  for (const id of owned) {
    const book = books[id];
    const counts = tally(collection[id].pages.flatMap((page) => page.items));
    const selected = id === activeBook;
    const card = element('button', 'book-card' + (selected ? ' active' : ''));
    card.setAttribute('aria-pressed', String(selected));
    card.onclick = () => actions.switchBook(id);

    const icon = element('span', 'book-icon', book.symbol);
    icon.style.setProperty('--book-color', book.color);
    icon.setAttribute('aria-hidden', 'true');
    const info = element('div', 'book-info');
    info.append(element('b', '', book.short), element('small', '', counts.found + ' / ' + counts.total));
    info.append(progressBar(counts));
    card.append(icon, info);
    $('bookList').append(card);
  }
  return owned.length > 0;
}

function renderSummary(state) {
  const counts = tally(state.pages.flatMap((page) => page.items));
  const percent = percentage(counts);
  const completed = state.pages.filter((page) => {
    const count = tally(page.items);
    return count.total > 0 && count.found === count.total;
  }).length;

  $('found').textContent = counts.found;
  $('total').textContent = counts.total;
  $('globalbar').style.width = percent + '%';
  $('ring').style.setProperty('--pct', percent + '%');
  $('percent').textContent = percent + ' %';
  $('complete').textContent = completed + ' double' +
    (completed === 1 ? ' page terminée' : 's pages terminées') + ' sur ' + state.pages.length;
}

function renderPages(state, page, actions) {
  $('pages').replaceChildren();
  $('mobileSelect').replaceChildren();

  state.pages.forEach((entry, index) => {
    const counts = tally(entry.items);
    const completed = counts.total > 0 && counts.found === counts.total;
    const selected = entry.id === page.id;
    const card = element('button', 'page' + (selected ? ' active' : '') + (completed ? ' done' : ''));
    card.setAttribute('aria-current', selected ? 'true' : 'false');
    card.onclick = () => actions.selectPage(entry.id);
    card.append(element('div', 'num', completed ? '✓' : String(index + 1)));

    const info = element('div', 'detail');
    info.append(element('b', '', entry.title), element('small', '', counts.found + ' / ' + counts.total + ' trouvés'));
    info.append(progressBar(counts));
    card.append(info);
    $('pages').append(card);

    const option = element('option', '', entry.title + ' · ' + counts.found + '/' + counts.total);
    option.value = entry.id;
    $('mobileSelect').append(option);
  });
  $('mobileSelect').value = page.id;
}

function renderItem(item, actions) {
  const row = element('div', 'item' + (item.found === item.goal ? ' found' : ''));
  if (item.goal === 1) {
    const tick = element('button', 'tick');
    tick.setAttribute('aria-pressed', String(item.found === 1));
    tick.setAttribute('aria-label', (item.found ? 'Décocher ' : 'Cocher ') + item.name);
    tick.append(element('span', 'check', item.found ? '✓' : ''), element('span', 'item-name', item.name));
    tick.onclick = () => actions.setFound(item, 1 - item.found);
    row.append(tick);
  } else {
    const label = element('div', 'item-text');
    label.append(element('div', 'item-name', item.name),
      element('small', '', item.found === item.goal ? 'Terminé' : 'À trouver : ' + (item.goal - item.found)));

    const counter = element('div', 'count');
    const minus = element('button', '', '−');
    const plus = element('button', '', '+');
    minus.setAttribute('aria-label', 'Retirer une trouvaille de ' + item.name);
    plus.setAttribute('aria-label', 'Ajouter une trouvaille de ' + item.name);
    minus.disabled = item.found === 0;
    plus.disabled = item.found === item.goal;
    minus.onclick = () => actions.setFound(item, item.found - 1);
    plus.onclick = () => actions.setFound(item, item.found + 1);
    counter.append(minus, element('b', '', item.found + '/' + item.goal), plus);
    row.append(label, counter);
  }

  const menu = element('button', 'dots', '⋯');
  menu.setAttribute('aria-label', 'Modifier ' + item.name);
  menu.onclick = () => actions.editItem(item);
  row.append(menu);
  return row;
}

function renderDetails(state, page, actions) {
  const index = state.pages.indexOf(page);
  const counts = tally(page.items);
  $('pageIndex').textContent = 'Recherche ' + (index + 1) + ' sur ' + state.pages.length;
  $('pageTitle').textContent = page.title;
  $('pageCount').textContent = counts.found + ' / ' + counts.total + ' trouvés' +
    (counts.total && counts.found === counts.total ? ' · Terminée !' : '');
  $('pagebar').style.width = percentage(counts) + '%';
  $('hideFound').checked = state.hide;
  $('sections').replaceChildren();

  for (const group of Object.values(GROUPS)) {
    const items = page.items.filter((item) => item.group === group && (!state.hide || item.found < item.goal));
    $('sections').append(element('h3', 'section-title', group));
    const list = element('div', 'items');
    if (!items.length) {
      const allFound = state.hide && page.items.some((item) => item.group === group);
      list.append(element('div', 'empty', allFound ? 'Tout trouvé !' : 'Aucun élément ajouté.'));
    }
    for (const item of items) list.append(renderItem(item, actions));
    $('sections').append(list);
  }
  $('prev').disabled = index === 0;
  $('next').disabled = index === state.pages.length - 1;
}

export function render(collection, activeBook, state, page, actions) {
  const hasBooks = renderBooks(collection, activeBook, actions);
  $('emptyLibrary').hidden = hasBooks;
  $('bookContent').hidden = !activeBook;
  $('export').disabled = $('reset').disabled = !activeBook;
  if (!state || !page) return;
  renderSummary(state);
  renderPages(state, page, actions);
  renderDetails(state, page, actions);
}
