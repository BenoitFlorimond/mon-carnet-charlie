# Mon carnet Où est Charlie

An independent, French-language reading companion for tracking discoveries in three Where's Wally? books.

**Live application:** https://benoitflorimond.github.io/mon-carnet-charlie/

## Architecture

The application is a static website. It uses native browser JavaScript modules, with no framework, build step, external API, or runtime dependencies.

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

Requires a modern browser and Node.js 20+ for tests. No npm dependencies are required.

```sh
npm test
python3 -m http.server 8000
```

Open http://localhost:8000. Native modules require an HTTP server rather than opening the HTML directly as a file.

Code, comments and documentation are in English. UI labels and book content intentionally remain in French.

## Data and privacy

Progress is stored independently for each book in browser local storage. The existing storage keys and backup format are preserved. Export/import can transfer progress to another device; there is no account or cloud synchronization. Do not commit exported backups or credentials.

The repository and GitHub Pages site are public. The site does not send scores to GitHub or external services; display text is written through textContent and imports are validated. The content security policy limits scripts to this origin and blocks external network requests. Hosting uses HTTPS. GitHub Pages deploys the root of the default branch.

Where's Wally? / Où est Charlie ? is a work by Martin Handford. This independent checklist does not reproduce the book illustrations.
