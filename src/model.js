import { books, bookIds, characters, sceneTitles, magicSceneTitleCorrections, accessories, hollywoodAccessories, originalExtras, englishTargetProfiles } from './books.js?v=notebook28';

// Group labels are persisted in existing backups; preserve their French values.
export const GROUPS = Object.freeze({ characters: 'Personnages', objects: 'Objets et autres défis' });
const aliases = [
  ['cle', 'cle de charlie'],
  ['appareil photo', 'appareil photo de felicie', 'camera'],
  ['jumelles', 'jumelles de pouah'],
  ['parchemin', 'parchemin de blanchebarbe', 'rouleau'],
  ['os', 'os de ouaf'],
];

export const newId = () => globalThis.crypto?.randomUUID?.() ||
  Date.now().toString(36) + Math.random().toString(36).slice(2);
const normalize = (value) => value.toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').trim();

export function createItem(name, group = GROUPS.objects) {
  return { id: newId(), name, goal: 1, found: 0, group };
}

// Keep the two legacy position IDs exactly as they were. Newly introduced
// targets use semantic suffixes, so adding a future target cannot move IDs.
const ENGLISH_TARGETS_VERSION = 1;
function englishSearches(bookId) {
  const book = books[bookId], profile = englishTargetProfiles[bookId];
  const hero = book.protagonist, possessive = hero + "'s";
  const targets = [
    { key: 'item-1', name: hero, group: GROUPS.characters, aliases: ['Charlie'] },
  ];
  if (profile.scroll) targets.push({ key:'item-2', name:"Wizard Whitebeard's scroll", group:GROUPS.objects,
    legacyName:'Parchemin de Blanchebarbe',aliases:['Parchemin de Blanchebarbe','Whitebeard’s scroll','Scroll'] });
  if (profile.paper) targets.push({ key:'item-2', name:'Lost piece of paper', group:GROUPS.objects,
    legacyName:'Feuille du carnet secret',aliases:['Feuille du carnet secret','Sheet from the secret notebook','Piece of paper','Lost paper'] });
  targets.push(
    { key:'target-wenda', name:'Wenda', group:GROUPS.characters, aliases:['Félicie'] },
    { key:'target-odlaw', name:'Odlaw', group:GROUPS.characters, aliases:['Pouah'] },
    { key:'target-whitebeard', name:'Wizard Whitebeard', group:GROUPS.characters, aliases:['Le mage Blanchebarbe','Whitebeard','Wizard'] },
    { key:'target-woof', name:'Woof', group:GROUPS.characters, aliases:['Ouaf','Woof’s tail','Woof tail'] },
    { key:'target-key', name:possessive+' key', group:GROUPS.objects, aliases:['Clé de Charlie','Key','Wally’s key','Waldo’s key'] },
    { key:'target-camera', name:"Wenda's camera", group:GROUPS.objects, aliases:['Appareil photo de Félicie','Camera'] },
    { key:'target-binoculars', name:"Odlaw's binoculars", group:GROUPS.objects, aliases:['Jumelles de Pouah','Binoculars'] },
    { key:'target-bone', name:"Woof's bone", group:GROUPS.objects, aliases:['Os de Ouaf','Bone'] },
  );
  if (!profile.scroll) targets.push({ key:'target-scroll', name:"Wizard Whitebeard's scroll", group:GROUPS.objects,
    aliases:['Parchemin de Blanchebarbe','Whitebeard’s scroll','Scroll'] });
  if (profile.lostTravelItem) targets.push({ key:'target-travel-item', name:possessive+' lost travel item', group:GROUPS.objects,
    aliases:['Lost item','Lost travel item','Lost equipment','Équipement perdu de Charlie (à préciser)'] });
  return targets;
}
const matchingName = value => normalize(value).replace(/[’‘]/g, "'");
function represents(item, target) {
  return [target.name,...target.aliases].some(name => matchingName(name) === matchingName(item.name));
}
export function englishTargetKey(bookId, item) {
  return englishTargetProfiles[bookId] ? englishSearches(bookId).find(t=>represents(item,t))?.key : undefined;
}
function seedEnglishPage(bookId, number) {
  const book = books[bookId];
  return { id: newId(), title: book.scenes[number-1], items: englishSearches(bookId)
    .map(target => createItem(target.name,target.group)) };
}

