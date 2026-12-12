# Music Archive v0.2

A local catalogue for physical music, built with SvelteKit 3, Svelte 5, strict TypeScript and plain CSS. Each physical copy has a stable ID. Different formats and editions can coexist.

## Run locally

Use Node.js 24 LTS or 26 and npm. From the project folder in PowerShell, run `npm.cmd ci` on first install. Copy `.env.example` to `.env` only if you do not already have one.

| Private setting | Value |
| --- | --- |
| `GOOGLE_APPLICATION_CREDENTIALS` | Absolute path to the service account JSON outside this repository. Forward slashes work on Windows. |
| `GOOGLE_SHEETS_ID` | Spreadsheet ID from the Google Sheets URL |
| `MUSICBRAINZ_CONTACT` | Optional contact URL or email. Defaults to the maintainer’s GitHub profile. |
| `ARTWORK_DIR` | Optional writable folder for uploads. Defaults to `.local/artwork`. Choose a private folder outside the repository if overriding. |

Enable the Google Sheets API for the service account project and share the spreadsheet with that account as Editor. Restart the server after changing the environment.

Run `npm.cmd run dev` and open [localhost:5173](http://localhost:5173). **Saves are live.** Edit mode hides controls during browsing. There is no authentication, so keep the server bound to localhost.

| Command | Purpose |
| --- | --- |
| `npm.cmd run check` | Check TypeScript and Svelte |
| `npm.cmd test` | Run Vitest using isolated fixtures without live spreadsheet writes |
| `npm.cmd run build` | Build the Node application |
| `npm.cmd run preview` | Preview the production build on localhost |

When running the built Node server directly, set `HOST=127.0.0.1`, `PORT=3000`, `ORIGIN=http://127.0.0.1:3000` and `BODY_SIZE_LIMIT=13M` in the process environment. Run `node --env-file=.env build/index.js` from the project directory. The higher request limit allows the full upload size.

## Explore and edit

- **Home** shows collection totals and recent dated acquisitions. Blank values remain unknown. A €0 value counts as valued. Each map dot represents one release. Filled dots are owned and outlined dots are wishlisted. Grouping uses the original decade or the first listed genre or style. Grey dots lack the selected metadata. When more than eight groups exist, the smaller ones share an Other orbit. Motion pauses offscreen and respects reduced motion.
- **Collection** and **Wishlist** share shelves. Hover or focus a spine to preview it. Use the arrow keys within a row and Enter to open details. On touchscreens tap once to preview and again to open. Escape or a click outside dismisses details. Search, genre, style and format filters combine.
- **Edit collection** reveals Add release, Trash and management controls in details. Search MusicBrainz or enter a release manually. Use **Mark as owned** or **Acquire wishlist entry** to keep an existing ID. Confirm **Add separate copy** to keep both.
- **Upload cover** on a saved release accepts a static JPEG, PNG or WebP up to 12 MiB and 36 megapixels. The server validates and re-encodes it as WebP up to 3000 px. Replacing a cover overwrites the local copy. Uploads take precedence over shared URLs.
- **Trash** supports recovery for 30 days. Permanent deletion needs confirmation. Archive reads purge expired entries. **Refresh database** forces a new read. The footer shows the last successful check.

## Storage and external updates

[The Sheets mapping](src/lib/server/sheets/mapping.ts) requires the existing Library headers in A–T. L (wishlist priority) and M (personal rating) are **reserved and unused** for compatibility with external enrichment. Keep their headers in place. Edits skip both cells. New entries leave them blank. Labels, genres and styles use semicolons. Column T holds the artwork URL. Populated rows require a unique internal ID and valid status.

The repository creates Trash on first use with the same headers and an ISO UTC deletion timestamp in U. Moves and restores copy the live cells, including reserved values, and clear the source in one batch. Restores append to Library. Rows stay in place to preserve unrelated cells and sheet references.

Reads share a 30-second memory cache. Visible tabs check every minute and on focus. Each write re-reads the source, resolves IDs, checks for conflicts and writes only changed fields. Writes are serialized within one Node process. Sheets provides no conditional row lock here. Avoid sorting or moving rows between a fresh read and write. On a timeout, refresh before retrying.

**Back up the artwork folder with the database.** Files use the SHA-256 hash of the internal ID. Preserve both when migrating. Local URLs never enter Sheets. Local files survive restores and are retained on disk after permanent deletion. The disposable `.cache` directory holds image derivatives, metadata matches and tracklists. Neither directory belongs in Git.

## Metadata and artwork

[MusicBrainz](https://musicbrainz.org/doc/MusicBrainz_API/Rate_Limiting) and [Cover Art Archive](https://musicbrainz.org/doc/Cover_Art_Archive/API) need no extra keys. The server spaces MusicBrainz requests at least 1.1 seconds apart and batches background matching. Search terms and identifying release metadata may be sent to these services. MusicBrainz contributors supply release data, tracklists and tags under the [MusicBrainz data licenses](https://musicbrainz.org/doc/About/Data_License). Supplementary data uses [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/). Artwork belongs to its respective rights holders.

Tracklists use a saved MusicBrainz release ID first. Otherwise a matching group may supply a standard edition from up to 100 official releases. That fallback is labeled and may differ from the physical copy. Runtime requires durations for every track. Matches and tracklists cache for 30 days, misses for one day.

The app prefers uploaded art, then confirmed HTTPS URLs, then matching archive covers. Provider images have versioned 250 px and 1200 px derivatives. Details can show an existing thumbnail while the larger image loads. Browsers load other HTTPS hosts directly, which may prevent color sampling. Only spine colors are stored in browser local storage. Missing or ambiguous matches can leave a placeholder. Automatic lookups never write to Sheets.

There is no Apple catalog search, Discogs API search or Last.fm integration. Existing artwork URLs and manual Discogs IDs remain supported.

## Code map

- `src/lib/music` holds release types, browsing, grouping, matching and the metadata interface.
- `src/lib/components` contains shelves, forms, dialogs and the Canvas display. `src/style.css` holds theme tokens.
- `src/lib/server/library.ts` defines use cases and the repository contract. The Sheets implementation and all cell coordinates live in `src/lib/server/sheets`.
- `src/lib/server/metadata` handles provider requests and throttling. `src/lib/server/artwork` handles uploads, downloads and derivatives. `src/env.ts` and `src/lib/server/config.ts` configure the private runtime.
- `src/routes` contains the archive pages and API endpoints. `test` covers the domain, boundary validation, sheet requests, artwork and provider mapping.
