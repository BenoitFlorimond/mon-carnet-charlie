import { books, bookIds } from './books.js?v=catalog6';
import { parseBackup } from './model.js?v=catalog6';
import { loadCollection, saveCollection, chooseActiveBook } from './storage.js?v=catalog6';
import { byId as $, element } from './dom.js?v=catalog6';
import { render } from './view.js?v=catalog6';
import { connectFirebase } from './firebase-client.js?v=catalog6';
import { createCloudSession } from './cloud-session.js?v=catalog6';
import { setupAccountView } from './account-view.js?v=catalog6';
import { showLibrary } from './library-view.js?v=catalog6';
import { showItemDialog, showPageDialog } from './dialogs.js?v=catalog6';

let storage;
try { storage = window.localStorage; } catch { storage = null; }
let { activeBook, collection } = loadCollection(storage);
let state = collection[activeBook];
let toastTimer;
let cloud;
let account;
const currentPage = () => state && (state.pages.find((page) => page.id === state.selected) || state.pages[0]);

function notify(message) {
  $('toast').textContent = message;
  $('toast').classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.add('hidden'), 2500);
}

function persist() {
  if (cloud?.active()) {
    if (!cloud.save(collection)) notify('Impossible de sauvegarder localement. Exporte ta progression.');
    return;
  }
  try {
    saveCollection(storage, activeBook, collection);
    $('save').textContent = '✓ Sauvegarde locale';
  } catch {
    $('save').textContent = 'Sauvegarde indisponible';
    notify('Impossible de sauvegarder. Exporte ta progression.');
  }
}

function update() {
  persist();
  render(collection, activeBook, state, currentPage(), actions);
}

function selectPage(id) {
  if (!state.pages.some((page) => page.id === id)) return;
  state.selected = id;
  update();
  if (matchMedia('(max-width:720px)').matches) {
    $('detail').scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
}

function switchBook(id) {
  if (id === activeBook || !bookIds.includes(id) || !collection[id].owned) return;
  activeBook = id;
  state = collection[id];
  update();
}

const actions = {
  selectPage,
  switchBook,
  setFound(item, count) {
    item.found = Math.max(0, Math.min(item.goal, count));
    update();
  },
  editItem(item = null) {
    showItemDialog(currentPage(), item, update, notify);
  },
};

function navigate(offset) {
  const index = state.pages.indexOf(currentPage()) + offset;
  if (state.pages[index]) selectPage(state.pages[index].id);
}

function exportBackup() {
  const content = JSON.stringify({ ...state, bookId: activeBook }, null, 2);
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
  const link = element('a');
  link.href = url;
  link.download = 'mon-carnet-charlie-' + activeBook + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function importBackup(event) {
  try {
    const file = event.target.files[0];
    if (!file) return;
    // Reject excessively large or malformed files before replacing saved scores.
    if (file.size > 5 * 1024 * 1024) throw new Error('Backup exceeds size limit');
    const backup = parseBackup(await file.text());
    if (!confirm('Remplacer la progression de « ' + books[backup.bookId].title + ' » par cette sauvegarde ?')) return;
    backup.state.owned = true;
    collection[backup.bookId] = backup.state;
    activeBook = backup.bookId;
    state = backup.state;
    update();
    notify('Sauvegarde importée.');
  } catch {
    notify('Fichier de sauvegarde invalide.');
  } finally {
    event.target.value = '';
  }
}

function toggleBook(id) {
  const book = collection[id];
  if (!book) return;
  book.owned = !book.owned;
  activeBook = book.owned ? id : chooseActiveBook(collection, activeBook);
  state = collection[activeBook];
  update();
}
$('manageLibrary').onclick = () => showLibrary(collection, toggleBook, () => {
  cloud?.sync();
});
$('emptyAdd').onclick = () => $('manageLibrary').click();
$('addPage').onclick = () => showPageDialog(state, currentPage(), activeBook, true, update);
$('editPage').onclick = () => showPageDialog(state, currentPage(), activeBook, false, update);
$('addItem').onclick = () => actions.editItem();
$('mobileSelect').onchange = (event) => selectPage(event.target.value);
$('hideFound').onchange = (event) => { state.hide = event.target.checked; update(); };
$('prev').onclick = () => navigate(-1);
$('next').onclick = () => navigate(1);
$('export').onclick = exportBackup;
$('import').onclick = () => $('importFile').click();
$('importFile').onchange = importBackup;
$('reset').onclick = () => {
  if (confirm('Remettre à zéro les compteurs de ce livre uniquement ? Les doubles pages et éléments ajoutés seront conservés.')) {
    state.pages.forEach((page) => page.items.forEach((item) => { item.found = 0; }));
    update();
    notify('Progression réinitialisée.');
  }
};
render(collection, activeBook, state, currentPage(), actions);

function showCollection(value) {
  if ($('dialog').open) $('dialog').close();
  if ($('libraryDialog').open) $('libraryDialog').close();
  if (value) collection = value;
  else ({ activeBook, collection } = loadCollection(storage));
  activeBook = chooseActiveBook(collection, activeBook);
  state = collection[activeBook];
  render(collection, activeBook, state, currentPage(), actions);
}

$('accountButton').onclick = () => notify('Connexion indisponible pour le moment. Tes scores restent sur cet appareil.');
connectFirebase().then(client => {
  cloud = createCloudSession({
    client, storage,
    getGuest: () => loadCollection(storage).collection,
    onCollection: showCollection,
    onStatus: message => { $('save').textContent = message; },
    onUser: user => {
      account?.setUser(user);
      $('storageNote').textContent = user ? 'Progression synchronisée avec ton compte.' : 'Progression enregistrée sur cet appareil.';
    },
    canApply: () => !$('dialog').open && !$('accountDialog').open && !$('libraryDialog').open,
  });
  account = setupAccountView(client, cloud);
}).catch(() => { $('accountButton').title = 'Le cloud est indisponible. Le mode invité fonctionne normalement.'; });

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
}
