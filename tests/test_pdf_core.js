/* OCHAGWU PDF core tests — generated sample PDFs, real merge/split/compress.
   Run: python3 tests/make_fixtures.py && node tests/test_pdf_core.js */
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const PDFLib = require('../lib/pdf-lib.min.js');
const core = require('../pdf-core.js');
const FIX = path.join(__dirname, 'fixtures');
let passed = 0;
function ok(name, cond) { assert(cond, name); passed++; console.log('  ✓', name); }
function validPdf(bytes) {
  return Buffer.from(bytes.subarray(0, 5)).toString() === '%PDF-';
}
async function makeDoc(title, pages, filler) {
  const doc = await PDFLib.PDFDocument.create();
  const font = await doc.embedFont(PDFLib.StandardFonts.HelveticaBold);
  for (let i = 1; i <= pages; i++) {
    const p = doc.addPage([595.28, 841.89]);
    p.drawText(`${title} — page ${i}`, { x: 56, y: 760, size: 22, font });
    p.drawText('Generated sample for OCHAGWU PDF tests. '.repeat(6),
      { x: 56, y: 720, size: 11, font });
  }
  doc.setTitle(title); doc.setAuthor('Isaac Ochagwu Ijachi');
  if (filler) doc.setSubject(filler); /* bloated metadata for compress test */
  return doc.save({ useObjectStreams: false });
}
(async () => {
  console.log('OCHAGWU PDF core tests');
  const a = await makeDoc('Doc A', 3);
  const b = await makeDoc('Doc B', 2);
  ok('sample A valid PDF, 3 pages', validPdf(a) && (await core.pdfInfo(a)).pages === 3);

  /* info */
  const info = await core.pdfInfo(a);
  ok('info: title/author/size', info.title === 'Doc A' && info.author.includes('Isaac') && info.bytes === a.length);
  ok('info: A4 page size', info.pageSizes[0].w === 595 && info.pageSizes[0].h === 842);

  /* merge */
  const merged = await core.mergePdfs([a, b]);
  ok('merge valid PDF', validPdf(merged));
  ok('merge 3+2 = 5 pages', (await core.pdfInfo(merged)).pages === 5);

  /* extract / range parsing */
  ok('range parse 1-3,5', JSON.stringify(core.parsePageRange('1-3,5', 6)) === '[0,1,2,4]');
  ok('range parse clamps + dedupes', JSON.stringify(core.parsePageRange('2,2,5-20', 6)) === '[1,4,5]');
  assert.throws(() => core.parsePageRange('abc', 5)); passed++; console.log('  ✓ bad range rejected');
  const ext = await core.extractPages(merged, '2,4-5');
  ok('extract 3 pages, valid', ext.pages === 3 && validPdf(ext.bytes) &&
     (await core.pdfInfo(ext.bytes)).pages === 3);

  /* split */
  const parts = await core.splitPdf(merged, 2, 'merged');
  ok('split 5 pages by 2 = 3 parts (2,2,1)',
     parts.length === 3 && parts.map(p => p.pages).join() === '2,2,1');
  ok('split parts all valid PDFs', parts.every(p => validPdf(p.bytes)));
  ok('split names carry page ranges', parts[0].name === 'merged-pages-1-2.pdf');

  /* images to PDF */
  const jpg = fs.readFileSync(path.join(FIX, 'scan.jpg'));
  const png = fs.readFileSync(path.join(FIX, 'page.png'));
  const imgPdf = await core.imagesToPdf([
    { bytes: new Uint8Array(jpg), type: 'jpg' },
    { bytes: new Uint8Array(png), type: 'png' }]);
  ok('images-to-PDF 2 pages, valid', validPdf(imgPdf) && (await core.pdfInfo(imgPdf)).pages === 2);

  /* structural compress: bloated-metadata doc must shrink under 200 KB */
  const bloated = await makeDoc('Bloated', 2, 'x'.repeat(400000));
  console.log('    bloated sample:', core.fmtBytes(bloated.length));
  const squeezed = await core.compressStructural(bloated);
  console.log('    after smart compress:', core.fmtBytes(squeezed.length));
  ok('smart compress shrinks bloated PDF', squeezed.length < bloated.length);
  ok('smart compress lands under 200 KB target', squeezed.length < 200 * 1024);
  ok('compressed output valid, pages kept',
     validPdf(squeezed) && (await core.pdfInfo(squeezed)).pages === 2);
  const again = await core.compressStructural(squeezed);
  ok('compress never returns a bigger file', again.length <= squeezed.length);

  /* exact-size ladder + binary search decision logic (synthetic sizes) */
  const ladder = core.exactSizeLadder();
  ok('ladder is monotonic quality-down',
     ladder.every((s, i) => i === 0 || (s.scale < ladder[i - 1].scale && s.quality < ladder[i - 1].quality)));
  /* simulate: true size at step i = 900KB * 0.72^i ; target 200KB */
  const target = 200 * 1024, trials = {};
  let step = core.nextExactStep(trials, target, ladder.length), guard = 0;
  while (step >= 0 && guard++ < 12) {
    trials[step] = Math.round(900 * 1024 * Math.pow(0.72, step));
    step = core.nextExactStep(trials, target, ladder.length);
  }
  const under = Object.keys(trials).filter(k => trials[k] <= target);
  ok('exact-size search finds a fitting step', under.length > 0);
  ok('exact-size search converges in <=6 trials', Object.keys(trials).length <= 6);
  const best = Math.min(...under.map(Number));
  ok('best fitting step is the highest quality that fits',
     trials[best] <= target && (best === 0 || 900 * 1024 * Math.pow(0.72, best - 1) > target));

  /* application pack */
  const pack = await core.buildPack('Job Application', 'Adaeze Okafor', [
    { label: 'CV / Résumé', bytes: a },
    { label: 'Cover letter', bytes: b },
    { label: 'ID card', bytes: null }]);
  ok('pack: cover + 3 + 2 = 6 pages', (await core.pdfInfo(pack.bytes)).pages === 6);
  ok('pack counts 2 of 3 attached', pack.included === 2 && pack.total === 3);
  ok('pack valid PDF', validPdf(pack.bytes));

  /* edge cases: huge/reversed ranges clamp instead of freezing; GB sizes */
  ok('range 1-999999999 clamps to page count', JSON.stringify(core.parsePageRange('1-999999999', 3)) === '[0,1,2]');
  ok('range 999999999-1 reversed+clamped', JSON.stringify(core.parsePageRange('999999999-1', 3)) === '[0,1,2]');
  ok('range 0-2 clamps low end', JSON.stringify(core.parsePageRange('0-2', 5)) === '[0,1]');
  ok('fmtBytes GB', core.fmtBytes(2 * 1024 * 1024 * 1024) === '2.00 GB');
  ok('fmtBytes MB boundary kept', core.fmtBytes(5 * 1024 * 1024) === '5.00 MB');

  /* edge cases (25 Dec 2026): invalid sizes, split filename hygiene */
  ok('fmtBytes NaN/Infinity/negative safe', core.fmtBytes(NaN) === '0 B' && core.fmtBytes(Infinity) === '0 B' && core.fmtBytes(-5) === '0 B');
  const named = await core.splitPdf(merged, 5, 'my/file.pdf');
  ok('split name strips .pdf + path chars', named[0].name === 'my-file-pages-1-5.pdf');

  /* seasonal logic (shared file) */
  const seasonal = require('../seasonal.js');
  ok('Christmas theme on 23 Dec', seasonal.isChristmasSeason(new Date(2026, 11, 23)));
  ok('Christmas theme off 28 Dec', !seasonal.isChristmasSeason(new Date(2026, 11, 28)));
  ok('Christmas theme off in June', !seasonal.isChristmasSeason(new Date(2026, 5, 15)));

  /* write sample outputs for manual inspection */
  const outDir = path.join(__dirname, 'output'); fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'merged.pdf'), merged);
  fs.writeFileSync(path.join(outDir, 'compressed-under-200kb.pdf'), squeezed);
  fs.writeFileSync(path.join(outDir, 'application-pack.pdf'), pack.bytes);
  fs.writeFileSync(path.join(outDir, 'images.pdf'), imgPdf);
  ok('fmtBytes promotes 1023.6 B to 1.0 KB', core.fmtBytes(1023.6) === '1.0 KB');
  ok('fmtBytes promotes just-under-1MB to 1.00 MB', core.fmtBytes(1048575) === '1.00 MB');
  ok('fmtBytes small unchanged', core.fmtBytes(512) === '512 B');
  console.log(`\nALL ${passed} TESTS PASSED`);
})().catch(e => { console.error('TEST FAILURE:', e); process.exit(1); });
