# News Watch

A daily news feed for AJ, opened from the iPhone or iPad Home Screen: business news useful for conversations, health research, Nu Skin news and direct selling industry news. Each card has a photo, a short summary, who the news fits, and an Indonesian line he can copy and use.

Live at https://ajthereal.github.io/news/ (GitHub Pages, plain HTML/CSS/JS, no build step).

## Where the data lives

- `data/index.json`: `{"updated": "<ISO time>", "months": ["2026-12", ...]}`, newest month first.
- `data/YYYY-MM.json`: `{"month": "YYYY-MM", "items": [...]}`, one file per month.
- The same rows are kept in the Google Sheet "HQ Data", tab `news`, as the master history. The app never reads or writes the Sheet.

Item fields (also the Sheet column order): `id, day, section, headline, summary, who, line, source, url, published, kind, img, img_fallback, img_credit, added`.
`section` is `business`, `health`, `nuskin` or `industry`; `kind` is `news`, `plan` or `study`.

The files in `data/` right now are samples with example.com links; the first daily update replaces them.

## How the daily update adds items

A separate morning job (not part of this repo's code):

1. Appends the new items to the current month file (creates `data/YYYY-MM.json` on the first day of a month and adds the month to the front of `months`).
2. Sets `updated` in `data/index.json`.
3. Appends the same rows to the `news` tab of HQ Data.
4. Commits and pushes. GitHub Pages publishes within a minute or two.

The app fetches the data with `cache: 'no-store'`, so new stories show on the next open or after tapping Refresh. When app files change (not data), bump `V` in `sw.js` and the `?v=` numbers in `index.html` and `sw.js`.
