# Catalog notifications (Spark)
 
The header bell uses authenticated, paginated catalog reads; it does not require
FCM. Read state and up to 100 observed status events are saved separately for
each account on each device. History may coalesce transitions between refreshes.
The UI refreshes every two minutes while visible, on reconnect and on request
actions. Push is optional and requires a verified account and browser permission.

## Production activation checklist

1. Deploy the application and publish the reviewed `firestore.rules` to the
   project's default database. Leave `catalogRequestConfig/relay.pushEnabled`
   absent or false until all setup is verified. Existing catalog behavior is
   unchanged while disabled.
2. In Firebase project settings / Cloud Messaging, generate **Web Push
   certificates** (VAPID). Store only the public key as
   `catalogRequestConfig/relay.pushVapidKey` (string). The existing config is
   readable by authenticated users; never store the private key there.
3. Enable FCM HTTP v1, Security Token Service and IAM Credentials APIs if needed.
   Use a dedicated service account and a custom project role containing only
   `cloudmessaging.messages.create`. Do not grant Owner, Editor, Firebase Admin,
   Firestore, or access to users/scores. Do not generate a service account key.
4. Configure Google Cloud Workload Identity Federation for GitHub's OIDC issuer
   `https://token.actions.githubusercontent.com`. Use a dedicated pool and provider
   with default audience. Map `google.subject=assertion.sub`, immutable numeric
   repository/owner IDs, ref and workflow_ref. Restrict provider condition to
   the repository ID **1512537783**, owner ID **3785844**, ref
   `refs/heads/master`, and workflow_ref
   `BenoitFlorimond/mon-carnet-charlie/.github/workflows/catalog-notifications.yml@refs/heads/master`.
   Grant only the provider's repository-ID principalSet
   `roles/iam.workloadIdentityUser` on this dedicated service account.
   Configure Actions repository variables `PUSH_WIF_PROVIDER` (full resource
   name without leading //iam.googleapis.com/) and `PUSH_SERVICE_ACCOUNT` (email).
   The worker exchanges the ephemeral GitHub OIDC token for a 15-minute FCM
   token; no private key is checked in or stored in GitHub.
5. Turn on `pushEnabled` (boolean). On a supported device, sign in with a
   verified account, open the bell and explicitly enable notifications. Run
   the catalog notification delivery workflow manually to verify. Test an
   authorized request and moderation/status transition on a test account; do
   not create fictitious public issues. Test unsubscribe, switching accounts,
   and background click-through. Never claim successful device delivery solely
   from the workflow's success.

## Data flow and limits

New requests, moderator decisions and relay lifecycle transitions atomically
enqueue a minimal state event; Firestore checks the corresponding request
transition and account. The separate notification worker reads up to 20 queued
events, targets at most five private device slots per recipient, sends only
generic localized data payloads, and marks a completed event with a write
precondition. A retry reuses a notification tag; a crash between send and
completion may result in a repeated delivery. Affected events remain queued
on transient failures. Inactive device registrations older than 30 days are
ignored and may be replaced; events older than seven days are retired.
Registration tokens and internal account IDs never appear in GitHub issues or
notification payloads. The relay account can query bounded device slots under
a known UID; the sender service account has only FCM sending permission.
Local binding is cleared at sign-out or opt-out; the background worker
suppresses data payloads for a different or disabled binding. Remote removal
is best-effort if offline. Notification events already marked complete are
not replayed on new devices.

The worker runs after a successful catalog relay run, independently on a
ten-minute GitHub Actions schedule, and on manual dispatch. This is not a
real-time delivery guarantee; GitHub may delay or drop scheduled runs.
FCM is no-cost; Firestore reads/writes still consume the project's free
quotas. Browser notification permission, supported Push API, network access,
and a verified signed-in account are required. No paid Functions or billing
account is required. Old cached clients that predate this feature won't
enqueue events; refresh the application.

To pause delivery, set `pushEnabled=false` and leave in-app notifications
available. No change to reader progress or authentication rules is needed.

### Moderator service dashboard

The moderation dialog reports the latest successful or failed publication and push runs, marking an interval above 30 minutes as late (not a delivery SLA). Push writes aggregate-only telemetry to `catalogRequestHealth/push` after each enabled run, including empty queues; it retains the last successful time. The queue report is a sample of at most 20 pending events (20+ means the sample filled), with the oldest observed time. Moderator request counts scan at most 100 per status on explicit refresh. The dashboard does not use external monitoring and cannot send an alert when Actions itself is unavailable. Access to push telemetry is confined to the moderator and existing relay; deploy the matching Firestore rules before enabling this worker.
