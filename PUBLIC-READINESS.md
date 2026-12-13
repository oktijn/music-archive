# Public readiness · v0.6

**Private use only.** The app has one library, one server-side profile and one room. No endpoint authenticates a person. Edit mode controls presentation. Same-origin write checks, revision checks and the Google service account provide no per-user authorization. Anyone who can reach the server could read private history and collection data. Keep it on loopback.

## Ownership map

| Current boundary | Scope needed before sharing |
| --- | --- |
| [MusicRepository](src/lib/server/library.ts) and its process cache serve one workbook, including wishes, acquisitions, valuations, trash and corrections from Catalogue notes. | Owner-scoped copies and private corrections. Serve a separate, explicitly permitted subset to visitors. |
| [PreferencesRepository](src/lib/server/room.ts) reads one private room and profile, including a re-encoded portrait. | Owner and revision per room. Visibility per profile and room. Only display authorized owned covers. Keep decoration definitions shared and entitlements per owner. |
| Artwork uploads, local overrides and versioned derivatives use release IDs. | Private per-owner object keys and authorized delivery. Keep rights-cleared public metadata separate. Remove originals and derivatives according to retention rules. |
| Scores, recent picks, the guide and spine colors live in browser storage by origin. | Namespace by signed-in user and clear private client caches on sign-out. Offer explicit import of local scores. Verify any rewards server-side. |
| One Stats.fm username in the environment and local listening caches. | Opt-in provider links and owner-bound caches with expiry, disconnect and deletion. Keep history private by default. |
| One enrichment history, retry schedule and set of filesystem locks. | Owner-scoped jobs and idempotent writes, shared provider budgets and safe deduplication of public metadata only. |

## Access and operations

1. Establish an internal user UUID and a unique provider/subject mapping. Verify supported Google or Apple identity flows server-side. For Spotify, validate the account via an authorized profile lookup. Treat a sign-in link separately from consent to access listening data, playlists or playback. Request only the necessary [Spotify scopes](https://developer.spotify.com/documentation/web-api/concepts/scopes). Protect OAuth redirects and tokens, rotate secure session cookies and support revocation.
2. Resolve the principal from the session in a server hook. Scope repository instances and cache keys there. Check ownership or an explicit visibility policy on every endpoint, including images, search, trash, refresh, writes and background jobs. Deny by default and test cross-user isolation following [OWASP authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html). Support private, accepted-friends and public views. Enforce blocks, revocable links and moderation before social discovery.
3. Deploy a production server with TLS, CSRF defenses, request and storage quotas, rate limits, secure headers, redacted logs and monitored backups. Put secrets in restricted storage and restrict service account access. Never expose the dev server, sheet key, private paths or caches. Enforce upload and decode limits before storage. Validate content, re-encode images, restrict outbound hosts and redirects and prevent remote images from tracking visitors.
4. Review rights for every supplied interior, miniature, album image and data source before redistribution. Inventory licenses, attribution, commercial restrictions and provider quotas. Review [MusicBrainz data licenses](https://musicbrainz.org/doc/About/Data_License), artwork permissions, Stats.fm and Discogs terms for the intended service. A successful API call does not grant publishing rights.

## Migration path

Implement a PostgreSQL adapter behind the repository contracts. Keep shared albums and verified editions separate from owner copies with stable legacy IDs, format, acquisition data, value, status, corrections and deletion time. Store ordered tags so primary classifications survive. Link profiles, rooms, placements and uploads to owner IDs. Use foreign keys, transactional revisions and uniqueness constraints on memberships, provider identities and per-room decoration placements. Model friendship requests with two users and an acceptance state.

Snapshot Sheets including formulas and reserved cells, private files and enrichment history. Import a read-only copy under one initial owner. Compare parallel reads by ID, field, tag order, totals, trash expiry and artwork references. Test recovery, concurrent edits, export and deletion with synthetic users. Pause writes and workers for final reconciliation and cutover. Keep the workbook intact for rollback and reconcile any post-cutover changes before reopening it. Provide export and account deletion covering tokens, jobs, files, caches, links and backup retention. No production data has been migrated.
