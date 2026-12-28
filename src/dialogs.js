import { t, phrase } from './i18n.js?v=notebook11';
import { pageLabel, itemLabel } from './catalog-labels.js?v=notebook11';
import { createItem, createPage } from './model.js?v=notebook11';
import { dialog, button, element, field } from './dom.js?v=notebook11';

export function showItemDialog(bookId, page, item, onChange, notify) {
  const modal = dialog(item ? t('Modifier la recherche') : t('Nouvelle recherche'));
  const displayedName = item ? itemLabel(bookId, page, item) : '';
  const name = field(modal, t('Élément à trouver'), 'text', displayedName, t('Ex. une clé'));
  const goal = field(modal, t('Nombre à trouver'), 'number', item?.goal || 1);
  goal.min = 1;
  goal.max = 999;
  const actions = element('div', 'actions');

  if (item) actions.append(button(t('Supprimer'), 'danger', () => {
    if (!confirm(t('Supprimer cet élément et sa progression ?'))) return;
    page.items = page.items.filter((entry) => entry.id !== item.id);
    modal.close();
    onChange();
  }));
  actions.append(button(t('Annuler'), '', () => modal.close()), button(t('Enregistrer'), 'primary', () => {
    const value = name.value.trim();
    const target = Number(goal.value);
    if (!value || !Number.isInteger(target) || target < 1 || target > 999) {
      notify(t('Indique un nom et un nombre entre 1 et 999.'));
      return;
    }
    if (item) {
      if (value !== displayedName) item.name = value;
      item.goal = target;
      item.found = Math.min(item.found, target);
    } else {
      page.items.push({ ...createItem(value), goal: target });
    }
    modal.close();
    onChange();
  }));
  modal.append(actions);
  modal.showModal();
  name.focus();
}

export function showPageDialog(state, page, activeBook, add, onChange) {
  const modal = dialog(add ? t('Ajouter une double page') : t('Modifier la double page'));
  const displayedTitle = add ? phrase('Double page ', 'Spread ') + (state.pages.length + 1) : pageLabel(activeBook, page);
  const name = field(modal, t('Nom de la double page'), 'text', displayedTitle);
  const actions = element('div', 'actions');

  if (!add && state.pages.length > 1) actions.append(button(t('Supprimer'), 'danger', () => {
    if (!confirm(t('Supprimer cette double page et ses trouvailles ?'))) return;
    const index = state.pages.indexOf(page);
    state.pages.splice(index, 1);
    state.selected = state.pages[Math.min(index, state.pages.length - 1)].id;
    modal.close();
    onChange();
  }));
  actions.append(button(t('Annuler'), '', () => modal.close()), button(t('Enregistrer'), 'primary', () => {
    if (!name.value.trim()) return;
    if (add) {
      const newPage = createPage(state.pages.length + 1, activeBook);
      newPage.title = name.value.trim();
      state.pages.push(newPage);
      state.selected = newPage.id;
    } else {
      if (name.value.trim() !== displayedTitle) page.title = name.value.trim();
    }
    modal.close();
    onChange();
  }));
  modal.append(actions);
  modal.showModal();
  name.focus();
}
