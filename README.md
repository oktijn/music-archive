# Music Archive v0.7.1

A private, locally hosted SvelteKit application for personal music rooms. PostgreSQL is the only live database. Google Sheets is a read-only import source. Keep the app on loopback while evaluating this release.

## Local setup

Use Node 24.14+ or Node 26 with npm. From the repository root in PowerShell, run `npm.cmd ci`. Copy [.env.example](.env.example) to `.env` only if no local file exists. Never copy secrets into the example. Choose one PostgreSQL setup.

- **Portable Windows** — extract the [EDB PostgreSQL 18 Windows binaries](https://www.enterprisedb.com/download-postgresql-binaries) into the ignored `.local/pgsql` directory with `bin`, `lib` and `share` underneath. Run `npm.cmd run db:start`. For a new cluster, leave DATABASE_URL and BETTER_AUTH_SECRET empty so the helper generates them. The helper uses SCRAM, IPv4 loopback port 55437, an application role named archive, databases archive and archive_test, and private files in `.local`. Run `npm.cmd run db:stop` to stop it. Keep the cluster password and database directory together.
- **Compose for development** — set a strong POSTGRES_PASSWORD and run `docker compose up -d db`. The volume persists across restarts. Create a non-superuser login for the app and make it owner of the empty archive database using a private administrator session. Set DATABASE_URL to `postgresql://<role>:<url-encoded-password>@127.0.0.1:55437/archive`. Use a separate database named archive_test for the integration checks. Keep admin credentials out of the web process. The two setups use the same local port.

Set BETTER_AUTH_URL to `http://127.0.0.1:5173` without a trailing slash. Use a unique random BETTER_AUTH_SECRET of at least 32 bytes. Keep MAIL_MODE set to `local` for testing. Set MUSICBRAINZ_CONTACT to a suitable project contact. Never commit `.env`, the mailbox, database, keys, caches, exports or backups.

```powershell
npm.cmd run db:setup
# Optional v0.6 import goes here, before registering the owner
npm.cmd run dev
```

Open [the local archive](http://127.0.0.1:5173). To use the built server instead, run `npm.cmd run build` then `npm.cmd start`. This launcher binds only to the configured IPv4 loopback port. Stop one server before using the same address for the other. Restart after changing private configuration.

### Upgrading from v0.7

Stop the app, back up PostgreSQL and keep the original database URL and auth secret. Run `npm.cmd run db:setup`, then build and start as above. Do not reimport the archive. Migration 071 updates the username check and adds expiring, one-use link receipts. It stops on an incompatible existing handle without renaming anyone. The existing unique index, ownership, collection, wishlist and room settings stay in place.

## Read-only migration

Skip this section for a new installation. Freeze old writers and stop the v0.6 worker before cutover. Keep the old checkout, local files and an independent backup of the sheet and uploads. Set GOOGLE_APPLICATION_CREDENTIALS to an external service-account JSON path, GOOGLE_SHEETS_ID to the source ID, IMPORT_USERNAME to the owner handle and optionally IMPORT_EMAIL to an address you control. The local mailbox uses a synthetic `<username>@archive.test` address by default. STATSFM_USERNAME seeds only the imported account. ARTWORK_DIR optionally points at the previous private artwork directory.

```powershell
npm.cmd run migrate -- --dry-run
npm.cmd run migrate -- --apply
```

Run both first with DATABASE_URL pointing at a disposable database initialized with `db:setup`. Repeat the dry run and apply on the intended empty database only after checking the comparison. The [importer](scripts/migrate.ts) reads all four tabs in formula and value modes with a read-only scope. It writes and rereads a private snapshot in `backups/`, preserving the old Statistics, Configuration, artwork formulas and reserved columns. The sheet remains unchanged. Library A–T and Trash A–U are [validated and mapped](src/lib/server/sheets/mapping.ts). Catalogue note completions are the existing release metadata. Stable IDs, acquisition data, deletion timestamps, local artwork associations, retry history, profile and room are compared during the transaction. An unexpected source change or failed comparison aborts it. A dry run rolls back database changes. A repeat import checks the original import marker and refuses divergence instead of merging new edits. Keep the original media directory separately from the JSON snapshot.

After cutover remove Sheets access from the web and worker environments. Keep the migration source offline or read-only. Rolling back to v0.6 requires stopping v0.7 first and reconciling later PostgreSQL edits separately. There is no reverse sync.

## Accounts and email

For a new account choose **Create account** and verify your email. The verification link can be resent after registration or after a correct password on an unverified account.

For an imported account or lost password, start when you have access to the mailbox.

1. Choose **Sign in → Forgot password?** and enter your account email. Local imports default to `<username>@archive.test`.
2. With `MAIL_MODE=local`, open the newest JSON addressed to you in `.local/mail`. Visit the full `url` privately, including the fragment. No real email is sent. Check the subject and `expiresAt` (UTC).
3. If prompted, click **Verify email** within an hour. Imported users receive a new password setup message only after confirming verification. Verified accounts go straight to the password message.
4. Open the **newest** password message, set a password within 30 minutes and choose **Back to sign in**. Use either email or username. If a link expires, restart at step 1. No existing session is needed. A successful reset signs out existing sessions.

Better Auth validates each link. The app keeps a digest, action, account ID and timestamps to distinguish used and expired links. Old receipts are pruned on delivery after seven days past expiry. Pre-upgrade reset links lack receipts and may be reported as invalid. Use a fresh request. Keep this folder confidential and clear expired letters.

Usernames use 3–24 ASCII letters, numbers, underscores or dashes. Letters normalize to lowercase. All room handles live under `/u/` so site route names need no special reservation. Passwords require at least four characters and any one of an uppercase letter, number or special character. Longer passphrases and pasting are supported within the 12,000-byte authentication request limit. **Four characters are weak even with hashing and throttling.** Use a long unique password and review the minimum before public access.

Only switch to MAIL_MODE=resend after verifying your own sender domain and configuring RESEND_API_KEY and MAIL_FROM. Test deliverability, domain authentication, bounces and rate limits privately first.

[Better Auth](https://better-auth.com/docs/concepts/database) manages passwords, OAuth, recovery and database sessions. Sessions use HttpOnly SameSite=Lax cookies, secure on HTTPS, and expire after seven days. Sign out and back in within ten minutes of sensitive changes. Security actions apply immediately. Settings requires an explicit Save for room, privacy and profile changes. Account deletion requires typing DELETE and the current password for password-backed accounts. It removes live records, linked identities, relationships and reports involving the account. Backups and private caches have separate retention.

The startup indicator covers session, profile, library, room assets and camera layout. It does not wait for remote album art. On a connection failure, restore the service and choose **Retry**.

### Optional sign-in providers

Configure client IDs and secrets server-side and restart. Register the exact origin plus the path in each provider console. Missing credentials keep the associated controls disabled. OAuth uses Better Auth’s state and PKCE flows. Identity connections confer no listening permissions.

| Provider | Environment | Callback | Behavior |
| --- | --- | --- | --- |
| [Google](https://developers.google.com/identity/openid-connect/openid-connect) | GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET | `/api/auth/callback/google` | OpenID, email and profile. New users receive an editable generated handle. Link a matching address explicitly in Settings. |
| [Spotify](https://developer.spotify.com/personal/documentation/web-api/reference/get-current-users-profile) | SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET | `/api/auth/callback/spotify` | First connect in a verified account. Later sign-ins resolve the immutable account_id against that connection. No listening scope, provider email or automatic registration. |

The local sign-in assets in `static/identity` come from [Google’s sign-in kit](https://developers.google.com/identity/branding-guidelines) and [Spotify’s design resources](https://developer.spotify.com/personal/documentation/design). Their trademarks and usage conditions remain with their respective owners.

Spotify’s [Personal access restrictions](https://developer.spotify.com/blog/2026-02-06-update-on-developer-access-and-platform-security) include a five-user allowlist and developer Premium requirements. Review the [December tier changes](https://developer.spotify.com/personal/documentation/web-api/references/changes/december-2026) before considering any public integration. Test actual consent, denied consent, linking and unlinking with your own clients. Do not rely on an untested external method as your only recovery option.

## Rooms and privacy

Open a known handle at `/u/<username>`, optionally followed by `/collection`, `/wishlist` or `/overview`. Root destinations show your own archive after sign-in. Room URLs change with usernames. Stable account IDs preserve ownership and social links. Unlisted rooms are visible to anyone knowing the URL, including signed-out visitors. Use **Private room** for owner-only access. Public responses omit financial and acquisition data, saved wishlist formats, trash, listening configuration and owner-only modules. You can independently hide follower and following lists. Counts remain visible. Blocks remove follows and likes in both directions and deny mutual signed-in access. Reports are stored for future review.

Settings opens on Account & Privacy. Upload a still JPEG, PNG or WebP up to 2 MiB and 36 MP. Portraits become 320 px WebP. The bio supports basic Markdown, line breaks and HTTP(S) links. Raw HTML and embedded content are excluded. Customize walls, floors and individual trim variants under Surfaces. In Furniture choose one of eight slots, clear an item before moving it, and select only owned releases for frames. The room allows one window. Use Amplifier Modules to reorder or remove panels. The profile always stays at the bottom. The Save lamp indicates pending edits. Cancel discards them. Version and database refresh are in the footer.

The [catalogue](src/lib/room/catalogue.ts), [module order and trim variants](src/lib/room/modules.ts) and CSS material tokens are separate from room state. Dev and build generate WebP derivatives from authorized originals in `assets/interior`. The [miniature registry](src/lib/room/miniatures.ts) loads the custom previews. Inventory, disabled reward policies and an idempotent audit ledger reserve space for future progression. No rewards are issued.

## Browsing and editing

Use **← / A**, **→ / D**, **1–3**, swipe, drag or the header selector. Escape dismisses the active modal first, then enters overview. Choose a destination to return. Wide rooms support edge panning, dragging and arrow keys. All three stations share one measured coordinate system. The camera moves them together and arrives at the bottom. Each destination limits vertical scrolling to its own furniture. Keyboard shortcuts pause in form controls and dialogs.

CDs and vinyl have separate fixed-height rows. Owned copies always use the physical format. [Wishlist allocation](src/lib/music/formats.ts) runs on the full active wishlist before filters. It keeps an artist together using the majority of their previous per-ID assignments. Ties reduce imbalance. If the split exceeds 56/44, the cheapest whole-artist moves are considered first. A large discography can outweigh that target. Wishlist placement never changes the saved format. New wishes leave it blank. A user must choose the purchased format on acquisition, even for an older wish with a saved format.

Sort within each format by artist, title, year, genre or style. **Group** creates one nameplate per row. [The shelf planner](src/lib/music/shelves.ts) merges neighboring artist or title initials into ranges based on case widths. Initials run A–Z, then `#` for decimal numbers, then `*` for symbols and other initials, including accented letters, ligatures and non-Latin scripts. Descending order reverses that sequence. Other labels list the actual decades or primary tags on the row. Missing classifications stay separate. Filters match all tags.

Two of every five eligible rows use horizontal stacks. A grouped set that fits upright stays together. The planner uses spare width for front-facing covers and occasional leaning cases. Stable IDs determine variations. Sorting, grouping, filters and cabinet width can change the layout. Search only changes illumination.

Hover or focus a case to see the sleeve stand. Use left and right arrows within a row, up and down in a stack, and Enter for details. Tap once to preview and again to open. Click a cover to enlarge it. Escape or a click outside dismisses the active viewer or details.

**Edit collection** exposes Add release, Trash and release management. Choose Collection or Wishlist before or during a MusicBrainz search. The album preview shows retrieved facts read-only. Choose the actual format for a collection copy. **Compare album versions** lists one example per distinct track count or recognized edition description, including bonus or alternate-cover variants when identified. Only choose an example if you recognize it. Track counts alone cannot distinguish every edition. Leave **Album only** selected to avoid attaching a pressing. Manual entry asks for artist and title. Make corrections later in Edit.

Use **Mark as owned** or **Acquire wishlist entry** to keep an existing ID. Confirm **Add separate copy** to keep both. Blank valuations stay unknown. A zero value counts as valued.

Two actions are also available while browsing. **Replace cover** accepts still JPEG, PNG or WebP up to 12 MiB and 36 megapixels. **Catalogue notes** on Home accepts missing descriptive fields, with owned copies first. Skip lasts for the current visit. A conflicting save requires a refresh and review.

Genre and style chips in Catalogue notes and Edit use the [MusicBrainz API](https://musicbrainz.org/doc/MusicBrainz_API). Search locally after typing, select with arrows and Enter, or confirm an exact or unique match. Use × to remove a chip. Clear unconfirmed text before saving. Record labels still use semicolons.

- The server combines the official genre list (`genre/all?fmt=txt`) with positive-vote community tags on the current release group (`inc=tags`). Community coverage is limited to that group. A missing group leaves official genres available. Existing values outside the vocabulary remain editable.
- New manual tags are verified again on save. A provider outage can limit suggestions or prevent a new tag from being verified. Retry after the service recovers. Successful vocabulary lists are cached in `.cache/vocabulary` for 30 days. Requests share the [MusicBrainz rate limit](https://musicbrainz.org/doc/MusicBrainz_API/Rate_Limiting) with search and the worker.

## Guess the album

The amplifier’s vector display is decorative and uses no audio. It pauses outside the viewport and respects reduced motion. No preview files, streaming credentials or audio permissions are needed.

Choose Collection, Wishlist or both before the first guess. Type a title or artist to open the scrollable list below the input, select an album and submit. Arrow keys and Enter also select a result. **Skip** and an empty submission both use an attempt. The six clues are cumulative.

1. Genres and styles
2. Original year
3. A single representative cover color
4. Up to three track titles, preferring non-title tracks
5. A heavily defocused cover
6. Artist

The [image service](src/lib/server/artwork/hint.ts) reduces trusted cached artwork to 1×1 or a blurred 7×7 before delivering hints. Unavailable images leave a message. The game shows the complete cover only once a round ends.

A correct selection earns 6, 5, 4, 3, 2 or 1 point by attempt. Six misses reset the streak. Rounds are unlimited. Signed-in scores are stored per account with a browser fallback. Guest play stays local. The imported owner automatically picks up a higher v0.6 round count from the original browser key when the game mounts on the same origin. Browser storage cannot cross hosts. If the previous address was localhost, temporarily run dev with BETTER_AUTH_URL set to http://localhost:5173 and `npm.cmd run dev -- --host localhost` in that original browser profile, sign in, check the score and return to the regular origin. The old key is retained.

The game prefers well-described records and avoids immediate repeats. Editions sharing a MusicBrainz group count as one album. Otherwise the stable internal ID identifies the answer. Missing clues remain unavailable. This is a local personal game, with no server-side anti-cheating or shared leaderboard.

## Listening data

The server reads the configured public profile using the [Stats.fm API](https://api.stats.fm/docs/). No paid API key is required. The profile must permit these reads. The [service terms](https://web.stats.fm/terms) and data rights apply. Keep this dashboard personal and private.

- Activity uses actual daily `durationMs`, explicit epoch-millisecond `after` and `before` parameters and `Europe/Amsterdam`. It validates local midnight keys, including daylight-saving changes. Stats.fm may omit days with no streams. The server verifies an omitted current day with a separate aggregate. For other gaps it accepts zero only when all known durations sum to the aggregate for the full window. The previous Monday–Sunday week is complete. This week runs through the latest check.
- Genre meters use the same current-week boundaries and ranked tag durations. Tags can overlap. Their durations do not add up to unique listening time.
- The recent feed can merge repeat plays and is limited to 50. It has no documented paging for this endpoint. The dashboard displays eight. It never extrapolates weekly totals from that sample.
- Requests share a five-minute cache and a conservative 1.3-second spacing. No fixed public quota was identified. Each reading retains its own observation time. Errors identify the affected section, including rate limits, service interruptions and invalid responses. Failed readings retry after a minute subject to provider backoff. Successful readings keep their five-minute cache. Upstream schemas and access can change.

## Independent metadata worker

The worker runs without a browser or development server. Start with a dry run. The default is read-only, even if `--dry-run` and `--apply` are combined. Dry runs do not advance retry history. The default limit is 12 records. Output includes a short hashed identifier, fields found, unresolved fields and verified write counts.

Owned releases come first. The worker verifies artist, title, known year and type against MusicBrainz and checks artwork availability. Group IDs, original year, type and descriptive tags can be filled from a confirmed group. A conservative list classifies specific supplied tags as styles without inventing parent genres. Stats.fm may supply genre tags when a recent album ID and its artist and title match. Its streaming track IDs, artwork and dates do not verify a physical edition.

Label lookup requires a saved, matching edition. Optional Discogs support reads private extracts of openly licensed catalogue data, one `<Discogs release ID>.json` per release with integer `id`, strings `artist` and `title`, and string arrays `genres`, `styles` and `labels`. The app does not import [restricted Discogs API content](https://support.discogs.com/hc/en-us/articles/360009334593-API-Terms-of-Use). Unverified labels, identifiers and covers remain blank. The worker never guesses financial data, dates of acquisition, pressing years or formats.

Apply mode uses the PostgreSQL repository, prioritizes owned entries across accounts, rechecks identities and empty fields inside owner transactions and reads back the result. Unresolved entries back off from two hours to 30 days. `--retry-transient` allows retry of transient errors after two minutes. Optional DISCOGS_DATA_DIR must be outside the web root.

```powershell
npm.cmd run enrich -- --dry-run --limit 12
npm.cmd run enrich -- --apply --watch
```

Watch mode repeats hourly until stopped. Alternatively use one hourly Task Scheduler task or NAS cron entry with the project as the working directory and `node --env-file-if-exists=.env scripts/enrich.ts --apply --limit 12`. Share private `.local` and `.cache` between server and worker for locks, request clocks and caches. Run one scheduling method at a time.

## Storage and verification

PostgreSQL stores user accounts, profiles, scores, immutable shared album and edition snapshots, per-owner entries, uploaded cover bytes and retry state. [The repository](src/lib/server/postgres.ts) serializes edits per owner. The server resolves permissions from a verified session before accessing private data. New releases use random internal IDs. Trash remains recoverable for 30 days. Profile edits require a matching revision. Uploaded covers are limited to 12 MiB and 36 MP and re-encoded as WebP.

The private `.cache` holds rebuildable derivatives, tracklists, vocabulary, cover matches and listening reads. Missing covers return an empty response and fallback icon. Negative image entries last 15 minutes. A recently expired negative identity lookup can refresh in the background. Temporary provider failures cool down separately. A replacement changes the image key and the cached spine color.

Run `npm.cmd run check`, `npm.cmd test` and `npm.cmd run build`. For the two-account checks, use an isolated server and test shell with the same environment variables. Set DATABASE_URL to end with `/archive_test`, BETTER_AUTH_URL to `http://127.0.0.1:5187` and MAIL_MODE to `local`. Run `npm.cmd run db:setup`, then `npm.cmd start` after building. In the test shell run `npm.cmd run test:recovery` and `npm.cmd run test:platform` once each. The recovery probe creates its own account, marks just its profile as imported and private, and copies entry references from a test import if present. It advances only that account’s link receipts to test expiry. It never sets verification or password columns. The platform probe covers room permissions, uploads, social features, trash and throttling. Both expect the isolated server above. Wait five minutes before repeating the tests or after other login tests.

Keep the installation private. See [deployment and restore notes](PUBLIC-READINESS.md) before considering another host.

## Code and rights

`src/lib/music` holds rules and contracts. `src/lib/components/room` places the amplifier, shared shelf browsers and scenery along one persistent wall. Material tokens in `src/style.css` separate walls, floors, walnut and metals. The game rules and scoring are in `src/lib/music/game.ts`. `src/lib/server` separates repositories, providers, artwork and enrichment. `src/routes/api` handles server boundaries. `scripts/enrich.ts` runs the worker. `test` contains fixture-based checks.

MusicBrainz contributors provide metadata under the [MusicBrainz data licenses](https://musicbrainz.org/doc/About/Data_License), including [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/) for supplementary data. [Cover Art Archive](https://musicbrainz.org/doc/Cover_Art_Archive/API) supplies matching artwork. Third-party assets and dependencies retain their respective rights and licenses.

Copyright © 2026 Tijn. All rights reserved. See [LICENSE](LICENSE).
