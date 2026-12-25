# OCHAGWU PDF (Documents)

**Documents editor: a WPS / Microsoft Office-style dashboard — Word
typing on a clean white page with outline & ruler, Excel-style Sheets,
PowerPoint-style Slides, OCR, conversions and PDF tools, fully offline.**

Built by **Isaac Ochagwu Ijachi**.

![OCHAGWU PDF (Documents)](screenshot.png)

## Why

Big office suites lock the useful tools behind an expensive yearly
subscription (for example, WPS Pro+ is about $69.99/year for full PDF
editing, PDF ↔ Word/Excel/PowerPoint conversion, OCR, e-signatures,
unlimited templates and removing ads). OCHAGWU PDF (Documents) puts those
same kinds of tools in one clean app: **Word typing and Word → PDF are free**, and
**Premium starts with a 7-day FREE trial, then $2.99 one-time — pay
once, no subscription, ever.**

Job, school, visa and government portals also constantly reject uploads:
*"File must be under 200 KB."* Pick a target size and the app works to
land at or under it, without uploading private documents to a website.

## v1.3 Writer

Offline spell check: 166,866-word SCOWL UK/US dictionary + Nigerian
English terms/names (DICTIONARY-LICENCE.md; SCOWL by Kevin Atkinson
and contributors, permissive licence). Red wavy underline, tap or
right-click for ranked suggestions, correct / correct all / ignore /
add to dictionary, light grammar hints. Polished ribbon, document
tabs, status bar.
Full Word/WPS-familiar ribbon (original OCHAGWU layout): Home / Insert /
Page Layout / References / Review / View / Tools / Premium tabs —
fonts, sizes, bold/italic/underline/strike, sub/superscript, colour,
highlight, case, alignment, lists, indent, styles, table/picture/link,
header/footer/page number, page size/orientation/margins/spacing,
contents/footnote/citation, spelling, word count, find & replace,
outline/ruler/zoom/full screen, templates and local autosave.
Beautiful white launch splash with Isaac's Blue Orbit logo every launch
(tap to skip).

## Free forever

- **Writer (Word)** — type on a white A4-style page with document
  outline sidebar, ruler and zoom slider; open/edit DOCX & TXT;
  export Word (DOCX) or PDF.
- **Word → PDF** conversion.
- **Compress to exact size** (200 KB / 500 KB / 1 MB / 2 MB / custom),
  **merge**, **split / extract**, **application packs**, **PDF info**.
- Free version shows **one small, non-intrusive ad** (consent first).

## Premium — 7-day FREE trial, then $2.99 one-time

Start the trial in the app: full Premium for 7 days, no card, no
charge. When it ends Premium locks again until the one-time payment;
free features keep working. One trial per install.

- **OCR Scan** — photo/scan → editable Word/PDF (image-to-Word),
  on-device Tesseract.
- **Image → PDF**, **PDF → Word**, **PDF → images**.
- **Sheets** — Excel-style grid + formula bar, XLSX/CSV.
- **Slides** — PowerPoint-style decks + slide outline, PPTX/PDF.
- Open PDF in Writer; annotate/highlight/sign PDF pages. **No ads.**

Two payment routes, both $2.99 one-time: in-app Premium add-on and a
separate Premium app listing (Microsoft Store; enable the 7-day trial
on both in Partner Center at creation). No charge until a route is
live; tapping Premium always explains, never a dead end.

## Honest limits

- PDF → Word rebuilds paragraphs from the text layer; complex
  layouts/tables may shift. Scanned PDFs need OCR first.
- Adding text to a PDF places it on top; it does not rewrite the
  original embedded text. Convert PDF → Word to edit the words.
- OCR is best on straight, well-lit, high-contrast pages; handwriting
  accuracy varies — always proof-read.
- Exact-size compression turns pages into pictures (text no longer
  selectable). Password-protected PDFs are not supported yet.
- Sheets formulas are the basics above, not full Excel. Slides are
  title + bullets, not full PowerPoint design tools.

## Platforms

- **Android** — `ochagwu-pdf-v1.3.apk` (min Android 7 / API 24).
- **Windows 10+** — `OchagwuPdf.exe` portable + MSIX for Microsoft
  Store (Store ID 9NX6CXC9NW0G; v1.2 submitted 25 Dec 2026 in certification; v1.3 ready to publish as soon as it clears).

## Tech

One shared HTML/JS core wrapped natively (Android WebView, Neutralino
Windows). Vendored offline libraries: pdf-lib (MIT), PDF.js
(Apache-2.0), Tesseract.js OCR (Apache-2.0). DOCX/XLSX/PPTX are written
and read by our own `doc-core.js` / `suite-core.js`. No CDN, no paid
APIs, documents never leave the device. Ads (free version, with
consent) load from MG Ads; Premium never shows ads.

## Build & test

```bash
node tests/test_pdf_core.js     # 34 core tests
node tests/test_doc_core.js     # 18 editor/convert tests
node tests/test_suite_core.js   # 16 sheets/slides tests
node tests/test_premium_trial.js # 27 trial/gating tests
node tests/test_writer_v13.js    # 8 ribbon/splash tests
bash android/build-apk.sh
bash windows/build-windows.sh
python3 windows/build-msix.py 1.3.0.0
```

## Privacy

Documents stay on your device. See [PRIVACY.md](PRIVACY.md).

---

© Isaac Ochagwu Ijachi. All rights reserved.
