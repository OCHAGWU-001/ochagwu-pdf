# OCHAGWU PDF (Documents)

**A full document suite in one app: type and edit documents, sheets and
slides, convert PDF ↔ Word, OCR scans, compress PDFs to an exact size,
merge, split and build application packs — fully offline.**

Built by **Isaac Ochagwu Ijachi**.

![OCHAGWU PDF (Documents)](screenshot.png)

## Why

Big office suites lock the useful tools behind an expensive yearly
subscription (for example, WPS Pro+ is about $69.99/year for full PDF
editing, PDF ↔ Word/Excel/PowerPoint conversion, OCR, e-signatures,
unlimited templates and removing ads). OCHAGWU PDF (Documents) puts those
same kinds of tools in one clean app: core PDF tools free, and
**Premium is $2.99 one-time — pay once, no subscription, ever.**

Job, school, visa and government portals also constantly reject uploads:
*"File must be under 200 KB."* Pick a target size and the app works to
land at or under it, without uploading private documents to a website.

## Free

- **Compress to exact size** — presets *Under 200 KB / 500 KB / 1 MB /
  2 MB* plus custom. Smart mode keeps text selectable; exact-size mode
  rebuilds pages as images and searches quality until the file fits,
  honestly reporting the smallest achievable size if a target is
  unreachable.
- **Merge**, **split / extract** pages, **images to PDF**,
  **application packs** with cover page, **PDF info**.
- Free version shows **one small, non-intrusive ad** (MG Ads, consent
  first). No chunky or distracting ads.

## Premium — $2.99 one-time

The features other suites rent to you yearly, unlocked once:

- **Writer editor** — type from blank or open DOCX/PDF/TXT and edit,
  bold/italic/heading/center, export PDF or Word (DOCX).
- **Sheets** — Excel-style grid, formulas (=SUM, =AVERAGE, =MIN, =MAX,
  =COUNT, arithmetic with cell refs), XLSX/CSV import and export.
- **Slides** — PowerPoint-style decks, export PPTX or PDF, open PPTX.
- **OCR Scan** — photo/scan of written or printed pages → editable
  text, Word or PDF, recognised on-device (offline Tesseract engine).
- **Convert** — PDF → Word, Word → PDF, PDF → images.
- **PDF edit** — add typed text, highlights and signature lines on a
  page; fill form fields where the PDF has them.
- **No ads**, batch tools and saved templates as they land.

Premium areas are visible in the free app but locked with:
*"Get Premium on our Store / OCHAGWU PDF Premium to unlock all features
for just $2.99 one-time."* Two routes, both $2.99 one-time: in-app
Premium add-on, and a separate Premium app listing (prepared; Microsoft
new-app submissions reopen 20 Jan 2027, release logged for that day).
No charge until a route is live; tapping Premium always explains.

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

- **Android** — `ochagwu-pdf-v1.1.apk` (min Android 7 / API 24).
- **Windows 10+** — `OchagwuPdf.exe` portable + MSIX for Microsoft
  Store (Store ID 9NX6CXC9NW0G; v1.1 update held to ~1 Jan 2027).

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
bash android/build-apk.sh
bash windows/build-windows.sh
python3 windows/build-msix.py 1.1.0.0
```

## Privacy

Documents stay on your device. See [PRIVACY.md](PRIVACY.md).

---

© Isaac Ochagwu Ijachi. All rights reserved.
