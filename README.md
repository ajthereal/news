# News Watch

A daily news feed for AJ, opened from the iPhone or iPad Home Screen: business news useful for conversations, health research, Nu Skin news and direct selling industry news. Each card has a photo, a short summary, who the news fits, and an Indonesian line he can copy and use.

Live at https://ajthereal.github.io/news/ (GitHub Pages, plain HTML/CSS/JS, no build step).

## Where the data lives

- `data/index.json`: `{"updated": "<ISO time>", "months": ["2026-12", ...]}`, newest month first.
- `data/YYYY-MM.json`: `{"month": "YYYY-MM", "items": [...]}`, one file per month.
- The same rows are kept in the Google Sheet "HQ Data", tab `news`, as the master history. The app never reads or writes the Sheet.

Item fields (also the Sheet column order): `id, day, section, headline, summary, who, line, source, url, published, kind, img, img_fallback, img_credit, added, hidden`.
`section` is `business`, `health`, `nuskin` or `industry`; `kind` is `news`, `plan` or `study`.
`hidden` is optional: when it is `true` (or the text `TRUE`/`true`, as the Sheet writes it) the app skips the item completely, so it is neither shown nor counted. Use it to take a story out without deleting its row.

Order in the app: newest `day` first; within a day, the later `added` time first (stories added later in the day appear on top); within one batch, `id` ascending (so `-01` is the lead story). The order of items inside a month file doesn't matter.

The files in `data/` hold the real daily stories, written by the daily update below. Don't edit them by hand.

## How the daily update adds items

A separate morning job (not part of this repo's code):

1. Appends the new items to the current month file (creates `data/YYYY-MM.json` on the first day of a month and adds the month to the front of `months`).
2. Sets `updated` in `data/index.json`.
3. Appends the same rows to the `news` tab of HQ Data.
4. Commits and pushes. GitHub Pages publishes within a minute or two.

The app fetches the data with `cache: 'no-store'`, so new stories show on the next open, when the app comes back after 30 minutes or more, or after tapping Refresh.

## Releasing a change

When any app file changes (not `data/`), raise the version number by one in all of these places, so the iPhone and iPad pick up the new files:

- `sw.js`: `V` (`news-v2`)
- `sw.js`: the `?v=` on `css/app.css` and `js/app.js` in `FILES`
- `index.html`: the `?v=` on `css/app.css` (the `<link>`) and on `js/app.js` (the `<script>`)

All five must be the same number. The current version is 2.
