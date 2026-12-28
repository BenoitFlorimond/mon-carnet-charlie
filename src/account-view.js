import { t } from './i18n.js?v=notebook11';
import { byId as $, button, element, field } from './dom.js?v=notebook11';

const messages = {
  'auth/invalid-email':'Adresse e-mail invalide.',
  'auth/weak-password':'Choisis un mot de passe plus long.',
  'auth/email-already-in-use':'Connexion impossible. Essaie de te connecter ou de réinitialiser ton mot de passe.',
  'auth/popup-blocked':'Autorise la fenêtre de connexion Google puis réessaie.',
  'auth/popup-closed-by-user':'Connexion annulée.',
  'auth/network-request-failed':'Pas de connexion Internet. Réessaie plus tard.',
  'auth/too-many-requests':'Trop de tentatives. Réessaie plus tard.',
};
const describe = error => t(messages[error?.code] || 'Impossible de terminer cette action. Vérifie tes informations et réessaie.');

export function setupAccountView(client, session) {
  let user = null;
  const modal = $('accountDialog');
  const label = $('accountButton');
  function open() {
    modal.replaceChildren(element('h2','',user ? t('Mon compte') : t('Synchroniser mon carnet')));
    const status = element('p','account-message');
    status.setAttribute('role','status');
    async function run(action, success, close = false) {
      const controls = [...modal.querySelectorAll('button,input')];
      controls.forEach(control => control.disabled = true);
      status.textContent = t('Chargement…');
      try {
        await action();
        status.textContent = success;
        if(close) modal.close();
      } catch(error) { status.textContent = describe(error); }
      finally { controls.forEach(control => control.disabled = false); }
    }
    if (user) {
      modal.append(element('p','',user.email || t('Compte Google')), element('p','note',t('Les scores de ce compte sont synchronisés sur tes appareils.')));
      const logout = button(t('Se déconnecter'),'primary', () => {
        if (session.pending() && !confirm(t('Des modifications sont peut-être encore en attente. Elles seront conservées sur cet appareil pour ce compte. Continuer ?'))) return;
        run(() => client.logout(), t('Déconnecté.'), true);
      });
      modal.append(logout);
      const remove = button(t('Supprimer mon compte'),'danger', () => {
        if (!confirm(t('Supprimer définitivement ce compte et toutes ses progressions cloud ? Cette action est irréversible.'))) return;
        const uid = user.uid;
        const password = user.providerData.some(p => p.providerId === 'password');
        modal.replaceChildren(element('h2','',t('Confirmer la suppression')));
        const pass = password ? field(modal,t('Mot de passe'),'password','') : null;
        if (pass) pass.autocomplete = 'current-password';
        modal.append(element('p','note',t('Tu devras confirmer ton identité.')),
          button(t('Supprimer définitivement'),'danger', () => run(async () => {
            session.pause();
            try { await client.removeAccount(pass?.value); session.clearLocal(uid); }
            catch(error) { session.resume(); throw error; }
          }, t('Compte supprimé.'), true)), button(t('Annuler'),'',open),status);
      });
      modal.append(remove);
    } else {
      modal.append(element('p','note',t('Retrouve tes scores sur tous tes appareils. Le mode invité reste disponible. Ton e-mail et tes progressions sont conservés par Firebase pour gérer ton compte et synchroniser le carnet. Tu peux supprimer ton compte et ses données à tout moment.')));
      modal.append(button(t('Continuer avec Google'),'google-login', () => run(() => client.google(), t('Connecté.'), true)));
      const email = field(modal,t('Adresse e-mail'),'email','');
      email.autocomplete = 'email';
      const password = field(modal,t('Mot de passe'),'password','');
      password.autocomplete = 'current-password';
      const actions = element('div','actions');
      actions.append(button(t('Se connecter'),'primary', () => run(() => client.login(email.value.trim(),password.value), t('Connecté.'),true)),
        button(t('Créer un compte'),'', () => {
          if(password.value.length < 8) {status.textContent=t('Choisis au moins 8 caractères.');return;}
          if(!confirm(t('Créer un compte et enregistrer les scores dans Firebase ?')))return;
          run(() => client.register(email.value.trim(),password.value), t('Compte créé.'),true);
        }));
      modal.append(actions,button(t('Mot de passe oublié ?'),'subtle', () => {
        if(!email.value.trim()) {status.textContent=t('Indique ton adresse e-mail.');return;}
        run(() => client.reset(email.value.trim()), t('Si ce compte existe, un e-mail de réinitialisation sera envoyé.'));
      }));
    }
    modal.append(status,button(t('Fermer'),'', () => modal.close()));
    if(!modal.open) modal.showModal();
  }
  label.onclick = open;
  return { refreshLanguage() { label.textContent = t(user ? 'Mon compte' : 'Se connecter'); }, setUser(value) {
    user = value;
    label.textContent = user ? t('Mon compte') : t('Se connecter');
    if (modal.open) modal.close();
  } };
}
