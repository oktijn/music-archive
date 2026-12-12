# Music Archive v0.3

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
| `PREVIEW_DIR` | Optional private clip folder, default `.local/previews` |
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

## Browsing and editing

The logo returns home. Switch between Collection and Wishlist, then choose a format. Search lights up matches in place. Genre and style filters narrow the shelves. Hover or focus to pull a case out. Use left and right arrows within a row and Enter for details. Tap once to preview and again to open. Click a cover to enlarge it. Escape or a click outside dismisses the active viewer or details.

**Edit collection** exposes Add release, Trash and release management. Search MusicBrainz or enter a release manually. Use **Mark as owned** or **Acquire wishlist entry** to keep an existing ID. Confirm **Add separate copy** to keep both. Blank valuations stay unknown. A zero value counts as valued.

Two actions are also available while browsing. **Replace cover** accepts still JPEG, PNG or WebP up to 12 MiB and 36 megapixels. **Catalogue notes** on Home accepts missing descriptive fields, with owned copies first. Skip lasts for the current visit. A conflicting save requires a refresh and review.

## Name that track

Choose Collection, Wishlist or both. Enter any combination of song, artist and album. Genre, style and decade hints light up when available. Zero, one, two or three hits award 0, 1, 2 or 6 points. Any hit extends the streak. Results persist in this browser’s local storage, separately for each origin.

The game uses **short local clips you have permission to play and analyze**. No recordings are bundled. Create `manifest.json` in the preview directory alongside the clips. Use the internal release ID from column P, not a row number or MusicBrainz ID. Replace these illustrative values.

```json
[
  {
    "releaseId": "MA-example",
    "file": "excerpt.wav",
    "title": "Song name",
    "artist": "Track artist",
    "titles": ["Alternate title"],
    "artists": ["Artist alias"],
    "albums": ["Alternate album title"]
  }
]
```

Only `releaseId`, `file` and `title` are required. The artist defaults to the release credit. Use a simple filename and a browser-decodable WAV, MP3, M4A, OGG or FLAC clip of 0.5–45 seconds, up to 12 MiB. The server selects a matching entry and keeps the answer until submission. The browser attempts playback when permitted. Press Play if autoplay is blocked. Web Audio drives the vector display. With no compatible clips the game offers **silent clues** from available tracklists and labels the animation as idle. Missing clues remain unavailable.

The app discards streaming preview URLs from listening responses. [Spotify’s policy](https://developer.spotify.com/policy) excludes quiz games. [Apple’s promotional preview terms](https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/iTuneSearchAPI/index.html) do not provide a game or visualization license. Additional authorized sources can implement `PreviewProvider`.

## Listening data

The server reads the configured public profile using the [Stats.fm API](https://api.stats.fm/docs/). No paid API key is required. The profile must permit these reads. The [service terms](https://web.stats.fm/terms) and data rights apply. Keep this dashboard personal and private.

- Activity uses actual daily `durationMs`, explicit epoch-millisecond `after` and `before` parameters and `Europe/Amsterdam`. It validates local midnight keys, including daylight-saving changes. The previous Monday–Sunday week is complete. This week runs through the latest check.
- Genre meters use the same current-week boundaries and ranked tag durations. Tags can overlap. Their durations do not add up to unique listening time.
- The recent feed can merge repeat plays and is limited to 50. It has no documented paging for this endpoint. The dashboard displays eight. It never extrapolates weekly totals from that sample.
- Requests share a five-minute cache and a conservative 1.3-second spacing. No fixed public quota was identified. The client respects throttling, flags stale or partial readings and rejects unexpected daily ranges. Upstream schemas and access can change.

## Independent metadata worker

The worker runs without a browser or development server. Start with a dry run. The default is read-only, even if `--dry-run` and `--apply` are combined. Dry runs do not advance retry history. The default limit is 12 records. Output includes a short hashed identifier, fields found, unresolved fields and verified write counts.

Owned releases come first. The worker verifies artist, title, known year and type against MusicBrainz and checks artwork availability. Group IDs, original year, type and descriptive tags can be filled from a confirmed group. A conservative list classifies specific supplied tags as styles without inventing parent genres. Stats.fm may supply genre tags when a recent album ID and its artist and title match. Its streaming track IDs, artwork and dates do not verify a physical edition.

Label lookup requires a saved, matching edition. Optional Discogs support reads private extracts of openly licensed catalogue data, one `<Discogs release ID>.json` per release with integer `id`, strings `artist` and `title`, and string arrays `genres`, `styles` and `labels`. The app does not import [restricted Discogs API content](https://support.discogs.com/hc/en-us/articles/360009334593-API-Terms-of-Use). Unverified labels, identifiers and covers remain blank. The worker never guesses financial data, dates of acquisition, pressing years or formats.

Apply mode batches up to five candidates, resolves current IDs, skips changed identities and populated targets, then reads back the written values. Unchanged unresolved entries back off exponentially from two hours to 30 days. Changes to a release make it eligible again. The worker and application share local write locks and provider clocks. Sheets has no atomic conditional row lock. Avoid external row moves during writes. Refresh and verify after a timeout.

### Scheduling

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

## Code and rights

`src/lib/music` holds rules and contracts. `src/lib/components` and `src/style.css` implement the room, controls and display. `src/lib/server` separates repositories, providers, artwork, the game and enrichment. `src/routes/api` handles server boundaries. `scripts/enrich.ts` runs the worker. `test` contains fixture-based checks.

MusicBrainz contributors provide metadata under the [MusicBrainz data licenses](https://musicbrainz.org/doc/About/Data_License), including [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/) for supplementary data. [Cover Art Archive](https://musicbrainz.org/doc/Cover_Art_Archive/API) supplies matching artwork. Third-party assets and dependencies retain their respective rights and licenses.

Copyright © 2026 Tijn. All rights reserved. See [LICENSE](LICENSE).
