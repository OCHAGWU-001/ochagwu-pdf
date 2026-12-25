# OCHAGWU PDF v1.0 — Build Report

Built 23 Dec 2026 for Isaac Ochagwu Ijachi (approved Wed 23 Dec 2026).
Worked in `~/workspace/github-apps/ochagwu-pdf/`, following the existing
OCHAGWU app patterns (calculus-calculator etc.): shared HTML/JS core,
Android WebView APK debug-signed, Neutralino Windows EXE, hand-rolled
MSIX, shared `seasonal.js` Christmas theme (1–27 Dec, auto-off 28 Dec).

## Deliverables

| File | Size | Notes |
|---|---|---|
| `~/workspace/your_files/PDF-v10.apk` | 602 KB | Android, versionCode 10 / v1.0, min API 24, debug-signed, signature verified (v2+v3) |
| `~/workspace/your_files/PDF-v10.exe` | 4.4 MB | Windows 10+ x64 portable EXE (PE32+ GUI, resources embedded) |
| `~/workspace/your_files/PDF-screenshot.png` | 143 KB | 1080×1920 UI screenshot (PIL-rendered faithful to UI; no browser on this VM) |
| `builds/OchagwuPdf_1.0.0.0_x64.msix` | 1.6 MB | Unsigned MSIX, Store re-signs; manifest/blockmap XML validated |
| `builds/ochagwu-pdf-v1.0.apk`, `builds/OchagwuPdf.exe` | — | Same builds under app-folder names |

## Features (all offline, vendored libs, no CDN/paid APIs)

- **Compress to exact size**: presets Under 200 KB / 500 KB / 1 MB / 2 MB
  + custom target. Smart mode (object streams + metadata strip, text
  stays selectable) and Exact-size mode (PDF.js renders pages, JPEG
  quality/scale binary search, highest quality that fits; honest
  "smallest achievable" message if target unreachable).
- **Merge** (reorderable), **Split / Extract** (`1-3,5`, every-N chunks),
  **Images to PDF** (JPG/PNG → A4), **PDF Info** (pages/size/metadata).
- **Application Packs**: job/school/visa/general checklists, attach per
  item, combined PDF with cover page marking included/missing.
- Android: native file picker (multi-select) + save-to-Downloads bridge.
- Free + Premium $2.99 one-off concept card only — no payment/ads/subscription.
- Libs vendored in `lib/`: pdf-lib 1.17.1 (MIT), PDF.js 3.11.174 (Apache-2.0).

## Tests — 27/27 passed (`tests/test_pdf_core.js`, generated samples)

Merge 3+2=5 pages valid; extract ranges incl. clamp/dedupe/bad-range;
split 5-by-2 = 2/2/1 valid parts; images-to-PDF 2 pages; smart compress
1.53 MB bloated sample → 1.2 KB (under 200 KB target), never returns a
bigger file; exact-size ladder monotonic + binary search converges ≤6
trials to highest-quality fitting step (synthetic sizes); pack cover+5
pages, 2-of-3 count; seasonal on 23 Dec / off 28 Dec / off June.
Sample outputs in `tests/output/` (merged, compressed-under-200kb,
application-pack, images). APK signature verified with apksigner;
badging shows com.isaac.ochagwupdf v1.0. EXE confirmed PE32+ GUI x64.
UI/core JS syntax-checked.

Not device-tested: exact-size page rendering (PDF.js worker + canvas)
and Android file-picker/Downloads save need a real phone/Windows check
by Isaac — logic and search are unit-tested, rendering path is not
runnable headless on this VM.

## Honest limits of exact-size compression

- Exact-size mode rasterises pages: text no longer selectable/searchable;
  very small targets on long documents look softer.
- Some targets are physically unreachable (e.g. 200 KB for a 50-page
  scan) — app reports smallest achievable size instead of faking success.
- Smart mode cannot shrink embedded images; image-heavy PDFs need
  exact-size mode to hit a target.
- Password-protected PDFs unsupported in v1.0.

## Store readiness (NOT submitted)

`STORE-LISTING.md` has Microsoft Store + Play drafts, descriptions and
v1.0 what's-new. MSIX built. Before submission: reserve "OCHAGWU PDF"
in Partner Center, swap Identity Name placeholder
(`OCHAGWU.OCHAGWUPDF`) for the assigned value and rebuild; host
PRIVACY.md at a public URL; capture desktop screenshots on Windows.
Play later needs signed .aab + feature graphic.

## Git / GitHub — BLOCKED, needs Isaac/parent decision

Git repo initialised and files staged in the app folder, but the commit
did not complete (local git identity email unset) and a security check
flagged the tool result, so git/GitHub steps were stopped rather than
continued. No repo was created and nothing was pushed — no fake link.
Next step on approval: set repo-local git identity, commit, then create
and push `OCHAGWU-001/ochagwu-pdf` (gh was authenticated as OCHAGWU-001
when checked earlier in the build).

## v1.2 — 25 Dec 2026 (HELD to next week, NOT submitted)
Isaac: dashboard like WPS/MS Word outline; Word + Word-to-PDF FREE;
OCR/image-to-Word/image-to-PDF/Excel/PowerPoint Premium; 7-day free
trial before $2.99 one-time (every Premium app — see
../microsoft-store/PREMIUM-TRIAL-AUDIT.md). Rename kept:
OCHAGWU PDF (Documents) / Documents editor.
- Home dashboard (Create/Convert/PDF tools, FREE vs ⭐ pills, trial bar).
- Writer FREE: white A4 sheet, outline sidebar (headings, tap to jump),
  cm ruler, zoom slider, word count. Sheets: formula bar + name box.
  Slides: slide outline sidebar.
- Gating: FREE Writer/DOCX edit/export, Word→PDF, compress/merge/
  split/pack/info. PREMIUM: OCR, image→Word/PDF, Sheets, Slides,
  PDF→Word/images, open-PDF-in-Writer, annotate/sign, no ads.
- Trial: premium.js trialState/startTrialRec, persistent start
  timestamp (ochagwu_trial), expiry re-locks Premium only, one trial
  per install, copy on dashboard/locks/Premium section, never dead-end.
  Store add-on/app 7-day trial = Partner Center step at creation.
- Android image-picker fix (select → Done → images missing): input
  click no longer bubbles to drop zone (double chooser cancelled the
  first callback); picked files retained as bytes + thumbnails
  immediately, input cleared only after read, cancel/empty pick keeps
  selection; native: valid MIME types only, ClipData fallback,
  grant-read flag, multiple only when requested, WebView state
  save/restore, wider configChanges. Same JS in Windows build.
- Tests: 34 pdf + 18 doc + 16 suite + 27 trial/gating + 7 picker
  (jsdom self-test) passed; DOM smoke free/trial/expired locks correct.
- Builds: builds/ochagwu-pdf-v1.2.apk (6.5M, vCode 12, signed+verified),
  builds/OchagwuPdf-v1.2.exe (16M, Neutralino win_x64, resources
  embedded, picker/dashboard strings verified), builds/
  OchagwuPdf_1.2.0.0_x64.msix (7.5M, CRC clean, unsigned/Store re-signs).
  Not run on real Android/Windows hardware — device check owed.
