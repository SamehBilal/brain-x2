# Brain · عقلي

A brainstorm board with your brain in the middle. Plug in your apps, the habits you keep, the things that make you happy, notes and links, and see them all wired to one brain.

Static site, no build step, no server: open it from any static host (GitHub Pages works). It installs as an app, works offline, and speaks Arabic and English.

## What's on a board

| Card | What it is |
|---|---|
| **App** | One of my other apps: [Maktabty](https://github.com/SamehBilal/books), [Mogassamaty](https://github.com/SamehBilal/figures), [Samā'ī](https://github.com/SamehBilal/music), [Debts](https://github.com/SamehBilal/debts), [Book List](https://github.com/SamehBilal/book-list), [My Watch List](https://github.com/SamehBilal/my-anime-list), [Top 100 Egypt](https://github.com/SamehBilal/top-100). Tick it under **My apps** and it plugs into the brain, with a link to open it and its numbers. **Another app** adds any other app or site from a link, with its own icon (the site's, an emoji, or a picture you upload). |
| **Picture** | A photo of something you need or something that makes you happy: mark it 🛒 *I need it* or 😊 *Makes me happy*, and give it a caption. |
| **Group** | A frame around cards, with a name ("Things I need", "Summer"…). Dragging it carries everything inside. |
| **Habit** | Tick it each day. It keeps a streak and shows the last seven days (tap a day to fix it). |
| **Joy** | Something that makes you happy: an emoji, a few words, a picture. |
| **Note** | Free text. Drop or paste a picture onto it too. |
| **Link** | Any web page. |

**The brain's mood follows today's habits:** asleep until the first one is done, smiling when some are, bouncing with rosy cheeks when all are. Its eyes follow your pointer. Click it to change its colour, take its glasses off, or give it a name.

## Using it

- **Move around:** drag the empty board. Scroll to pan, <kbd>Ctrl</kbd> + scroll or pinch to zoom.
- **New note:** double-click the board. The dock at the bottom adds the other cards. A new card hangs off the selected card, or else off the brain.
- **Connect:** drag from a dot on a card's edge onto another card. Drop it on empty board and you get a new connected note.
- **Edit:** double-click a card's text. Click a card or a wire to get its colours and actions (picture, link, label, flip, duplicate, delete).
- **Pictures:** drop them on the board, paste them, or use the **Picture** button. Several at once land in a grid inside a new group. Dropping a picture on a picture, joy or note card changes its picture; pasting a picture's web address makes a picture card too.
- **Groups:** <kbd>Shift</kbd> + drag on the board draws a box to select several cards (<kbd>Shift</kbd> + click adds or removes one), then **Put in a group** or <kbd>Ctrl</kbd>+<kbd>G</kbd>. The **Group** button groups the selection, or adds an empty group. With a group selected, new cards go inside it. **Ungroup** keeps the cards; **Delete** removes the group and what is in it.
- **Arrange** (the last dock button) lays everything out as a tree around the brain.
- **Boards:** as many as you like, in the side panel.
- **Themes:** Night, Paper, Sticky notes, Sketch, Ocean and Forest. "Moving wires" animates the brain's wires.
- **Keys:** <kbd>Del</kbd> delete · <kbd>Ctrl</kbd>+<kbd>Z</kbd> / <kbd>Ctrl</kbd>+<kbd>Y</kbd> undo / redo · <kbd>Ctrl</kbd>+<kbd>D</kbd> duplicate · <kbd>Ctrl</kbd>+<kbd>A</kbd> select all · <kbd>Ctrl</kbd>+<kbd>G</kbd> group · <kbd>Enter</kbd> edit · <kbd>F</kbd> fit · <kbd>Esc</kbd> deselect.
- **Export / Import** keeps a JSON copy of every board, with its pictures and your own apps.

Everything stays in this browser: boards in `localStorage` (key `brain-state`), pictures in IndexedDB (`brain-pictures`), shrunk to at most 1100 px.

## The apps' numbers

On `samehbilal.github.io` all the apps share one origin, so the brain can **read** (never write) what they keep in this browser:

| App | Where it looks | Shows |
|---|---|---|
| Maktabty | IndexedDB `my-library` | books you have, books to buy |
| Mogassamaty | IndexedDB `my-figures` | figures on the shelf |
| Samā'ī | IndexedDB `samai` | albums and tracks |
| Debts | `localStorage['debts-state']` | open debts and what is left |
| Book List | `localStorage['bl-lists']` | books in the lists |
| My Watch List | `localStorage['my-anime-list:v1']` | titles |

A database is only opened if it already exists, so the brain never creates an empty one under another app. Anywhere else (another host, or `file://`) the cards just link to the live apps. To add an app, add an entry to `js/apps.js`.

## Run it locally

```bash
node tools/serve.js
```

Open http://localhost:5190/brain-x2/. It serves this repo and the sister repos beside it (and nothing else in that folder), so the app links work as they do on GitHub Pages. On localhost the service worker is off; add `?sw` to turn it on. When you change a file, bump `VERSION` in `sw.js` so installed copies update.

## Files

| | |
|---|---|
| `index.html`, `css/app.css` | The page and all its themes |
| `js/i18n.js` | Arabic and English |
| `js/apps.js` | My other apps and how to read their numbers |
| `js/store.js` | Boards, your own apps, saving, undo and redo, export and import |
| `js/pics.js` | Pictures in IndexedDB |
| `js/brain.js` | The brain: drawing, mood, eyes |
| `js/board.js` | The canvas: pan and zoom, cards, groups, wires, selecting, dragging, connecting, arranging |
| `js/ui.js` | The side panel, dock, rail and dialogs (the "another app" form too) |
| `sw.js`, `manifest.webmanifest` | Install and offline |
