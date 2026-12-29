# Mon carnet Où est Charlie

An independent, bilingual reading companion for the *Where's Wally? / Où est Charlie ? / Where's Waldo?* books. Track your discoveries in physical books, page by page, without writing in the book or revealing solutions.

**[Open the application](https://benoitflorimond.github.io/mon-carnet-charlie/)** · [Report a problem or suggest an edition](https://github.com/BenoitFlorimond/mon-carnet-charlie/issues)

## Bienvenue / Getting started

**En français :** ouvre l'application, choisis tes livres dans le catalogue et coche les éléments que tu trouves. Le mode invité fonctionne sans compte. Pour retrouver tes scores sur d'autres appareils, connecte-toi avec Google ou une adresse e-mail. Pour installer le carnet sur Android, ouvre-le dans Chrome puis utilise le menu « Installer l'application » ou « Ajouter à l'écran d'accueil ».

**In English:**
1. Choose French or English in Settings. Filter the catalog by Charlie (France), Wally (UK) or Waldo (US), and select the exact edition you own.
2. Open a book in your personal library and tick each discovery. Earn one star per completed spread, a halfway medal and a trophy with fireworks when the entire book is complete.
3. Guest progress is local. Optionally sign in with Google or email/password to sync your library and scores; existing guest progress can be imported.
4. On Android Chrome, use the browser menu to install the app or add it to your home screen (the wording depends on your browser). It is a PWA, not a Play Store APK. An initial online visit is needed; offline reading works once the shell is cached.
5. Settings → Edit book temporarily enables adding/editing pages and targets. Finish editing to return to the normal checklist. These are personal edits, not changes to the public catalog.
6. Settings → Export/Import transfers a per-book JSON backup. Keep backups separately; clearing browser storage can delete guest data.

### Suggest a catalog improvement

The bilingual guided form is available from the header’s lightbulb (“Any ideas?” / “Une idée ?”, icon only on small screens), and the missing-edition button in the catalog. It selects a specific edition, spread and target from catalog defaults. Proposed names/titles are limited to short fields, and a new edition requires a valid ISBN. A preview shows exactly which fields will be public.

Requests are stored privately and require maintainer approval before publication on GitHub. A verified app account is required, not a GitHub account. Open My requests in the form to see the private, paginated history across devices. Each entry shows whether the request is awaiting review, approved, rejected, planned, in progress or resolved. An issue closed without a verified deployment is displayed separately. The relay is scheduled every ten minutes; GitHub does not guarantee exact timing. See [catalog request setup and moderation](docs/catalog-requests.md) for deployment and service status. Requests do not automatically modify the catalog.

## Catalog and data accuracy

The active catalog contains 22 physical edition references (10 French, 6 UK and 6 US) across six album families. Editions of the same adventure share an original thumbnail design, while their ISBN, internal ID, target profile and progress remain independent. Only owned editions appear in your library. Removing an edition hides it without erasing its progress.

The checklists are starter templates, not verified exhaustive reproductions of every edition. Some bonus searches, scene titles and physical-edition variations need confirmation from readers' own copies. The 2006 *Grande Expo !* is retired because its contents could not be verified; existing data is retained. See [catalog audit and sources](docs/catalog-audit.md) and [English-edition target audit](docs/english-target-audit.md).

Where's Wally? / Où est Charlie ? is a work by Martin Handford. This unofficial companion is not affiliated with the author or publisher and does not reproduce the book illustrations, puzzles or solutions. Its icons and object illustrations are independent artwork.

## Development

A static, native JavaScript PWA with no build step or npm dependencies for its unit tests. Use a modern browser, Node.js 20+ and Python 3.

```sh
git clone https://github.com/BenoitFlorimond/mon-carnet-charlie.git
cd mon-carnet-charlie
npm test
npm start
```

Open http://localhost:8000. Native modules require HTTP rather than opening the HTML file directly. Guest mode does not require successful cloud authentication; for account development use your own Firebase test project and authorized domain rather than changing production records.

| Path | Responsibility |
| --- | --- |
| `index.html`, `src/styles.css` | Responsive, accessible application shell and visual design |
| `src/app.js`, `src/view.js`, `src/dom.js` | State, rendering, events and safe DOM construction |
| `src/books.js`, `src/catalog-labels.js`, `src/i18n.js` | Edition catalog, stable IDs and French/English labels |
| `src/library-view.js`, `src/dialogs.js` | Catalog, personal library and editing |
| `src/model.js`, `src/storage.js`, `src/sync-model.js` | State, local storage, migrations, backup validation and sync merges |
| `src/account-view.js`, `src/cloud-session.js`, `src/firebase-client.js` | Optional authentication and account synchronization |
| `src/rewards.js`, `src/reward-art.js`, `src/celebration-view.js` | Derived milestones, reward illustrations and celebrations |
| `src/request-model.js`, `src/request-view.js`, `src/moderation-view.js` | Structured request schema, reader form and private moderation |
| `scripts/catalog-request-relay.mjs`, `.github/workflows/catalog-requests.yml` | Optional guarded GitHub issue relay |
| `firestore.rules`, `firebase.json`, `src/firebase-config.js` | Firebase rules and public web configuration |
| `assets/`, `src/object-icons.js`, `manifest*.webmanifest`, `sw.js` | Original icons, install metadata and offline shell |
| `tests/` | Regression tests for catalog, rewards, requests, storage, sync and UI |

### Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for issue-first development, tests, edition evidence, migration safety, language coverage and pull-request expectations. The repository is public; no open-source license has been selected. Do not assume permission to redistribute or relicense its code/assets; ask the maintainer for clarification.

## Data and privacy

Guest progress is stored in browser localStorage. Signed-in accounts have a separate local cache and a Firestore document at `users/{uid}`. Account and guest scores are kept separate; an optional merge imports guest discoveries without deleting the guest backup. Three-way merge preserves independent edits; same-field conflicts use the syncing device's value. Local storage is not encrypted by the app. Sign out on shared devices and export independent backups.

The existing rules restrict account documents to their respective owners; the catalog-request rules use a separate restricted queue, limited to its owner, the configured moderator, and approved requests for the technical relay. The app does not send scores to GitHub. After approval, only structured catalog correction data becomes public; Firestore retains the submitter UID and request status privately for rate limiting and tracking. Never include personal information in title/name fields. Never commit backups, passwords, private tokens or service account keys.

The app uses HTTPS and a content security policy restricting scripts and network connections to required origins. User-provided content is rendered as text; backup files and submitted requests are validated. GitHub Pages serves the root of `master`. GitHub Actions/CodeQL and local tests are part of the maintainer workflow.

## Cloud accounts and deployment

The production Firebase project is `mon-carnet-charlie` on Spark, with Analytics disabled. The public Firebase web API key identifies the project and is not an administrator credential; rules and provider configuration are the authorization boundary. Spark and GitHub Actions free-tier limits apply, and service availability is not guaranteed after quotas are exhausted.

For a separate test or authorized deployment:

1. Create a Firebase project on Spark; do not enable billing or Analytics.
2. Register a web app and use its public configuration in `src/firebase-config.js`. Do not commit administrative keys.
3. Enable Google and email/password authentication and add the authorized deployment domain (for production, `benoitflorimond.github.io`).
4. Create a Firestore Standard database in production mode (production uses the Paris region, europe-west9). Test account isolation, validation and the relevant rules before publishing the exact compatible rule version. The catalog queue is disabled without its explicit config and relay credentials; see its setup guide.
5. Check Google/email sign-in, registration, password reset, two-device sync, offline/reconnection, guest migration, sign-out and deletion in the test project.
6. Run `npm test`, review the PR, wait for CodeQL, then deploy to GitHub Pages from `master`. Confirm Pages and the production security check, then verify the app without modifying a reader's progress.

The service worker caches the app shell and pinned Firebase SDK files after an initial online visit. When changing a cached JS/CSS module, update its versioned imports, entrypoint and `sw.js` shell entries consistently; increment the shell cache version. Offline updates must not mix incompatible script versions.

### Catalog notifications

See [notification setup and privacy limits](docs/push-notifications.md) for the in-app inbox and optional FCM delivery.
