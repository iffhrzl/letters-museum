# A Museum of Love Letters

A wall of visitors' letters, and a Writing Room overlay (opened from "Write a letter") with a plain page and typewriter sounds. Visitors pick the paper, font, ink colour and paragraph spacing, write a letter, and tear it off to keep as an image.

Pages can be portrait or landscape, in Special Elite, Syne Mono, Space Mono, Caveat, Pinyon Script or Instrument Sans. Visitors can also hang a letter on a shared wall. Letters are stored anonymously in a Google Sheet through a small Google Apps Script (`apps-script/Code.gs`). Nothing is sent unless the visitor chooses "Hang on the wall" and confirms.

## The wall
- Moderate in the sheet: type `yes` in a letter's `hidden` cell to hide it, delete its row to remove it, set `reports` back to 0 to restore a reported letter.
- Three reports hide a letter from the wall.
- After changing `Code.gs`: Deploy > Manage deployments > Edit > New version.
- The web app address is the `API` constant at the top of `script.js`.

## Edit
- Writing prompts for "Give me a beginning": the `PROMPTS` list at the top of `script.js`.
- Papers, fonts, ink colours: the `PAPERS`, `FONTS` and `INKS` lists in `script.js`.

## Publish
On GitHub: Settings → Pages → Deploy from a branch → `main`, `/ (root)`.

Fonts: Instrument Sans, Pinyon Script, Special Elite, Syne Mono, Space Mono and Caveat (see `fonts/` for licences).

## Pages
A letter is laid out on a fixed 600x800 (portrait) or 800x600 (landscape) sheet and scaled to fit, so it breaks into the same pages in the editor, on the wall and in the reader. On the wall a letter shows its first page with the other pages stacked behind it; opening it shows every page, document-viewer style. Click anywhere or press Esc to close.

## About page
`about.html` shows the handwritten notes that inspired the site (photos in `about/`). To add more, drop the images in `about/` and add a `<figure class="note-photo">` for each one.

## Languages and fonts

The Font menu is grouped by language: English (including IM Fell Pica), Mandarin 中文 (a typewriter that mixes English and Chinese, Marker Gothic, Lubrifont, Ma Shan Zheng) and Arabic (Playpen Sans Arabic, written right to left). The Mandarin and Arabic fonts live in `fonts/zh` and `fonts/ar`, cut into small pieces by `fonts-more.css`, so a browser only downloads the pieces for the characters a letter actually uses. After adding fonts, paste `apps-script/Code.gs` into Apps Script again and redeploy so the new font names are accepted.
