# Music Archive

A localhost-only catalogue for physical music, built with SvelteKit 3, Svelte 5, strict TypeScript and plain CSS. Each release has its own stable ID, so different formats and editions can coexist.

## Run locally

Use Node.js 24 LTS or 26 and npm. In PowerShell, from the project directory, run `npm.cmd ci` on first install. Copy `.env.example` to `.env` only if you do not already have an environment file.

| Private setting | Value |
| --- | --- |
| `GOOGLE_APPLICATION_CREDENTIALS` | Absolute path to the service account JSON outside this repository. Forward slashes work on Windows. |
| `GOOGLE_SHEETS_ID` | The spreadsheet ID from its URL |
| `MUSICBRAINZ_CONTACT` | Contact URL or email for the MusicBrainz user agent. Defaults to the maintainer’s GitHub profile. |

Enable the Google Sheets API for the service account project and share the spreadsheet with that account as Editor. Keep it private. Restart the server after changing the environment.

Run `npm.cmd run dev` and open [localhost:5173](http://localhost:5173). The app uses the configured spreadsheet directly. Saves are live. There is no login, so keep the server bound to localhost.

| Command | Purpose |
| --- | --- |
| `npm.cmd run check` | Generate SvelteKit types and check TypeScript and Svelte |
| `npm.cmd test` | Run focused Vitest tests with isolated fixtures and no network writes |
| `npm.cmd run build` | Build the Node application |
| `npm.cmd run preview` | Preview the production build on localhost |

## Using the archive

- Press `/` to search across both sections. In Collection or Wishlist, combine text, tags and ranges. Click a decade on Home to browse those years.
- Choose **Add release** to search MusicBrainz or enter a release manually. Edition search includes labels, country, media and catalogue numbers where available. Confirm the physical format before saving.
- Use **Mark as owned** on a wishlist entry or choose **Acquire wishlist entry** when a match appears. **Add separate copy** keeps both records.
- Blank prices remain unknown. A zero price counts toward valuation coverage. Dates use the calendar day shown in the sheet.
- Trash is recoverable for 30 days. Confirming permanent deletion removes the entry immediately. Expired entries are purged on archive reads, including startup in the browser and periodic refreshes.

## Storage and external updates

The expected `Library` headings and their order are in [mapping.ts](src/lib/server/sheets/mapping.ts). The app uses the existing A–T schema, ignores rendered cover images and reads the artwork URL. Labels, genres and styles use semicolons. Populated rows need a unique internal ID and a valid status. Schema or ID errors stop writes until corrected.

On first deletion the repository creates `Trash` with the same columns and an ISO UTC `Deleted at` timestamp in column U. Moves and restores copy cells and clear source values in one batch. Rows stay in place to preserve unrelated cells and sheet references. Restored releases return at the end of Library. Statistics and Configuration are untouched.

Reads share a 30-second memory cache. Visible tabs check every minute and on focus. Each write re-reads the source, resolves IDs, checks for conflicts and writes only changed fields. Writes are serialized within one Node process. Sheets has no conditional row lock here. Avoid sorting or moving rows in the brief interval between the fresh read and write. On a timeout, check the latest data before retrying.

## Metadata and artwork

[MusicBrainz](https://musicbrainz.org/doc/MusicBrainz_API/Rate_Limiting) and [Cover Art Archive](https://musicbrainz.org/doc/Cover_Art_Archive/API) need no extra keys. The server spaces MusicBrainz calls by at least 1.1 seconds and prioritizes interactive searches over missing covers. Album choices can import genres. Review community-supplied data before saving.

Existing artwork URLs take precedence. Missing covers can trigger artist and title searches against MusicBrainz. The app caches matching group IDs under ignored `.cache/covers` and requests thumbnails from Cover Art Archive. These display lookups never write to Library. Ambiguous matches, unavailable services or missing images can leave a placeholder. Paste a preferred official HTTPS artwork URL in the editor.

New Apple artwork searches are omitted because of the [iTunes promotional-use conditions](https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/iTuneSearchAPI/index.html). Discogs IDs are supported manually. Discogs API search and Last.fm statistics are future integrations.

## Code map

- `src/lib/music` holds release types, browsing rules, matching and the metadata interface.
- `src/lib/components` contains the shared browser, forms and dialogs. `src/style.css` holds theme tokens.
- `src/lib/server/library.ts` defines use cases and the repository contract. The Sheets implementation and all cell coordinates live in `src/lib/server/sheets`.
- `src/lib/server/metadata` implements provider requests, caching and throttling. `src/env.ts` and `src/lib/server/config.ts` configure the private runtime.
- `src/routes` contains the archive pages and JSON endpoints. `test` covers the domain, boundary validation, sheet requests and provider mapping.
