import { t } from './i18n.js?v=notebook25';
import { clone, emptyCollection, hasGuestProgress, mergeCollections, mergeGuest, validateCollection, normalizeCollection } from './sync-model.js?v=notebook28';

const key = uid => 'carnet-charlie-account-v1-' + uid;
const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);

export function createCloudSession({ client, storage, getGuest, onCollection, onStatus, onUser, canApply }) {
  let session = null;
  let timer;
  let stopWatch;
  const store = s => {
    try {
      storage.setItem(key(s.uid), JSON.stringify({ base:s.base, local:s.local, guest:s.guest, migrationOffered:s.migrationOffered, wasEdited:s.wasEdited }));
      return true;
    } catch { onStatus('Stockage local indisponible'); return false; }
  };
  function load(uid) {
    try {
      const value = JSON.parse(storage.getItem(key(uid)));
      if (validateCollection(value?.local) && (!value.base || validateCollection(value.base))) {
        return { ...value, local: normalizeCollection(value.local),
          base: value.base ? normalizeCollection(value.base) : null,
          guest: value.guest ? normalizeCollection(value.guest) : null };
      }
    } catch {}
    return { base:null, local:emptyCollection(), guest:null, migrationOffered:false };
  }
  const display = s => { s.displayed = clone(s.local); onCollection(clone(s.local)); };
  const dirty = s => !!s.guest || !same(s.base,s.local);
  function schedule(delay=600) {
    clearTimeout(timer);
    timer = setTimeout(sync,delay);
  }
  async function sync() {
    const s = session;
    if (!s || s.paused || s.busy || !navigator.onLine || !canApply()) return;
    if (!dirty(s)) { onStatus('✓ Synchronisé'); return; }
    s.busy = true;
    const snapshot = clone(s.local), base = clone(s.base), guest = clone(s.guest);
    onStatus('Synchronisation…');
    try {
      const server = await client.synchronize(s.uid, base, snapshot, guest, s.wasEdited);
      if (session !== s) return;
      s.local = same(snapshot,s.local) ? server : mergeCollections(snapshot,s.local,server);
      s.base = clone(server);
      s.guest = null;
      s.wasEdited = !same(s.local,server);
      store(s);
      // Do not replace references while an editor dialog is active.
      if (canApply()) display(s);
      else s.needsApply = true;
      onStatus(dirty(s) ? 'Synchronisation…' : '✓ Synchronisé');
      if (dirty(s)) schedule();
    } catch {
      if (session === s) onStatus('Enregistré localement · en attente');
    } finally {
      s.busy = false;
      // A server snapshot can arrive during an in-flight transaction. The watcher
      // will deliver later snapshots; do not apply a possibly stale snapshot here.
      delete s.deferredRemote;
    }
  }
  function receive(s, remote) {
    if (session !== s || s.paused) return;
    if (s.busy) { s.deferredRemote = remote; return; }
    if (!remote) { schedule(); return; }
    if (!s.base && !s.guest && !s.wasEdited) {
      s.local = clone(remote);
      s.base = clone(remote);
    } else if (dirty(s)) {
      schedule();
      return;
    } else {
      s.local = clone(remote);
      s.base = clone(remote);
    }
    store(s);
    if (canApply()) display(s);
    else s.needsApply = true;
    onStatus('✓ Synchronisé');
  }
  client.onUser(user => {
    stopWatch?.(); clearTimeout(timer);
    session = null;
    onUser(user);
    if (!user) { onCollection(null); onStatus('✓ Sauvegarde locale'); return; }
    const s = { ...load(user.uid), uid:user.uid, busy:false, needsApply:false };
    session = s;
    if (!s.migrationOffered) {
      const guest = getGuest();
      if (hasGuestProgress(guest) && confirm(t('Ajouter les livres et les trouvailles de cet appareil à ton compte ? Ta sauvegarde invitée sera conservée.'))) {
        s.guest = clone(guest);
        if (!s.base) s.local = clone(guest);
        else s.local = mergeGuest(s.local, guest);
      }
      s.migrationOffered = true;
    }
    store(s);
    display(s);
    onStatus('Synchronisation…');
    stopWatch = client.watch(s.uid, remote => receive(s,remote), () => onStatus('Cloud indisponible · sauvegarde locale'));
    schedule(1800);
  });
  const kick = () => {
    if (!session) return;
    if (session.needsApply && canApply()) { session.needsApply=false; display(session); }
    if (dirty(session)) sync();
  };
  window.addEventListener('online', kick);
  window.addEventListener('offline', () => { if(session) onStatus('Hors ligne · sauvegarde locale'); });
  const interval = setInterval(kick, 10000);
  return {
    active: () => !!session,
    save(collection) {
      if (!session) return false;
      if (session.needsApply) {
        // Preserve edits from a dialog opened before a remote update.
        session.local = mergeCollections(session.displayed || session.base || session.local, collection, session.local);
        session.needsApply = false;
        if (canApply()) display(session);
        else session.displayed = clone(collection);
      } else {
        session.local = clone(collection);
        session.displayed = clone(collection);
      }
      session.wasEdited = true;
      const saved = store(session);
      if (dirty(session)) {
        if(saved) onStatus(navigator.onLine ? 'Enregistré localement · synchronisation…' : 'Hors ligne · sauvegarde locale');
        schedule();
      }
      return saved;
    },
    pending: () => session && (session.busy || dirty(session)),
    sync,
    pause() { if (session?.busy) throw new Error('Synchronization in progress'); if(session) session.paused = true; },
    resume() { if(session) { session.paused=false; schedule(); } },
    stop: () => { clearInterval(interval); stopWatch?.(); clearTimeout(timer); },
    clearLocal(uid) { storage.removeItem(key(uid)); },
  };
}
