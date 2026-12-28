# Catalog requests

Readers use the header’s lightbulb (“Any ideas?” / “Une idée ?”, icon only on small screens), or the request button in the catalog.
The form is bilingual and selects catalog defaults rather than personal edits.
Names and titles are limited to 80 characters; a new edition needs a valid ISBN.
A preview shows the public data. A verified Firebase account and connection are
required for submission. A request remains pending until GitHub confirms an issue;
the latest status can be refreshed in the form. Requests do not modify the catalog.

## Activation (maintainer only)

The feature fails closed until configured. No service-account key or admin
credential is needed. The relay uses a dedicated Firebase Authentication
email/password account, restricted by its exact UID in Firestore rules. Never use
your personal account or a real user's password. Do not put credentials in the
repository, browser frontend, or issue comments.

1. In Firebase Authentication, create a dedicated email/password account using
   a mailbox controlled by the maintainer and a unique password generated in
   your password manager. Copy its UID. The relay does not need verified email;
   normal reader accounts do.
2. In GitHub repository Settings → Secrets and variables → Actions, set repository
   secrets `CATALOG_RELAY_EMAIL` and `CATALOG_RELAY_PASSWORD` for that account.
   Do not expand repository-wide default workflow token permissions; the relay
   workflow specifies its own narrowly scoped `issues: write`.
3. Review, test and publish the repository's `firestore.rules` to the actual
   Firebase project. Existing user rules are unchanged. Test unauthenticated,
   unverified, cross-user, invalid, and rate-limited writes with the Rules emulator
   or simulator before enabling the queue.
4. In Firestore console, create `catalogRequestConfig/relay` with `uid` (string,
   dedicated UID) and `enabled` (boolean, true). Only admin console access can
   write this document. To pause submissions and processing, set enabled false.
5. In GitHub Actions, manually run **Catalog request relay** on master after
   activation; verify the workflow with a controlled test request and close
   the test issue. Confirm status links and normal account sync. Do not claim
   end-to-end availability until this succeeds.

The worker signs into Firebase with the ordinary Auth REST API and uses its
Firebase ID token (rules apply); it does not use a privileged Google IAM token.
Only the relay UID can list the request queue or update processing status.
Readers can read their own request IDs and the latest request pointer; writes
must atomically create a pending request and advance the 30-minute per-account
limit. Malformed requests are denied by rules or rejected by the worker against
the repository's canonical catalog. Public issues contain no UID, email, score,
or private library. Requests and their timestamps remain in Firestore for
status and duplicate handling; do not include personal data in names/titles.

The workflow runs twice an hour and can be dispatched manually. GitHub may delay
or disable scheduled workflows on inactive public repositories; this is not a
real-time delivery guarantee. It scans at most ten pending requests per run and
creates at most 20 new issues per UTC day. A normalized fingerprint in each issue
body deduplicates requests across accounts, including closed issues. Do not
remove the fingerprint or the enhancement label from these issues. On failure,
queued requests remain pending; rerun the workflow after resolving the error.
Public GitHub Actions standard runners and Spark quotas are used, not paid
Firebase Functions. Monitor Auth, Firestore and Actions usage; do not enable
billing automatically. Disable the queue in case of abuse. No automated catalog
change or development trigger is associated with a public request.

## Tests

`npm test` exercises the shared schema, ISBN checksum and normalization,
catalog identities, issue serialization, duplicate detection and bounded
delivery with mocked network operations. Firestore emulator and a real delivery
test are still required for production activation.
