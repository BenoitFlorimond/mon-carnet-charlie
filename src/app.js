import { t, phrase, loadLanguage, getLanguage, setLanguage } from './i18n.js?v=notebook25';
import { books, bookIds } from './books.js?v=notebook28';
import { parseBackup } from './model.js?v=notebook28';
import { loadCollection, saveCollection, chooseActiveBook } from './storage.js?v=notebook28';
import { byId as $, element } from './dom.js?v=notebook11';
import { render } from './view.js?v=notebook28';
import { connectFirebase } from './firebase-client.js?v=notebook28';
import { showRequest } from './request-view.js?v=notebook28';
import { createNotificationCenter } from './notification-view.js?v=notebook28';
import { showModeration } from './moderation-view.js?v=notebook28';
import { createCloudSession } from './cloud-session.js?v=notebook28';
import { setupAccountView } from './account-view.js?v=notebook28';
import { showLibrary } from './library-view.js?v=notebook28';
import { showItemDialog, showPageDialog } from './dialogs.js?v=notebook28';
import { isSpreadComplete, rewardSummary, earnedReward } from './rewards.js?v=notebook28';
import { celebrateReward, clearCelebration } from './celebration-view.js?v=notebook25';

let storage;
try { storage = window.localStorage; } catch { storage = null; }
loadLanguage(storage);
let { activeBook, collection } = loadCollection(storage);
let state = collection[activeBook];
let toastTimer;
let cloud;
let account;
let cloudClient;
let notifications;
let signedIn = false;
let unavailable = false;
let editingBook = false;
let status = '✓ Sauvegarde locale';
function setStatus(message) {
  status = message;
  $('save').textContent = t(status);
}
function refreshLanguage() {
  $('languageSelect').value = getLanguage();
  $('settings').querySelector('summary').title = t('Paramètres');
  $('moderationButton').textContent = phrase('Gestion des demandes', 'Catalog requests');
  $('reportCatalogLabel').textContent = phrase('Une idée ?', 'Any ideas?');
  $('reportCatalog').setAttribute('aria-label', phrase('Une idée ? Proposer une amélioration', 'Any ideas? Suggest an improvement'));
  $('reportCatalog').title = phrase('Proposer une amélioration', 'Suggest an improvement');
  if (document.documentElement) document.documentElement.lang = getLanguage();
  document.title = t('Mon carnet Où est Charlie — Mes livres');
  for (const element of document.querySelectorAll?.('[data-i18n]') || []) {
    element.textContent = t(element.dataset.i18n);
  }
  for (const element of document.querySelectorAll?.('[data-i18n-aria]') || []) {
    element.setAttribute('aria-label', t(element.dataset.i18nAria));
  }
  document.querySelector?.('meta[name="description"]')?.setAttribute('content', t('Suivi de tes trouvailles, double page par double page.'));
  document.querySelector?.('link[rel="manifest"]')?.setAttribute('href', getLanguage() === 'en' ? './manifest-en.webmanifest?v=4' : './manifest.webmanifest?v=4');
  setStatus(status);
  refreshLibraryCollapse();
  $('closeLibraryDrawer').setAttribute('aria-label', phrase('Fermer la bibliothèque', 'Close library'));
  $('storageNote').textContent = t(signedIn ? 'Progression synchronisée avec ton compte.' : 'Progression enregistrée sur cet appareil.');
  if (unavailable) $('accountButton').title = t('Le cloud est indisponible. Le mode invité fonctionne normalement.');
  account?.refreshLanguage();
  notifications?.refreshLanguage();
  if (!account) $('accountButton').textContent = t('Se connecter');
  cloudClient?.setLanguage(getLanguage());
  $('toast').classList.add('hidden');
  clearCelebration();
  render(collection, activeBook, state, currentPage(), actions);
}
$('languageSelect').onchange = event => {
  setLanguage(event.target.value, storage);
  refreshLanguage();
};
const currentPage = () => state && (state.pages.find((page) => page.id === state.selected) || state.pages[0]);

function notify(message) {
  $('toast').textContent = message;
  $('toast').classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.add('hidden'), 2500);
}

function persist() {
  if (cloud?.active()) {
    if (!cloud.save(collection)) notify(t('Impossible de sauvegarder localement. Exporte ta progression.'));
    return;
  }
  try {
    saveCollection(storage, activeBook, collection);
    setStatus('✓ Sauvegarde locale');
  } catch {
    setStatus('Sauvegarde indisponible');
    notify(t('Impossible de sauvegarder. Exporte ta progression.'));
  }
}

