# French and English interface

The language selector is a device-local UI preference, French by default. It
does not change ownership, book IDs, ISBNs, scores, backups, account data or
the physical edition's language. Existing French editions retain their printed
French titles. English catalog scene labels are descriptive translations of
the existing partial templates, not verified printed English edition titles.

Template labels are resolved for display from stable book, page and item IDs
and are translated only when their stored value still matches the canonical
template. Unchanged translated values in editors are not written back.
Custom or legacy records that cannot be positively identified as template
content are intentionally left untouched. The progress schema and cloud
merge semantics are unchanged. French and English clients can share scores.
New user-entered names remain exactly as entered.

Both language resources and manifests are cached by the service worker.
The English manifest uses the same app identity, scope, start URL and icons
as the French one. Installed app name refresh is controlled by the browser
and operating system; existing home-screen shortcuts may retain their former
name. Firebase Auth receives the current UI language when signing in.
