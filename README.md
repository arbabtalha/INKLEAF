# INKLEAF

**A quiet word processor for the browser.** INKLEAF writes, paginates and exports real documents without an account, a server or an analytics script. Pages are measured as you type; `.docx` files open and save back out with their styles, tables, images and page setup intact.

Built desktop-first with React 19, TypeScript and ProseMirror. All processing happens in the tab.

## Live app

**https://arbabtalha.github.io/INKLEAF/**

No install, no account. Open the link, write, and export when you are done. Share the same link with anyone; each browser keeps its own documents.

[![Deploy INKLEAF to GitHub Pages](https://github.com/arbabtalha/INKLEAF/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/arbabtalha/INKLEAF/actions/workflows/deploy-pages.yml)

---

## What it does

### v1.2 additions
- **Markdown in and out:** open `.md`/`.markdown` files, paste clipboard Markdown as formatted content, and copy a selection as Markdown. Import and paste share one GitHub-Flavoured Markdown parser; headings, emphasis, strikethrough, lists, checklists, blockquotes, fenced code and tables map into the document model.
- **Markdown typing shortcuts are opt-in:** enable `Markdown typing shortcuts` in Home → Editing for `**bold**`, `*italic*` and `# headings`. The separate single-asterisk AutoFormat option is mutually exclusive, so a single `*` cannot mean both italic and bold. Both settings stay in this browser.
- Markdown raw HTML and remote images are not silently executed or fetched; unsupported items are kept as visible text and announced when imported or pasted.

### Writing
- A4, US Letter, Legal and A5 pages, portrait or landscape, with four margin presets, custom margins and a draggable ruler.
- Measured pagination: page breaks, spacers and headers/footers are calculated from the real text flow, not faked with CSS columns.
- Paragraph and character styles modelled on Word — Normal, Title, Subtitle, Heading 1–3, Quote, Caption and Code — with a live style gallery and a styles pane.
- Font family and size per run, bold, italic, underline, strikethrough, superscript, subscript, small caps, all caps, highlight, text colour, shading and borders.
- Alignment, lists (bullets, numbers, multilevel and checklists), indents, line spacing, paragraph spacing, borders, shading, RTL/LTR direction, sorting and a format painter.
- Cut/copy/paste with a saved default (keep source, merge formatting or text only); pasting one URL over selected text links the existing words without opening or fetching it.
- Undo/redo, find and replace with match highlighting, and a full-screen focus mode.

### Documents
- Insert tables (up to 8 × 8) with header rows, row/column insertion and deletion, merged cells, column resizing and a contextual **Table** tab.
- Pictures from a file, a drop, the clipboard or a URL, with alt text and width.
- Links (web, `mailto:`, `tel:` and internal heading anchors), page breaks, blank pages, horizontal rules and a symbol picker with recently used glyphs.
- Page colour, text watermark, different first page, page numbers and header/footer tokens: `{{page}}`, `{{pages}}`, `{{date}}`, `{{name}}`.
- Comments anchored to a selection, with replies, resolution, author/status/@mention filters and one-step undo for deleting resolved threads; an endnote reference with linked notes; a table of contents generated from the headings.
- Editing, Reviewing (comment-only) and read-only Viewing modes. Reviewing locks body text; it is not tracked changes.
- A local Accessibility review for missing image alt text and skipped heading levels; advisory only, with no generated suggestions or compliance claim.
- Outline, find, comments, styles, accessibility and version-history panes; a command palette with every command and its shortcut.

### Files
- **Open** `.docx`, `.dotx`, `.txt`, `.md`, `.html` and INKLEAF’s own `.inkleaf`.
- **Export** `.docx`, `.pdf` (through the system print dialog), `.html`, `.md`, `.txt` and `.inkleaf`.
- **Save** autosaves to this browser’s IndexedDB about a second after you stop typing; a new blank document is stored immediately with a date-based name. Explicit save, save-a-copy, recent documents and restorable versions are in **File**.
- Every new document starts from a template: Blank, Welcome sample, Business letter, Quarterly report, Meeting notes or Urdu letter. Blank documents use `Document YYYY-MM-DD` as their initial name.

### Urdu and Arabic
Right-to-left text is first-class: choosing Urdu or Arabic in the language menu sets the document direction and switches the editor to Nastaliq or Naskh; the Urdu letter template ships with the correct script font, and both scripts are embedded for export. Browser spell-check follows the document language when a dictionary is installed.

---

## Getting started

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production bundle in dist/
npm run preview    # serve the production build
npm test           # Vitest + jsdom
npm run audit      # command / control / icon coverage audit
```

Node 20 or newer. The app is desktop-first and is designed for a window of 1280 px or wider; it remains usable down to tablet widths.

---

## Keyboard

| Keys | Action |
| --- | --- |
| `Ctrl/⌘ N` / `O` / `S` | New / open / save |
| `Ctrl/⌘ P` | Print or save as PDF |
| `Ctrl/⌘ Z` / `Shift Z` / `Y` | Undo / redo |
| `Ctrl/⌘ B` / `I` / `U` | Bold / italic / underline |
| `Ctrl/⌘ F` or `Ctrl/⌘ H` | Find and replace |
| `Ctrl/⌘ A` | Select all |
| `Ctrl/⌘ Enter` | Page break |
| `Ctrl/⌘ K` | Link |
| `Ctrl/⌘ /` | Command palette |
| `Escape` | Close a menu, dialog or focus mode |

---

## Architecture

```
src/
  app/            controller: UI state, autosave, commands API, documents
  components/     React chrome (title bar, ribbon, canvas, panes, 18 dialogs)
  editor/         ProseMirror schema, geometry, pagination, input rules, plugins
  commands/       the command registry — one entry per ribbon/palette action
  io/             .docx build, .docx/.md/.html import, text/markdown export, print
  lib/            IndexedDB storage, preferences, downloads
  styles/         tokens + eight focused stylesheets (no CSS framework)
  assets/         SVG icons, brand mark, embedded fonts
scripts/          coverage audit
tests/            shell, interaction, feature and I/O suites
```

- **One command registry.** Ribbon buttons, the palette, the File backstage and keyboard shortcuts all call the same `CommandDef`; `scripts/audit-commands.ts` fails the build if a control has no handler or an icon.
- **One document model.** The editor and every export read the same ProseMirror JSON; pagination is a plugin over that model, so screen, print and `.docx` agree.
- **No external requests at runtime.** Fonts and icons are bundled; nothing leaves the tab.

---

## Privacy

Documents live in this browser’s IndexedDB. There is no backend, no sign-in, no telemetry and no third-party script. Export a copy to keep a document outside the browser. Clearing site data removes what is stored here. Harf v1.1 features that require a provider, cloud identity or tagged-PDF pipeline are deliberately not enabled; see the [adoption notes](docs/harf-v1.1-inkleaf-adaptation.md). The v1.2 proposal's assistant memory, brand kits, policy checking, usage limits, voice-note transcription and shared workspaces are also not enabled: they need external AI/cloud services or on-device speech validation. The proposed pre-2013 layout-warning/PDF-copy flow is not claimed; INKLEAF cannot reproduce Word's original rendering faithfully enough to offer that promise.

---

## Limits

- `.doc` (legacy binary Word) is refused with a clear message; save it as `.docx` first.
- Complex Word features that mammoth cannot map (tracked changes, SmartArt, footnotes as true Word fields) arrive as plain text, with a warning.
- PDF export uses the browser’s own print engine; use Chrome or Edge for the most faithful output.
- Printing measured pages is capped at 80 pages; longer documents should use `.docx` export.
- Collaboration is local to one browser profile, by design.

---

## Credits

- **UI icons:** Bootstrap Icons 1.13.2, © The Bootstrap Authors, MIT — [icons.getbootstrap.com](https://icons.getbootstrap.com/)
- **Logo mark:** Streamline Plump “feather-pen-solid”, Streamline — [streamlinehq.com](https://www.streamlinehq.com/), **CC BY 4.0**
- **Typefaces:** DM Sans and Lora (SIL OFL), Carlito, Caladea, Arimo, Tinos, Cousine, Noto Nastaliq Urdu, Noto Naskh Arabic, JetBrains Mono
- **Engine:** ProseMirror (MIT), `docx` (MIT), `mammoth` (BSD-2-Clause), `idb` (ISC), React (MIT)

Word, `.docx` and Calibri are trademarks of Microsoft Corporation. INKLEAF is not affiliated with Microsoft.

## Licence

MIT — see [LICENSE](LICENSE).