// Editing is deliberately session-only; normal reading is always the default.
function setEditingBook(enabled, focus = false) {
  editingBook = Boolean(enabled && activeBook);
  render(collection, activeBook, state, currentPage(), actions);
  if (focus) {
    if (editingBook) $('editModeDone').focus();
    else $('settings').querySelector('summary')?.focus();
  }
}

function update() {
  persist();
  render(collection, activeBook, state, currentPage(), actions);
}

function selectPage(id) {
  if (!state.pages.some((page) => page.id === id)) return;
  state.selected = id;
  clearCelebration();
  update();
  if (matchMedia('(max-width:720px)').matches) {
    $('detail').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
}

function switchBook(id) {
  if (id === activeBook || !bookIds.includes(id) || !collection[id].owned) return;
  activeBook = id;
  editingBook = false;
  clearCelebration();
  state = collection[id];
  update();
}

const actions = {
  get editingBook() { return editingBook; },
  selectPage,
  switchBook,
  closeLibraryDrawer,
  setFound(item, count) {
    const before = rewardSummary(state);
    const wasPageComplete = isSpreadComplete(currentPage());
    const previous = item.found;
    const previousFocus = document.activeElement?.className;
    item.found = Math.max(0, Math.min(item.goal, count));
    update();
    const row = [...document.querySelectorAll('[data-item-id]')].find(row => row.getAttribute('data-item-id') === item.id);
    if (previousFocus === 'tick') row?.querySelector('.tick')?.focus({preventScroll:true});
    if (item.found > previous) {
      row?.classList.add('new-find');
      const after = rewardSummary(state);
      const reward = earnedReward(before, after, wasPageComplete, isSpreadComplete(currentPage()));
      if (reward) celebrateReward(reward, after);
    }
    if (item.found < previous) clearCelebration();
  },
  editItem(item = null) {
    if (editingBook && state) showItemDialog(activeBook, currentPage(), item, update, notify);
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
    if (!confirm(phrase('Remplacer la progression de « ' + books[backup.bookId].title + ' » par cette sauvegarde ?', 'Replace progress for “' + books[backup.bookId].album + ' (' + books[backup.bookId].year + ')” with this backup?'))) return;
    clearCelebration();
    editingBook = false;
    backup.state.owned = true;
    collection[backup.bookId] = backup.state;
    activeBook = backup.bookId;
    state = backup.state;
    update();
    notify(t('Sauvegarde importée.'));
  } catch {
    notify(t('Fichier de sauvegarde invalide.'));
  } finally {
    event.target.value = '';
  }
}

let libraryCollapsed = true;
try { libraryCollapsed = storage?.getItem('carnet-charlie-library-collapsed') !== 'false'; } catch {}
function refreshLibraryCollapse() {
  document.body.classList.toggle('library-collapsed', libraryCollapsed);
  const button = $('collapseLibrary');
  button.textContent = libraryCollapsed ? '»' : '«';
  button.setAttribute('aria-expanded', String(!libraryCollapsed));
  button.setAttribute('aria-label', t(libraryCollapsed ? 'Déployer la bibliothèque' : 'Réduire la bibliothèque'));
}
$('collapseLibrary').onclick = () => {
  libraryCollapsed = !libraryCollapsed;
  try { storage?.setItem('carnet-charlie-library-collapsed', String(libraryCollapsed)); } catch {}
  refreshLibraryCollapse();
};
const drawer = $('libraryDrawer');
function closeLibraryDrawer() {
  if (drawer.open) drawer.close();
}
$('mobileBookPicker').onclick = () => {
  if (!drawer.open) {
    drawer.showModal();
    $('mobileBookPicker').setAttribute('aria-expanded', 'true');
  }
};
$('closeLibraryDrawer').onclick = closeLibraryDrawer;
drawer.onclose = () => $('mobileBookPicker').setAttribute('aria-expanded', 'false');
drawer.addEventListener('click', event => {
  if (event.target !== drawer) return;
  const bounds = drawer.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) closeLibraryDrawer();
});
matchMedia('(max-width:720px)').addEventListener('change', event => {
  if (!event.matches) closeLibraryDrawer();
});

document.addEventListener('click', event => {
  const settings = $('settings');
  if (settings.open && !settings.contains(event.target)) settings.open = false;
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && $('settings').open && !$('dialog').open && !$('accountDialog').open) {
    $('settings').open = false;
    $('settings').querySelector('summary')?.focus();
  }
});
for (const id of ['accountButton','export','import','reset']) {
  $(id).addEventListener('click', () => { $('settings').open = false; });
}

