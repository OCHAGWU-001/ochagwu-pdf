/* OCHAGWU PDF core — offline PDF logic shared by Android, Windows and tests.
   Uses vendored pdf-lib (MIT). No network, no paid APIs.
   Built by Isaac Ochagwu Ijachi. */
(function (global) {
  'use strict';
  var PDFLib = global.PDFLib;
  if (!PDFLib && typeof require !== 'undefined') {
    try { PDFLib = require('./lib/pdf-lib.min.js'); } catch (e) { /* browser loads it first */ }
  }
  function lib() {
    if (!PDFLib) throw new Error('PDF engine not loaded');
    return PDFLib;
  }
  function fmtBytes(n) {
    n = Number(n);
    if (!isFinite(n) || n <= 0) return '0 B'; /* never show NaN/Infinity/negative sizes */
    if (n < 1023.5) return Math.round(n) + ' B'; /* 1023.6 B is 1.0 KB, never "1024 B" */
    if (n < 1024 * 1024 - 512) return (n / 1024).toFixed(1) + ' KB';
    if (n < 1024 * 1024 * 1024 - 524288) return (n / (1024 * 1024)).toFixed(2) + ' MB';
    return (n / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
  }
  /* "1-3,5,8-10" -> [0,1,2,4,7,8,9] (0-based), clamped to pageCount, de-duped, order kept */
  function parsePageRange(text, pageCount) {
    var out = [], seen = {};
    String(text || '').split(',').forEach(function (part) {
      part = part.trim(); if (!part) return;
      var m = part.match(/^(\d+)\s*-\s*(\d+)$/);
      var a, b;
      if (m) { a = +m[1]; b = +m[2]; }
      else if (/^\d+$/.test(part)) { a = b = +part; }
      else throw new Error('Bad page range: "' + part + '" — use e.g. 1-3,5');
      if (a > b) { var t = a; a = b; b = t; }
      a = Math.max(1, a); b = Math.min(pageCount, b); /* clamp before looping: 1-999999999 must not freeze */
      for (var p = a; p <= b; p++) {
        if (p >= 1 && p <= pageCount && !seen[p]) { seen[p] = 1; out.push(p - 1); }
      }
    });
    if (!out.length) throw new Error('No valid pages selected (document has ' + pageCount + ' pages)');
    return out;
  }
  async function pdfInfo(bytes) {
    var doc = await lib().PDFDocument.load(bytes, { ignoreEncryption: false });
    var sizes = doc.getPages().map(function (p) { var s = p.getSize(); return { w: Math.round(s.width), h: Math.round(s.height) }; });
    return {
      pages: doc.getPageCount(), bytes: bytes.length,
      title: doc.getTitle() || '', author: doc.getAuthor() || '',
      creator: doc.getCreator() || '', producer: doc.getProducer() || '',
      subject: doc.getSubject() || '', keywords: doc.getKeywords() || '',
      pageSizes: sizes
    };
  }
  async function mergePdfs(buffers) {
    if (!buffers.length) throw new Error('Add at least one PDF');
    var out = await lib().PDFDocument.create();
    for (var i = 0; i < buffers.length; i++) {
      var src = await lib().PDFDocument.load(buffers[i]);
      var pages = await out.copyPages(src, src.getPageIndices());
      pages.forEach(function (p) { out.addPage(p); });
    }
    out.setTitle('Merged by OCHAGWU PDF'); out.setProducer('OCHAGWU PDF');
    return out.save({ useObjectStreams: true });
  }
  async function extractPages(bytes, rangeText) {
    var src = await lib().PDFDocument.load(bytes);
    var idx = parsePageRange(rangeText, src.getPageCount());
    var out = await lib().PDFDocument.create();
    var pages = await out.copyPages(src, idx);
    pages.forEach(function (p) { out.addPage(p); });
    out.setProducer('OCHAGWU PDF');
    return { bytes: await out.save({ useObjectStreams: true }), pages: idx.length };
  }
  /* Split into one PDF per chunk of `every` pages. Returns [{name,bytes,pages}] */
  async function splitPdf(bytes, every, baseName) {
    every = Math.max(1, every | 0);
    var src = await lib().PDFDocument.load(bytes);
    var total = src.getPageCount(), parts = [];
    var cleanBase = String(baseName || 'split').replace(/\.pdf$/i, '')
      .replace(/[\\/:*?"<>|]/g, '-').trim() || 'split'; /* no double .pdf, no path chars in filenames */
    for (var start = 0; start < total; start += every) {
      var idx = [];
      for (var i = start; i < Math.min(start + every, total); i++) idx.push(i);
      var out = await lib().PDFDocument.create();
      var pages = await out.copyPages(src, idx);
      pages.forEach(function (p) { out.addPage(p); });
      parts.push({
        name: cleanBase + '-pages-' + (start + 1) + '-' + (start + idx.length) + '.pdf',
        bytes: await out.save({ useObjectStreams: true }), pages: idx.length
      });
    }
    return parts;
  }
  /* Structural compression: rebuild with object streams, strip metadata.
     Keeps text selectable. Honest limit: cannot shrink embedded images,
     so image-heavy PDFs may stay above a target — exact-size mode handles that. */
  async function compressStructural(bytes) {
    var src = await lib().PDFDocument.load(bytes);
    var out = await lib().PDFDocument.create();
    var pages = await out.copyPages(src, src.getPageIndices());
    pages.forEach(function (p) { out.addPage(p); });
    out.setProducer('OCHAGWU PDF'); out.setCreator('OCHAGWU PDF');
    var saved = await out.save({ useObjectStreams: true, addDefaultPage: false });
    return saved.length < bytes.length ? saved : bytes; /* never return bigger */
  }
  /* images: [{bytes, type:'jpg'|'png'}] -> A4-ish pages fitted with margin */
  async function imagesToPdf(images) {
    if (!images.length) throw new Error('Add at least one image');
    var out = await lib().PDFDocument.create();
    for (var i = 0; i < images.length; i++) {
      var img = images[i].type === 'png' ? await out.embedPng(images[i].bytes)
                                         : await out.embedJpg(images[i].bytes);
      var pw = 595.28, ph = 841.89, margin = 36;
      var scale = Math.min((pw - margin * 2) / img.width, (ph - margin * 2) / img.height);
      var w = img.width * scale, h = img.height * scale;
      var page = out.addPage([pw, ph]);
      page.drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
    }
    out.setProducer('OCHAGWU PDF');
    return out.save({ useObjectStreams: true });
  }
  /* Application pack: cover page + checklist + merged documents in order.
     items: [{label, bytes|null}] — items without a file are listed as missing. */
  async function buildPack(packTitle, applicant, items) {
    var L = lib();
    var out = await L.PDFDocument.create();
    var bold = await out.embedFont(L.StandardFonts.HelveticaBold);
    var reg = await out.embedFont(L.StandardFonts.Helvetica);
    var page = out.addPage([595.28, 841.89]);
    var red = L.rgb(0.78, 0.09, 0.16), dark = L.rgb(0.09, 0.11, 0.2), grey = L.rgb(0.38, 0.42, 0.5);
    page.drawRectangle({ x: 0, y: 841.89 - 110, width: 595.28, height: 110, color: red });
    page.drawText('OCHAGWU PDF', { x: 48, y: 841.89 - 58, size: 13, font: bold, color: L.rgb(1, 1, 1) });
    page.drawText('Application Pack', { x: 48, y: 841.89 - 88, size: 26, font: bold, color: L.rgb(1, 1, 1) });
    var y = 841.89 - 170;
    page.drawText(String(packTitle || 'Application'), { x: 48, y: y, size: 19, font: bold, color: dark }); y -= 30;
    if (applicant) { page.drawText('Applicant: ' + applicant, { x: 48, y: y, size: 12, font: reg, color: grey }); y -= 34; }
    page.drawText('Documents in this pack', { x: 48, y: y, size: 13, font: bold, color: dark }); y -= 24;
    var included = 0;
    items.forEach(function (it, i) {
      var mark = it.bytes ? '[x]' : '[ ]';
      if (it.bytes) included++;
      page.drawText(mark + '  ' + (i + 1) + '. ' + it.label + (it.bytes ? '' : '  (not attached)'),
        { x: 56, y: y, size: 11.5, font: reg, color: it.bytes ? dark : grey });
      y -= 21;
    });
    y -= 14;
    page.drawText(included + ' of ' + items.length + ' documents attached. Prepared offline with OCHAGWU PDF.',
      { x: 48, y: y, size: 10.5, font: reg, color: grey });
    for (var i = 0; i < items.length; i++) {
      if (!items[i].bytes) continue;
      var src = await L.PDFDocument.load(items[i].bytes);
      var pages = await out.copyPages(src, src.getPageIndices());
      pages.forEach(function (p) { out.addPage(p); });
    }
    out.setTitle((packTitle || 'Application Pack') + ' — OCHAGWU PDF');
    out.setProducer('OCHAGWU PDF');
    return { bytes: await out.save({ useObjectStreams: true }), included: included, total: items.length };
  }
  /* Exact-size search plan: quality/scale ladder, best (largest) first.
     The UI renders pages at each step until output <= target, then keeps
     the closest result at or under target. Pure + unit-testable. */
  function exactSizeLadder() {
    return [
      { scale: 2.0, quality: 0.92 }, { scale: 1.7, quality: 0.88 },
      { scale: 1.4, quality: 0.84 }, { scale: 1.15, quality: 0.80 },
      { scale: 0.95, quality: 0.74 }, { scale: 0.8, quality: 0.68 },
      { scale: 0.65, quality: 0.60 }, { scale: 0.52, quality: 0.52 },
      { scale: 0.42, quality: 0.45 }, { scale: 0.34, quality: 0.38 },
      { scale: 0.27, quality: 0.32 }, { scale: 0.21, quality: 0.26 }
    ];
  }
  /* Given trial sizes for ladder steps tried so far, decide next step index
     via binary search, or -1 when done. trials: {stepIndex: sizeBytes} */
  function nextExactStep(trials, targetBytes, ladderLen) {
    var lo = 0, hi = ladderLen - 1, bestUnder = -1;
    Object.keys(trials).forEach(function (k) {
      var i = +k;
      if (trials[k] <= targetBytes) { if (bestUnder < 0 || i < bestUnder) bestUnder = i; }
    });
    /* binary search bounds from known results */
    Object.keys(trials).forEach(function (k) {
      var i = +k;
      if (trials[k] > targetBytes) lo = Math.max(lo, i + 1);
      else hi = Math.min(hi, i - 1);
    });
    if (lo > hi) return -1;
    if (bestUnder >= 0 && lo > bestUnder) return -1;
    return Math.floor((lo + Math.min(hi, bestUnder >= 0 ? bestUnder - 1 : hi)) / 2);
  }
  var api = { fmtBytes: fmtBytes, parsePageRange: parsePageRange, pdfInfo: pdfInfo,
    mergePdfs: mergePdfs, extractPages: extractPages, splitPdf: splitPdf,
    compressStructural: compressStructural, imagesToPdf: imagesToPdf,
    buildPack: buildPack, exactSizeLadder: exactSizeLadder, nextExactStep: nextExactStep };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.PdfCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
