# Mon carnet Où est Charlie

An independent, French-language reading companion for tracking discoveries across French editions of seven Where's Wally? albums.

**Live application:** https://benoitflorimond.github.io/mon-carnet-charlie/

## Architecture

The application is a static website. It uses native browser JavaScript modules, with no framework or build step. The optional cloud integration loads the pinned Firebase SDK.

| File | Responsibility |
| --- | --- |
| `index.html` | Semantic page layout and application metadata |
| `src/styles.css` | Responsive visual design |
| `src/books.js` | Edition catalog and French display labels |
| `src/model.js` | Book state, counts, migrations, backup validation |
| `src/storage.js` | Browser storage and compatibility with previous versions |
| `src/dom.js` | Safe DOM construction and reusable controls |
| `src/view.js` | Rendering and navigation controls |
| `src/dialogs.js` | Editing books and items |
| `src/app.js` | Application state, events and backup handling |
| `manifest.webmanifest` | Home-screen name and icons |
| `tests/model.test.js` | Model and storage regression tests |

## Development

Requires a modern browser and Node.js 20+ for tests. No npm dependencies are required for the local tests.

```sh
npm test
python3 -m http.server 8000
```

Open http://localhost:8000. Native modules require an HTTP server rather than opening the HTML directly as a file.

Code, comments and documentation are in English. UI labels and book content intentionally remain in French.

## Data and privacy

Progress is stored independently for each book in browser local storage. The existing storage keys and backup format are preserved. Export/import can transfer progress to another device. The guest mode remains local; signed-in users can synchronize with Firebase. Do not commit exported backups or credentials.

The repository and GitHub Pages site are public. The site does not send scores to GitHub. Signed-in users save progress to Firestore; display text is written through textContent and imports are validated. The content security policy limits scripts and network requests to this origin and the Firebase/Google endpoints required for authentication and sync. Hosting uses HTTPS. GitHub Pages deploys the root of the default branch.

Where's Wally? / Où est Charlie ? is a work by Martin Handford. This independent checklist does not reproduce the book illustrations.

## Cloud accounts

The cloud integration uses Firebase Authentication (Google and email/password) and
Cloud Firestore on the free Spark plan. The optional guest mode retains the existing
localStorage keys; an account has a separate local cache and a single Firestore
document at `users/{uid}`. The user may merge guest scores into their account; the
guest backup stays intact. A three-way merge preserves independent edits while
conflicts to the exact same field use the syncing device's value.

### Firebase deployment

1. Create a Firebase project on Spark; do not enable billing or Analytics.
2. Register a web app; copy its public Web SDK configuration to
   `src/firebase-config.js`. Do not put service account keys in this repository.
3. Enable email/password and Google in Authentication. Add
   `benoitflorimond.github.io` to Authentication authorized domains.
4. Create a Firestore Standard edition database in an EU region (this project uses Paris, europe-west9), in production
   mode. Publish the exact contents of `firestore.rules` before connecting the app.
   Rules deny unauthenticated and cross-account requests, and limit document fields.
5. Check sign-in, registration, password reset, sync across independent devices,
   offline/reconnect, guest migration, sign-out and deletion in the real project.
6. Deploy via GitHub Pages once the checks pass. The production Firebase project is mon-carnet-charlie on Spark, with Analytics disabled.

A service worker caches the app shell and pinned Firebase SDK files for offline
use after an initial online visit. Authentication needs an initial connection.
The local account cache holds progress and the previous synchronization baseline
until the user's next connection. On shared devices, sign out after use; browser
storage is not encrypted by the application. Firebase rules enforce server-side
isolation. Export JSON backups to keep independent copies.

The public Firebase web API key identifies the project; it is not an admin
credential. No billing is required under the free-tier quotas. Firebase rules
and provider configuration must be tested before public deployment.

## Personal library

The catalog lists ten French edition references (ISBNs). Each user maintains
independent ownership flags per edition; the main screen shows only owned
editions. Removing an edition hides it, without discarding its progress.
The same flags are stored with guest progress, account cache and Firestore
progress; no change to Firestore rules or billing is required. Existing records
without ownership flags infer ownership from existing finds/customization, and
the previously selected local legacy book is retained. Newly added catalog
entries default to not owned. The catalog separates bibliographic references from provisional search templates.
Nine editions have twelve scene references based on the English books; the
2009 Carnet secret has seven numbered search areas. The 2006 Grande Expo is
withdrawn from the catalog because its contents could not be verified; existing
local and synced records are retained, but hidden from the library. These
templates do not claim to be exact French-edition checklists.
See [catalog audit and sources](docs/catalog-audit.md). On upgrade, untouched
manual starter sheets receive the new templates; customized sheets and
recorded finds are preserved.

Edition thumbnails are original local SVG illustrations, not official publisher
covers. They are distinct per edition and available offline.