// Migrate each existing canonical starter page once. Previously deleted
// pages/items are not recreated. A custom/renamed starter is left intact,
// and a previously hand-entered equivalent target retains its ID and score.
function migrateEnglishTargets(state, bookId) {
  if (!englishTargetProfiles[bookId] || (state.englishTargetsVersion ?? 0) >= ENGLISH_TARGETS_VERSION) return;
  const book = books[bookId], targets = englishSearches(bookId);
  const old = targets.filter(t => t.key.startsWith('item-'));
  for (const [index,title] of book.scenes.entries()) {
    const pageId = bookId+'-page-'+(index+1);
    const page = state.pages.find(p => p.id===pageId);
    if (!page || page.title!==title) continue;
    // Old per-scene targets must still exist in their original positions.
    // Preserve edited names/groups and explicitly removed seed targets.
    const originals = old.map(t => page.items.find(i => i.id===pageId+'-'+t.key));
    if (originals.some((item,i) => !item || item.group!==old[i].group ||
        !(item.name===old[i].name || item.name===old[i].legacyName))) continue;
    for (const [i,item] of originals.entries()) {
      // Only rename the actual legacy generated French strings. Counts,
      // IDs, ordering and other fields stay exactly as the user saved them.
      if (item.name===old[i].legacyName) {
        // If a second target was manually added, retain both custom records
        // without changing either name or adding a new duplicate.
        if (!page.items.some(other=>other!==item && represents(other,old[i]))) item.name=old[i].name;
      }
    }
    for (const t of targets.filter(t=>!t.key.startsWith('item-'))) {
      const id=pageId+'-'+t.key;
      if (!page.items.some(item=>item.id===id || represents(item,t))) {
        page.items.push({...createItem(t.name,t.group),id});
      }
    }
  }
  state.englishTargetsVersion=ENGLISH_TARGETS_VERSION;
}

export function createPage(number, bookId = 'magic') {
  const book = books[bookId];
  if (book.manual || !book.scenes[number - 1]) {
    return { id: newId(), title: 'Double page ' + number, items: [] };
  }
  if (book.language === 'en') return seedEnglishPage(bookId, number);
  const original = bookId === 'original' || book.targets === 'revised-original';
  const hollywood = bookId === 'hollywood' || book.targets === 'revised-hollywood';
  const extras = hollywood ? ['Bobine de film'] : original ?
    [originalExtras[number - 1] || 'Équipement perdu de Charlie (à préciser)'] : [];
  const people = ['original-time', 'original-fantastic'].includes(book.targets) ||
    bookId === 'original' ? ['Charlie'] : characters;
  const objects = bookId === 'original' || book.targets === 'original-time' ? [] :
    book.targets === 'original-fantastic' ? ['Parchemin de Blanchebarbe'] :
    bookId === 'hollywood' ? hollywoodAccessories :
    book.targets === 'paper' ? ['Feuille du carnet secret'] : accessories;

  return {
    id: newId(),
    title: books[bookId].scenes[number - 1] || 'Double page ' + number,
    items: [
      ...people.map((name) => createItem(name, GROUPS.characters)),
      ...[...objects, ...extras].map((name) => createItem(name)),
    ],
  };
}

export function createBook(bookId = 'magic') {
  return {
    pages: books[bookId].scenes.map((_, index) => {
      const page = createPage(index + 1, bookId);
      // Stable IDs for untouched templates across devices and catalog upgrades.
      page.id = bookId + '-page-' + (index + 1);
      const targets = books[bookId].language==='en' ? englishSearches(bookId) : null;
      page.items.forEach((item, i) => { item.id = page.id + '-' + (targets ? targets[i].key : 'item-' + (i + 1)); });
      return page;
    }),
    owned: false,
    selected: null,
    hide: false,
    editionVersion: 2,
    catalogVersion: 3,
    ...(englishTargetProfiles[bookId] ? { englishTargetsVersion:ENGLISH_TARGETS_VERSION } : {}),
    ...(bookId === 'original' ? { originalEdition: 1987 } :
      bookId === 'hollywood' ? { hollywoodEdition: 1993 } : {}),
  };
}

function migrateMagic(state) {
  if (state.editionVersion === 2) return;
  for (const [index, page] of state.pages.entries()) {
    const match = /^Double page (\d+)$/.exec(page.title);
    if (match && sceneTitles[Number(match[1]) - 1]) {
      page.title = sceneTitles[Number(match[1]) - 1];
    }
    if (!sceneTitles.includes(page.title) && !match && index >= 12) continue;
    accessories.forEach((name, i) => {
      if (!page.items.some((item) => aliases[i].includes(normalize(item.name)))) {
        page.items.push(createItem(name));
      }
    });
  }
  state.editionVersion = 2;
}

function archiveExcludedItems(state, excludedNames) {
  const excluded = new Set(excludedNames.map(normalize));
  for (const page of state.pages) {
    const removed = page.items.filter((item) => excluded.has(normalize(item.name)));
    if (removed.length) {
      // Preserve the removed records in backups, but exclude them from scores.
      const archive = Array.isArray(page.archivedEditionItems) ? page.archivedEditionItems : [];
      page.archivedEditionItems = [...archive, ...removed];
      page.items = page.items.filter((item) => !excluded.has(normalize(item.name)));
    }
  }
}

