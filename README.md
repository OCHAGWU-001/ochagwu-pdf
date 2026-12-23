# OCHAGWU PDF

**Compress PDFs to an exact size, merge, split, extract pages, turn images
into PDFs, and build application packs — fully offline.**

Built by **Isaac Ochagwu Ijachi**.

![OCHAGWU PDF](screenshot.png)

## Why

Job, school, visa and government portals constantly reject uploads:
*"File must be under 200 KB."* OCHAGWU PDF is built for exactly that
moment — pick a target size and the app works to land at or under it,
without uploading your private documents to a random website.

## Features

- **Compress to exact size** — presets *Under 200 KB / 500 KB / 1 MB /
  2 MB* plus a custom target.
  - *Smart mode* rebuilds the PDF with object streams and stripped
    metadata, keeping text selectable.
  - *Exact-size mode* rebuilds pages as images and binary-searches
    quality/scale settings until the file fits the target, keeping the
    highest quality that fits. If a target is physically unreachable it
    says so and gives the smallest achievable size — no pretending.
- **Merge** multiple PDFs in any order.
- **Split / extract** pages (`1-3,5`) or split every N pages.
- **Images to PDF** — JPG/PNG scans to a tidy A4 PDF.
- **Application Packs** — job / school / visa checklists; attach each
  document and get one combined PDF with a professional cover page
  showing what is included and what is missing.
- **PDF Info** — pages, size, dimensions, metadata.
- **100% offline.** No uploads, no accounts, no ads, no tracking.
- **Seasonal theme** — Christmas look 1–27 December, auto-off 28 December.
- **Free**, with a planned **Premium $1.99 one-off** (pay once, no
  subscription) for batch tools and saved templates. Premium is a
  concept in v1.0 — no payment is taken.

## Platforms

- **Android** — `PDF-v10.apk` (debug-signed, min Android 7 / API 24).
  Saves results straight to your Downloads folder.
- **Windows 10+** — `PDF-v10.exe` (portable, no install needed) and an
  unsigned MSIX ready for Microsoft Store submission (Store re-signs).

## Honest limits

Exact-size compression turns pages into pictures: text is no longer
selectable/searchable, and very small targets on long documents will
look softer. Smart mode keeps text but cannot shrink embedded images,
so image-heavy PDFs may need exact-size mode to hit a target.
Password-protected PDFs are not supported in v1.0.

## Tech

One shared HTML/JS core (`index.html` + `pdf-core.js`) wrapped natively:
Android WebView shell and Neutralinojs for Windows. PDF engine is the
vendored, offline **pdf-lib** (MIT) plus **PDF.js** (Apache-2.0) for
page rendering in exact-size mode — licences in `lib/`. No CDN, no
paid APIs, no network calls at runtime.

## Build

```bash
node tests/test_pdf_core.js     # 27 core tests (after make_fixtures.py)
bash android/build-apk.sh       # signed APK
bash windows/build-windows.sh   # Windows EXE (Neutralino)
python3 windows/build-msix.py   # MSIX for Microsoft Store
```

## Privacy

Everything happens on your device. See [PRIVACY.md](PRIVACY.md).

---

© Isaac Ochagwu Ijachi. All rights reserved.
