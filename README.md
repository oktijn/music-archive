# Music Archive v0.6

A personal catalogue of physical music. SvelteKit, Svelte 5, strict TypeScript and CSS run on Node. Google Sheets remains the authoritative library. **Edits are live.** There is no login. Keep the application on loopback.

## Installation

Use Node.js 24.12+ or 26 and npm. In PowerShell, from the project directory, run `npm.cmd ci`. If needed, copy `.env.example` to `.env`. Preserve any existing environment file. Enable the Google Sheets API, grant the service account Editor access to the private workbook and keep its key outside the checkout.

| Private setting | Purpose |
| --- | --- |
| `GOOGLE_APPLICATION_CREDENTIALS` | Absolute service account JSON path. Windows paths can use forward slashes. |
| `GOOGLE_SHEETS_ID` | Spreadsheet ID |
| `MUSICBRAINZ_CONTACT` | Optional contact URL or email for the user agent. Defaults to the maintainer’s GitHub profile. |
| `STATSFM_USERNAME` | Optional public profile username. Leave blank to disable Stats.fm. |
| `ARTWORK_DIR` | Writable cover folder, default `.local/artwork` |
| `DISCOGS_DATA_DIR` | Optional folder of open catalogue extracts for matching saved Discogs IDs |

Keep custom directories outside the public checkout. Restart after changing settings. Run `npm.cmd run dev` and open [localhost:5173](http://localhost:5173).

| Command | Purpose |
| --- | --- |
| `npm.cmd run check` | Check Svelte and TypeScript |
| `npm.cmd test` | Run isolated Vitest tests |
| `npm.cmd run build` | Build the Node application |
| `npm.cmd run preview` | Preview the production build on localhost |
| `npm.cmd run enrich -- --dry-run --limit 6` | Preview enrichment for up to six eligible releases |
| `npm.cmd run enrich -- --apply --limit 12` | Write verified missing fields to Sheets |
| `npm.cmd run enrich -- --apply --watch` | Run an immediate pass and repeat hourly while this process is running |

## Browsing and editing

Use **← / A** and **→ / D** to move through Home, Collection and Wishlist, wrapping at either end. **1**, **2** and **3** go directly to those destinations. Use the header menu or swipe horizontally on touchscreens. Shortcuts pause during input, dialogs and Settings. Focused spines keep their own arrow keys. The first-visit tip is remembered in this browser. Settings repeats the shortcuts.

The fixed header sits above one scrollable room. Its camera moves the wall, floor and furniture together. On route changes the room keeps the same distance from the bottom when possible and eases to the nearest position on shorter pages. The three URLs support browser history and reduced motion.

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

## Room settings

Choose **Settings → Room customization**. Pick a wall or floor slot and select an object or **Empty**. Clear an object to move it. Each furniture asset, framed release and the window can appear once. Change the view in Settings and open or close the window in the room. Floor pieces can be partly outside the viewport.

**Account** holds a local display name and optional portrait. Choose a still JPEG, PNG or WebP up to 2 MiB and 36 megapixels. The server re-encodes it as a WebP up to 320 px. This profile is shared across browsers using this installation. The lamp lights only for changed preferences. **Save** commits both tabs. **Cancel** or Escape discards changes. Version, copyright, last database check and **Refresh database** live at the bottom of Settings.

- Back up Git-ignored `.local/room.json`. The [preferences repository](src/lib/server/room.ts) stores a version 2 envelope with [RoomConfig](src/lib/room/configuration.ts) v1 under `config` and `{displayName,picture}` under `profile`. The picture is an optional data URL. Legacy files are read in memory and upgraded on the next save. Retired console slots and repeated placements after the first are cleared. Missing files use white walls and concrete. Invalid or newer versions stay untouched. Saves check album ownership and revision before atomic replacement. Reload after a conflict. An ineligible mounted release disappears on archive refresh.
- The [decoration catalogue](src/lib/room/catalogue.ts) separates stable IDs, names, categories, compatible levels, full canvas ratios, scale, assets and interaction rules from saved choices. Lower objects align to the floor. Upper objects align to the wall. Future availability rules can filter this catalogue and extend the same validation function. There are no unlocks or accounts.
- To add furniture, place an authorized transparent PNG under `assets/interior/<asset>.png` and register its ID in the catalogue. For the existing 1080-pixel-high exports, add the original width to the appropriate category list. Other assets can specify their full width/height ratio directly. Keep each category’s shared scale and transparent padding. For a real framed painting, add a `painting` entry with level `upper`, asset basename, scale and ratio. No paintings were supplied. Framed records reuse the artwork cache.
- `npm.cmd run interior` checks source ratios and generates WebP room images (up to 1440 px) and thumbnails (up to 240 px) under ignored `static/interior`. Dev and build run it automatically. Originals are preserved. The view and both casement images use the same 1280 × 1120 canvas, layer bounds and scaling. Keep those dimensions when adding views.
- The [miniature registry](src/lib/room/miniatures.ts) loads transparent PNGs from `assets/mininterface`. Home uses `home.png`, Collection uses `shelf1.png` and the first active wish’s stable ID selects a variation from shelves 2–9. Vite explicitly allows this folder and watches the imports. If a Windows editor locks a file during a rename, finish saving and restart dev if needed. No polling is required.
- Finish names live in the catalogue. The matching `data-wall` and `data-floor` rules in `src/style.css` drive both miniature and room surfaces. Surface textures and wear details are original procedural assets. Interior PNGs are project-supplied. Confirm redistribution permissions before publishing those files.

## Guess the album

The amplifier’s vector display is decorative and uses no audio. It pauses outside the viewport and respects reduced motion. The album game sits below the listening log. No preview files, streaming credentials or audio permissions are needed.

Choose Collection, Wishlist or both before the first guess. Type a title or artist to open the scrollable list below the input, select an album and submit. Arrow keys and Enter also select a result. **Skip** and an empty submission both use an attempt. The six clues are cumulative.

1. Genres and styles
2. Original year
3. A single representative cover color
4. Up to three track titles, preferring non-title tracks
5. A heavily defocused cover
6. Artist

The [image service](src/lib/server/artwork/hint.ts) reduces trusted cached artwork to 1×1 or a blurred 7×7 before delivering hints. Unavailable images leave a message. The game shows the complete cover only once a round ends.

A correct selection earns 6, 5, 4, 3, 2 or 1 point by attempt. Six misses reset the streak. Rounds are unlimited. Scores, attempt counts and recent picks use a separate browser storage key per origin (`music-archive:albums:1`). The earlier audio quiz’s stored data and any private clips are untouched.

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

Apply mode batches up to four candidates, resolves current IDs, skips changed identities and populated targets, then reads back the written values. Unchanged unresolved entries back off exponentially from two hours to 30 days. Changes to a release make it eligible again. The worker and application share local write locks and provider clocks. Sheets has no atomic conditional row lock. Avoid external row moves during writes. Refresh and verify after a timeout.

For a first backlog, increase `--limit` to cover the archive. After a temporary provider failure, `--retry-transient` allows a retry after two minutes without bypassing the shared provider clock. Unmatched and conflicting identities keep their normal backoff. When only a label is missing and no edition can be checked, use Catalogue notes. The worker skips such records.

### Scheduling

Starting the web app does not schedule writes. For a foreground worker run `npm.cmd run enrich -- --apply --watch`. Leave the terminal open. Ctrl+C requests a stop and the current batch can finish. Each pass reads the latest sheet and releases its lock before waiting. A fatal error stops the process for review. Run one scheduling method at a time.

On Windows, use Task Scheduler with an hourly trigger, **Do not start a new instance**, the project directory as **Start in**, the absolute path to `node.exe` as **Program**, and these arguments after reviewing the dry run.

```text
--env-file-if-exists=.env scripts/enrich.ts --apply --limit 12
```

Use a local account with access to the key and data directories. Retire the earlier enrichment automation when switching to scheduled writes. Neither a scheduled task nor an automation change is performed by installing the app.

On a future NAS, build for that platform with native Sharp dependencies. Run the server and worker from the same directory with shared persistent `.local` and `.cache` paths. A sample hourly cron entry follows.

```cron
15 * * * * cd /srv/music-archive && /usr/bin/node --env-file-if-exists=.env scripts/enrich.ts --apply --limit 12 >> .local/enrich.log 2>&1
```

Create `.local` first and rotate logs. For the built Node server set `HOST=127.0.0.1`, `PORT=3000`, `ORIGIN=http://127.0.0.1:3000` and `BODY_SIZE_LIMIT=13M`. Run `node --env-file=.env build/index.js`. Add access control before exposing the service to other devices.

## Compatibility and backups

- [Sheets mapping](src/lib/server/sheets/mapping.ts) retains Library A–T. L and M are reserved, unused legacy columns. Leave their headers in place. Labels, genres and styles use semicolons. Column A contains the image formula, P the stable ID and T the external artwork URL. Statistics and Configuration are untouched.
- Trash adds a UTC deletion timestamp in U. Moves and restores copy live values and formulas and clear only the source cells. Restore is available for 30 days. Archive reads purge expired records. Permanent deletion requires confirmation.
- Reads share a 30-second memory cache. Visible tabs check every minute and on focus. **Refresh database** forces a read. Writes check fresh records and update only changed cells.
- Back up the sheet, `.local/artwork`, private clips and `.local/enrichment.json`. Uploads use hashed internal IDs and override remote art without writing local URLs into Sheets. Replacements invalidate derivatives and spine colors. Files remain on disk after permanent deletion. Preserve IDs on migration.
- `.local/locks` coordinates processes. If a crash leaves a lock, verify its recorded process has stopped and no worker or server is using it before removing that specific lock. The private, rebuildable `.cache` contains listening data, cover matches, tracklists and image derivatives. Browser storage holds spine colors and scores.
- Matching and tracklist caches retain results for 30 days and misses for one day. Hovering briefly warms a single tracklist. Details prefer a specific MusicBrainz release. A fallback album list uses an early official edition and may differ from your copy. Runtime requires all durations.

## Public deployment

**Keep this installation private.** The server trusts one local operator. Anyone with access can read and modify the archive. See the [readiness assessment](PUBLIC-READINESS.md) for the ownership map, access controls, provider obligations and a staged PostgreSQL migration. There is no public account or database migration in v0.6.

## Code and rights

`src/lib/music` holds rules and contracts. `src/lib/components/room` places the amplifier, shared shelf browsers and scenery along one persistent wall. Material tokens in `src/style.css` separate walls, floors, walnut and metals. The game rules and scoring are in `src/lib/music/game.ts`. `src/lib/server` separates repositories, providers, artwork and enrichment. `src/routes/api` handles server boundaries. `scripts/enrich.ts` runs the worker. `test` contains fixture-based checks.

MusicBrainz contributors provide metadata under the [MusicBrainz data licenses](https://musicbrainz.org/doc/About/Data_License), including [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/) for supplementary data. [Cover Art Archive](https://musicbrainz.org/doc/Cover_Art_Archive/API) supplies matching artwork. Third-party assets and dependencies retain their respective rights and licenses.

Copyright © 2026 Tijn. All rights reserved. See [LICENSE](LICENSE).