function toggleBook(id) {
  const book = collection[id];
  if (!book) return;
  clearCelebration();
  editingBook = false;
  book.owned = !book.owned;
  activeBook = book.owned ? id : chooseActiveBook(collection, activeBook);
  state = collection[activeBook];
  update();
}
function openRequest(newEdition = false, historyOnly = false) {
  $('settings').open = false;
  showRequest({book:activeBook,spread:currentPage()?.id,newEdition,historyOnly,client:()=>cloudClient,signIn:()=>$('accountButton').click(),onChanged:()=>notifications?.refresh()});
}
$('moderationButton').onclick = () => {
  $('settings').open = false;
  if (cloudClient) showModeration(cloudClient,()=>notifications?.refresh());
};
$('reportCatalog').onclick = () => openRequest();
$('manageLibrary').onclick = () => showLibrary(collection, toggleBook, () => {
  cloud?.sync();
}, () => openRequest(true));
$('drawerManageLibrary').onclick = () => { closeLibraryDrawer(); $('manageLibrary').click(); };
$('emptyAdd').onclick = () => $('manageLibrary').click();
$('editBookMode').onclick = () => {
  $('settings').open = false;
  setEditingBook(!editingBook, true);
};
$('editModeDone').onclick = () => setEditingBook(false, true);
$('addPage').onclick = () => { if (editingBook && state) showPageDialog(state, currentPage(), activeBook, true, update); };
$('mobileAddPage').onclick = () => $('addPage').click();
$('editPage').onclick = () => { if (editingBook && state) showPageDialog(state, currentPage(), activeBook, false, update); };
$('addItem').onclick = () => actions.editItem();
$('mobileSelect').onchange = (event) => selectPage(event.target.value);
$('hideFound').onchange = (event) => { state.hide = event.target.checked; update(); };
$('prev').onclick = () => navigate(-1);
$('next').onclick = () => navigate(1);
$('mobilePrev').onclick = () => navigate(-1);
$('mobileNext').onclick = () => navigate(1);
$('export').onclick = exportBackup;
$('import').onclick = () => $('importFile').click();
$('importFile').onchange = importBackup;
$('reset').onclick = () => {
  if (confirm(t('Remettre à zéro les compteurs de ce livre uniquement ? Les doubles pages et éléments ajoutés seront conservés.'))) {
    clearCelebration();
    state.pages.forEach((page) => page.items.forEach((item) => { item.found = 0; }));
    update();
    notify(t('Progression réinitialisée.'));
  }
};
refreshLanguage();

function showCollection(value) {
  const previousBook = activeBook;
  if ($('dialog').open) $('dialog').close();
  if ($('libraryDialog').open) $('libraryDialog').close();
  if (value) collection = value;
  else ({ activeBook, collection } = loadCollection(storage));
  activeBook = chooseActiveBook(collection, activeBook);
  if (previousBook !== activeBook) { editingBook = false; clearCelebration(); }
  if (!activeBook) closeLibraryDrawer();
  state = collection[activeBook];
  render(collection, activeBook, state, currentPage(), actions);
}

$('accountButton').onclick = () => notify(t('Connexion indisponible pour le moment. Tes scores restent sur cet appareil.'));
connectFirebase().then(client => {
  cloudClient = client;
  notifications=createNotificationCenter({client,storage,openRequests:()=>openRequest(false,true),openModeration:()=>$('moderationButton').click()});
  client.setLanguage(getLanguage());
  cloud = createCloudSession({
    client, storage,
    getGuest: () => loadCollection(storage).collection,
    onCollection: showCollection,
    onStatus: setStatus,
    onUser: user => {
      clearCelebration();
      editingBook = false;
      signedIn = !!user;
      notifications?.setUser(user);
      if(user&&new URLSearchParams(location.search).get('notifications')==='1'){
        history.replaceState(null,'',location.pathname);notifications?.open();
      }
      $('moderationButton').hidden = true;
      if ($('moderationDialog').open) $('moderationDialog').close();
      if ($('requestDialog').open) $('requestDialog').close();
      if(user) client.isCatalogModerator().then(allowed=>{
        if(client.requestUser()?.uid===user.uid) $('moderationButton').hidden=!allowed;
      });
      render(collection, activeBook, state, currentPage(), actions);
      account?.setUser(user);
      $('storageNote').textContent = user ? t('Progression synchronisée avec ton compte.') : t('Progression enregistrée sur cet appareil.');
    },
    canApply: () => !$('dialog').open && !$('accountDialog').open && !$('libraryDialog').open && !$('requestDialog').open && !$('moderationDialog').open && !$('notificationDialog').open,
  });
  account = setupAccountView(client, cloud);
}).catch(() => { unavailable = true; $('accountButton').title = t('Le cloud est indisponible. Le mode invité fonctionne normalement.'); });

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
}
