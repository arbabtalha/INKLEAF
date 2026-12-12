# Harf v1.1 → INKLEAF: local-first adoption notes

This is a compatibility-minded adoption of the supplied Harf v1.1 update, not a rebrand or a claim that every Harf row is already in INKLEAF. INKLEAF remains local-first: documents and clipboard content are not sent to a service.

## Shipped in this adaptation

| Harf v1.1 row | INKLEAF behavior |
| --- | --- |
| New documents autosave at once with a date-based name | A new blank document is stored in the browser immediately and starts as `Document YYYY-MM-DD`. Existing templates keep their template names. |
| Choose the default paste behaviour | Home → Clipboard offers Keep source, Merge formatting, and Text only. The choice is stored in local preferences. Merge strips source-only styling and active content. |
| Paste a URL onto selected text | Pasting one safe URL over a selection turns the existing text into a hyperlink. The URL is never fetched or opened by the paste action. |
| Checklists | Checklist items have checked state, a keyboard-accessible toggle, Markdown task-list round-trip, and ballot-box characters in plain-text and `.docx` exports pending a verified Word mapping. |
| Filter comments; delete resolved comments | The Comments pane filters by status, author, and literal `@mentions`. Delete resolved comments is one history event; one Undo restores threads and anchors. |
| Editing / Reviewing / Viewing modes | Editing is writable; Viewing is read-only; Reviewing is explicitly comment-only and locks body text. Reviewing does **not** pretend to provide tracked changes. |
| Accessibility review (partial) | View → Accessibility review scans locally for missing image alt text and skipped heading levels. It navigates to findings but does not generate alt text or certify compliance. |
| Protect the current document on switch | Document switches stop if the browser cannot persist the current document; queued saves are serialized so an older write cannot overwrite a newer snapshot. |

## Deliberately not enabled

- The assistant catalogue (drafting, rewrite, chat, model selection, audio, image generation, file grounding, and agent mode) needs a provider gateway, explicit scope consent, audit controls, and a safe command validator. INKLEAF has no such service, so none of these capabilities sends document text off-device.
- Cloud collaboration, access requests, configurable cloud save locations, e-signatures, and viewer-specific watermarks need a shared-document identity and authorization model that this local app does not have. Blank documents autosave immediately; if a save fails, switching away is blocked instead of offering a discard path.
- The current print-dialog PDF path is not represented as tagged/accessible PDF export. ODF 1.4 and PDF-to-editable import remain unimplemented until dedicated round-trip paths are verified.
- Link previews are not fetched. External URLs remain ordinary links; no preview request is made in the background.
- The simplified drag/quick-insert table experience, contextual header/footer tab, smart justification/hyphenation, third-party add-in API, generated alt-text suggestions, and full tracked-change system are not implemented. Review mode therefore remains comment-only; the accessibility scan is intentionally advisory rather than a compliance checker.

The supplied icon additions were checked against the existing Bootstrap Icons bundle; missing v1.1 glyphs were added to the inlined icon registry assets.
