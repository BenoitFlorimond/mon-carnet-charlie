# Contributing to Mon carnet Où est Charlie

Thanks for helping improve this independent reading companion. Start with an issue
before large changes, and check whether an existing request covers the same topic.

## Catalog contributions

- Identify the physical edition using its ISBN, country/language and publication year.
- For a correction, identify the spread and exact target, old value and proposed value.
- Use authoritative bibliographic/publisher sources or observations from your own copy.
  Cite sources, distinguish verified facts from provisional checklists, and do not
  submit copyrighted book scans, copied artwork, puzzle solutions or character locations.
- Do not change stable book, page or target IDs without a specific migration plan.
  Preserve user ownership, custom edits, findings and existing account/backups.
- Keep edition variants independent; reuse the original album family icon when appropriate.

## Development workflow

1. Open a GitHub issue with a clear scope and acceptance criteria.
2. Branch from `master`. Keep each change focused; use English for code,
   identifiers, comments, commits, issues and pull requests.
3. Preserve French and English interface strings; test both. Use semantic HTML,
   readable labels, accessible controls, responsive layouts and reduced-motion support.
4. Run `npm test` (Node.js 20+); run the app with `npm start` (Python 3).
   Add regression tests for changed logic, migration paths and edge cases.
5. If cached assets change, bump the relevant query versions and service worker
   shell cache. Confirm both online and offline behavior.
6. Open a pull request referencing the issue and explain the tests, behavioral
   changes and any outstanding setup. Wait for automated security checks and
   maintainer review. Never add a development/deployment trigger to public
   submissions or let an untrusted request modify code automatically.

For a catalog request created by the relay, add the repository label **catalog: in progress** (or assign the issue) when development starts. After the correction is deployed and verified on GitHub Pages, add **catalog: deployed** and close the issue as completed. Do not apply that label to rejected, duplicate or unverified changes. Remove it if the deployment is rolled back; reopening immediately returns the request to an active state. The issue event triggers the private lifecycle synchronization. See [catalog request setup](docs/catalog-requests.md).

## Privacy and security

Never commit credentials, private tokens, user backup files or account data.
Use safe text rendering rather than inserting user content as HTML. The production
Firebase project has live reader data: use a separate test project/emulator for
cloud/rules work, verify least privilege and avoid changing billing or rules
without maintainer approval. Report potential vulnerabilities privately through
GitHub's security reporting if enabled or contact the maintainer; do not publish
secrets, live user data or exploit details in public issues.

A public GitHub repository does not automatically grant a license to redistribute
its code or artwork. No explicit license has yet been selected; discuss licensing
with the maintainer before copying or reusing the project beyond GitHub's normal
contribution workflow.

Synthetic `[TEST]` issues labeled `test` are pipeline checks, not catalog
correction requests. Never change catalog data, assign a deployment label, or
start implementation based on these issues. Closing as completed finishes a test.
