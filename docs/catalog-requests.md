# Catalog requests

Readers use the header’s lightbulb (“Any ideas?” / “Une idée ?”, icon only on small screens), or the request button in the catalog.
The form is bilingual and selects catalog defaults rather than personal edits.
Names and titles are limited to 80 characters; a new edition needs a valid ISBN.
A preview shows the public data. A verified Firebase account and connection are
required for submission. A request remains pending until reviewed by the moderator; approved requests wait for GitHub, and rejected requests are not published. Open My requests in the form to browse and refresh the full private history in pages of 20. Requests do not modify the catalog.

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
4. For an existing installation, merge the new worker first (it fails closed until moderation is configured). Publish the reviewed rules. Create `catalogRequestAdmin/role` with `uid` (string, the maintainer’s **verified app account UID**, not the technical relay UID). Only the console administrator can write this document. In `catalogRequestConfig/relay` retain `uid` (technical UID) and `enabled` (boolean), and add `moderationEnabled` (boolean, true). Never expose a password or GitHub token. The moderator can read submitted request records (including their internal owner identifier), but never other users’ score documents. The relay can read and process only approved records. To pause submissions and processing, set enabled false.
5. In GitHub Actions, manually run **Catalog request relay** on master after
   activation; verify the workflow with a controlled request approved by the moderator and close
   the test issue. Confirm status links, health and normal account sync. Verify an automatic run too. Do not claim
   end-to-end availability until this succeeds.

The worker signs into Firebase with the ordinary Auth REST API and uses its
Firebase ID token (rules apply); it does not use a privileged Google IAM token.
Only the moderator can review pending requests; only the relay UID can process approved requests and record delivery results.
Readers can read their own request IDs and private history (ownerUid equality query, limit 20), as well as their rate-limit pointer; writes
must atomically create a pending request and advance the 30-minute per-account
limit. Malformed requests are denied by rules or rejected by the worker against
the repository's canonical catalog. Public issues contain no UID, email, score,
or private library. Requests and their timestamps remain in Firestore for
status and duplicate handling; do not include personal data in names/titles.

## Moderation and monitoring

Sign in with the configured verified moderator account, open Settings → Catalog requests. Review the structured content and approve or reject it. Approval immediately opens the approved queue with a confirmation and a manual publication shortcut. Filter pending, approved, published or rejected requests; use pagination and refresh. Only the moderator receives this menu from a successful server-side role check. Firestore rules enforce access even if a visitor modifies the UI. Approval is irreversible in-app (it queues delivery), so review carefully. Rejection does not delete the record. Invalid or obsolete catalog payloads can be rejected without publishing. Existing sent records stay sent.

Health displays the last relay run recorded in `catalogRequestHealth/relay`, its result and counts. A missing heartbeat or one older than 30 minutes is a warning; authentication or infrastructure failures may prevent writing a heartbeat. The GitHub Actions shortcut opens the actual workflow; use **Run workflow** on `master` to process approved requests. This requires repository maintainer access and does not embed a token in the PWA.

The workflow is scheduled every ten minutes and can be dispatched manually. GitHub may delay
or disable scheduled workflows on inactive public repositories; this is not a
real-time delivery guarantee. It scans at most ten approved requests per run and
creates at most 20 new issues per UTC day. A normalized fingerprint in each issue
body deduplicates requests across accounts, including closed issues. Do not
remove the fingerprint or the enhancement label from these issues. On failure,
approved requests remain queued; rerun the workflow after resolving the error.
Public GitHub Actions standard runners and Spark quotas are used, not paid
Firebase Functions. Monitor Auth, Firestore and Actions usage; do not enable
billing automatically. Disable the queue in case of abuse. No automated catalog
change or development trigger is associated with a public request.

## Tests

`npm test` exercises the shared schema, ISBN checksum and normalization,
catalog identities, issue serialization, duplicate detection and bounded
delivery with mocked network operations. Firestore emulator and a real delivery
test are still required for production activation.
