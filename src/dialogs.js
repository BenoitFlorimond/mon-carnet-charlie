import { createItem, createPage } from './model.js?v=catalog4';
import { dialog, button, element, field } from './dom.js?v=catalog4';

export function showItemDialog(page, item, onChange, notify) {
  const modal = dialog(item ? 'Modifier la recherche' : 'Nouvelle recherche');
  const name = field(modal, 'Élément à trouver', 'text', item?.name || '', 'Ex. une clé');
  const goal = field(modal, 'Nombre à trouver', 'number', item?.goal || 1);
  goal.min = 1;
  goal.max = 999;
  const actions = element('div', 'actions');

  if (item) actions.append(button('Supprimer', 'danger', () => {
    if (!confirm('Supprimer cet élément et sa progression ?')) return;
    page.items = page.items.filter((entry) => entry.id !== item.id);
    modal.close();
    onChange();
  }));
  actions.append(button('Annuler', '', () => modal.close()), button('Enregistrer', 'primary', () => {
    const value = name.value.trim();
    const target = Number(goal.value);
    if (!value || !Number.isInteger(target) || target < 1 || target > 999) {
      notify('Indique un nom et un nombre entre 1 et 999.');
      return;
    }
    if (item) {
      item.name = value;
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
  const modal = dialog(add ? 'Ajouter une double page' : 'Modifier la double page');
  const name = field(modal, 'Nom de la double page', 'text',
    add ? 'Double page ' + (state.pages.length + 1) : page.title);
  const actions = element('div', 'actions');

  if (!add && state.pages.length > 1) actions.append(button('Supprimer', 'danger', () => {
    if (!confirm('Supprimer cette double page et ses trouvailles ?')) return;
    const index = state.pages.indexOf(page);
    state.pages.splice(index, 1);
    state.selected = state.pages[Math.min(index, state.pages.length - 1)].id;
    modal.close();
    onChange();
  }));
  actions.append(button('Annuler', '', () => modal.close()), button('Enregistrer', 'primary', () => {
    if (!name.value.trim()) return;
    if (add) {
      const newPage = createPage(state.pages.length + 1, activeBook);
      newPage.title = name.value.trim();
      state.pages.push(newPage);
      state.selected = newPage.id;
    } else {
      page.title = name.value.trim();
    }
    modal.close();
    onChange();
  }));
  modal.append(actions);
  modal.showModal();
  name.focus();
}
