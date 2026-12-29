import { books, bookIds, legacyBookIds, retiredBookIds } from './books.js?v=notebook28';
import { createBook, isValidBook, migrateBook, hasBookProgress, englishTargetKey } from './model.js?v=notebook28';

export const clone = (value) => structuredClone(value);
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const emptyCollection = () => Object.fromEntries(bookIds.map(id => [id, migrateBook(createBook(id), id)]));

export function validateCollection(value) {
  return !!value && legacyBookIds.every(id => isValidBook(value[id])) &&
    bookIds.every(id => !Object.hasOwn(value, id) || isValidBook(value[id]));
}

export function normalizeCollection(collection) {
  if (!validateCollection(collection)) throw new Error('Invalid collection');
  // Keep unknown future entries as opaque data when reading a newer catalog.
  return { ...clone(collection), ...Object.fromEntries(bookIds.map(id =>
    [id, migrateBook(clone(collection[id] ?? createBook(id)), id)])) };
}

// Local changes win only for the fields actually changed since the previous sync.
// Independent edits to different items or pages are preserved.
function merge(base, local, remote) {
  if (equal(base, local)) return clone(remote);
  if (equal(base, remote) || equal(local, remote)) return clone(local);
  if (Array.isArray(base) && Array.isArray(local) && Array.isArray(remote) &&
      [...base, ...local, ...remote].every(entry => entry && typeof entry.id === 'string')) {
    const before = new Map(base.map(v => [v.id, v]));
    const mine = new Map(local.map(v => [v.id, v]));
    const theirs = new Map(remote.map(v => [v.id, v]));
    return [...new Set([...remote, ...local].map(v => v.id))]
      .map(id => merge(before.get(id), mine.get(id), theirs.get(id)))
      .filter(v => v !== undefined);
  }
  if ([base, local, remote].every(v => v && typeof v === 'object' && !Array.isArray(v))) {
    const keys = new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(remote)]);
    return Object.fromEntries([...keys].map(key => [key, merge(base[key], local[key], remote[key])])
      .filter(([, value]) => value !== undefined));
  }
  // An explicit deletion or conflicting edit from this device wins.
  return clone(local);
}

export function mergeCollections(base, local, remote) {
  const canonicalBase=normalizeCollection(base), canonicalLocal=normalizeCollection(local),
    canonicalRemote=normalizeCollection(remote);
  const merged = merge(canonicalBase, canonicalLocal, canonicalRemote);
  // A legacy client may have manually recorded a recurring target before
  // receiving its new deterministic ID. If the other device has discoveries
  // on the newly seeded equivalent, retain those discoveries on the user's
  // surviving custom ID instead of duplicating the target or losing a find.
  for (const id of bookIds.filter(id=>books[id].language==='en')) {
    for (const [raw, side, other] of [[local,canonicalLocal,canonicalRemote],[remote,canonicalRemote,canonicalLocal]]) {
      if ((raw[id]?.englishTargetsVersion ?? 0)>=1 || !raw[id]) continue;
      for (const page of side[id].pages) {
        const opposite=other[id].pages.find(p=>p.id===page.id);
        const result=merged[id].pages.find(p=>p.id===page.id);
        if (!opposite || !result) continue;
        for (const item of page.items) {
          const key=englishTargetKey(id,item);
          const deterministic=key && page.id+'-'+key;
          if (!key || item.id===deterministic || page.items.some(i=>i.id===deterministic)) continue;
          const seed=opposite.items.find(i=>i.id===deterministic && englishTargetKey(id,i)===key);
          const custom=result.items.find(i=>i.id===item.id && englishTargetKey(id,i)===key);
          if (!seed || !custom || result.items.some(i=>i.id===deterministic)) continue;
          custom.goal=Math.max(custom.goal,seed.goal);
          custom.found=Math.max(custom.found,seed.found);
        }
      }
    }
  }
  for (const id of bookIds) {
    for (const page of merged[id].pages) for (const item of page.items) {
      item.found = Math.max(0, Math.min(item.goal, item.found));
    }
    if (!isValidBook(merged[id])) throw new Error('Merge produced invalid book');
    migrateBook(merged[id], id);
  }
  return merged;
}

// Guest records created on different devices have different UUIDs. Match by
// page title and item name/group, retaining the account's IDs and highest scores.
export function mergeGuest(remote, guest) {
  const merged = normalizeCollection(remote);
  guest = normalizeCollection(guest);
  for (const id of [...bookIds, ...retiredBookIds.filter(id => isValidBook(guest[id]))]) {
    if (!isValidBook(merged[id])) {
      merged[id] = clone(guest[id]);
      continue;
    }
    if (guest[id].owned) merged[id].owned = true;
    if (!hasBookProgress(guest[id], id)) continue;
    const starter = books[id].language === 'en' ? createBook(id) : null;
    for (const source of guest[id].pages) {
      // The English template migration must not resurrect account removals
      // when a guest copy (which still has its own backup) is imported.
      const sourceDefault = starter?.pages.find(page => page.id === source.id);
      let target = merged[id].pages.find(page => page.id === source.id || page.title === source.title);
      if (!target) {
        if (!sourceDefault) merged[id].pages.push(clone(source));
        continue;
      }
      const initial = createBook(id).pages.find(page => page.id === target.id);
      if (initial && target.title === initial.title) target.title = source.title;
      for (const item of source.items) {
        const knownKey=starter ? englishTargetKey(id,item) : undefined;
        const match = target.items.find(v => v.id === item.id || (v.name === item.name && v.group === item.group)) ||
          (knownKey && target.items.find(v=>englishTargetKey(id,v)===knownKey));
        if (!match) {
          if (!sourceDefault?.items.some(entry => entry.id === item.id)) target.items.push(clone(item));
          continue;
        }
        match.goal = Math.max(match.goal, item.goal);
        match.found = Math.max(match.found, item.found);
      }
    }
  }
  return merged;
}

export function hasGuestProgress(collection) {
  const fingerprint = value => JSON.stringify(bookIds.map(id => value[id].pages.map(page =>
    [page.title, page.items.map(({name, group, goal, found}) => [name, group, goal, found])])));
  return retiredBookIds.some(id => isValidBook(collection[id]) &&
      (collection[id].owned || hasBookProgress(collection[id], id))) ||
    bookIds.some(id => collection[id]?.owned) || fingerprint(collection) !== fingerprint(emptyCollection());
}

export function serializeCollection(collection) {
  if (!validateCollection(collection)) throw new Error('Invalid collection');
  const data = JSON.stringify(collection);
  if (new TextEncoder().encode(data).length > 700000) throw new Error('Cloud save exceeds size limit');
  return data;
}

export function parseCollection(data) {
  const collection = JSON.parse(data);
  if (!validateCollection(collection)) throw new Error('Invalid cloud save');
  return normalizeCollection(collection);
}