export function hasBookProgress(state, bookId) {
  const fingerprint = value => JSON.stringify(value.pages.map(page =>
    [page.title, page.items.map(({name, group, goal, found}) => [name, group, goal, found])]));
  return fingerprint(state) !== fingerprint(createBook(bookId));
}

// Update only untouched generated starter content. Saved discoveries, edits,
// removed pages and custom IDs cannot safely be reinterpreted as new targets.
function migrateCatalog(state, bookId) {
  if (state.catalogVersion === 3) return;
  const previousManual = ['original-1998', 'time-1988', 'time-1998', 'fantastic-1989',
    'fantastic-1998', 'hollywood-1998', 'secret-2009'];
  const oldStarter = state.pages.length === 1 && state.pages[0].id === bookId + '-page-1' &&
    state.pages[0].title === 'Double page 1' && state.pages[0].items.length === 0;
  if (previousManual.includes(bookId) && oldStarter) {
    state.pages = createBook(bookId).pages;
  }
  if (bookId === 'original') {
    // Pages 5/6 had unverified assignments. Preserve any recorded find.
    const oldNames = { 5: 'Sac de couchage de Charlie', 6: 'Pelle de Charlie' };
    for (const n of [5, 6]) {
      const expectedId = bookId + '-page-' + n;
      const page = state.pages.find(p => p.id === expectedId && p.title === books[bookId].scenes[n - 1]);
      const item = page?.items.find(i => i.id === expectedId + '-item-2');
      if (item?.name === oldNames[n] && item.group === GROUPS.objects && item.goal === 1 && item.found === 0) {
        item.name = 'Équipement perdu de Charlie (à préciser)';
      }
    }
  }
  state.catalogVersion = 3;
}

// Correct only unchanged starter labels on the requested French edition.
// Running on every normalization also handles a stale device or cloud backup.
function migrateMagicTitles(state) {
  // The earliest versions used generated IDs for the entire book. Recognize
  // an unambiguous old default in its original position without changing IDs.
  const legacyIds = !state.pages.some(page => /^magic-page-\d+$/.test(page.id));
  for (const { number, previous, title } of magicSceneTitleCorrections) {
    const page = state.pages.find(entry => entry.id === 'magic-page-' + number) ??
      (legacyIds && state.pages.filter(entry => entry.title === previous).length === 1
        ? state.pages[number - 1] : undefined);
    if (page?.title === previous) page.title = title;
  }
}

export function migrateBook(state, bookId) {
  if (bookId === 'magic') {
    migrateMagic(state);
    migrateMagicTitles(state);
  }
  if (bookId === 'original' && state.originalEdition !== 1987) {
    archiveExcludedItems(state, [...characters.slice(1), ...accessories]);
    state.originalEdition = 1987;
  }
  if (bookId === 'hollywood' && state.hollywoodEdition !== 1993) {
    archiveExcludedItems(state, ['Appareil photo de Félicie', 'Jumelles de Pouah']);
    state.hollywoodEdition = 1993;
  }
  migrateCatalog(state, bookId);
  migrateEnglishTargets(state, bookId);
  if (!state.pages.some((page) => page.id === state.selected)) {
    state.selected = state.pages[0].id;
  }
  state.hide = Boolean(state.hide);
  if (typeof state.owned !== 'boolean') state.owned = hasBookProgress(state, bookId);
  return state;
}

export function isValidBook(state) {
  if (!state || !Array.isArray(state.pages) || !state.pages.length || state.pages.length > 500) return false;
  const pageIds = new Set();
  return state.pages.every((page) => {
    if (!page || typeof page.id !== 'string' || typeof page.title !== 'string' ||
      pageIds.has(page.id) || !Array.isArray(page.items)) return false;
    pageIds.add(page.id);
    const itemIds = new Set();
    return page.items.every((item) => {
      if (!item || typeof item.id !== 'string' || itemIds.has(item.id) ||
        typeof item.name !== 'string' || !Number.isInteger(item.goal) ||
        item.goal < 1 || item.goal > 999 || !Number.isInteger(item.found) ||
        item.found < 0 || item.found > item.goal ||
        !Object.values(GROUPS).includes(item.group)) return false;
      itemIds.add(item.id);
      return true;
    });
  });
}

export function parseBackup(text) {
  const state = JSON.parse(text);
  if (!isValidBook(state)) throw new Error('Invalid backup');
  const bookId = state.bookId === undefined ? 'magic' : state.bookId;
  if (!bookIds.includes(bookId)) throw new Error('Unknown book');
  return { bookId, state: migrateBook(state, bookId) };
}

export const tally = (items) => items.reduce(
  (counts, item) => ({ found: counts.found + item.found, total: counts.total + item.goal }),
  { found: 0, total: 0 },
);
export const percentage = ({ found, total }) => total ? Math.round(found / total * 100) : 0;
