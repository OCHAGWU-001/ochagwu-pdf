/* OCHAGWU PDF (Documents) — document suite core.
   DOCX read/write, text->PDF, PDF annotations. Offline, no paid APIs.
   Built by Isaac Ochagwu Ijachi. */
(function (global) {
  'use strict';
  var PDFLib = global.PDFLib;
  if (!PDFLib && typeof require !== 'undefined') {
    try { PDFLib = require('./lib/pdf-lib.min.js'); } catch (e) {}
  }
  /* ---------- ZIP (store) + CRC32 for DOCX writing ---------- */
  var CRC_TABLE = null;
  function crc32(bytes) {
    if (!CRC_TABLE) {
      CRC_TABLE = [];
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        CRC_TABLE[n] = c >>> 0;
      }
    }
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  function u16(v){return [v&255,(v>>8)&255];}
  function u32(v){return [v&255,(v>>8)&255,(v>>16)&255,(v>>24)&255];}
  function zipStore(entries) { /* entries: [{name, data:Uint8Array}] */
    var chunks = [], central = [], offset = 0;
    var enc = new TextEncoder();
    entries.forEach(function (e) {
      var name = enc.encode(e.name), crc = crc32(e.data), size = e.data.length;
      var local = [].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21),
        u32(crc), u32(size), u32(size), u16(name.length), u16(0));
      chunks.push(new Uint8Array(local), name, e.data);
      var cen = [].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21),
        u32(crc), u32(size), u32(size), u16(name.length), u16(0), u16(0), u16(0), u16(0),
        u32(0), u32(offset));
      central.push(new Uint8Array(cen), name);
      offset += local.length + name.length + size;
    });
    var cenSize = central.reduce(function (a, c) { return a + c.length; }, 0);
    var end = new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0),
      u16(entries.length), u16(entries.length), u32(cenSize), u32(offset), u16(0)));
    var all = chunks.concat(central, [end]);
    var total = all.reduce(function (a, c) { return a + c.length; }, 0);
    var out = new Uint8Array(total), pos = 0;
    all.forEach(function (c) { out.set(c, pos); pos += c.length; });
    return out;
  }
  /* ---------- ZIP reading (DOCX) ---------- */
  function findEntries(bytes) {
    var dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var entries = {}, pos = 0, dec = new TextDecoder();
    while (pos + 30 <= bytes.length && dv.getUint32(pos, true) === 0x04034b50) {
      var method = dv.getUint16(pos + 8, true);
      var compSize = dv.getUint32(pos + 18, true);
      var nameLen = dv.getUint16(pos + 26, true);
      var extraLen = dv.getUint16(pos + 28, true);
      var name = dec.decode(bytes.subarray(pos + 30, pos + 30 + nameLen));
      var dataStart = pos + 30 + nameLen + extraLen;
      /* data descriptor flag: sizes may be 0 in local header; fall back to central dir */
      entries[name] = { method: method, compSize: compSize, dataStart: dataStart };
      if (compSize === 0 && method !== 0) break;
      pos = dataStart + compSize;
    }
    /* central directory pass (authoritative sizes/offsets) */
    for (var i = bytes.length - 22; i >= 0; i--) {
      if (dv.getUint32(i, true) === 0x06054b50) {
        var count = dv.getUint16(i + 10, true), cdOff = dv.getUint32(i + 16, true), p = cdOff;
        for (var j = 0; j < count && p + 46 <= bytes.length; j++) {
          var m = dv.getUint16(p + 10, true), cs = dv.getUint32(p + 20, true);
          var nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
          var lho = dv.getUint32(p + 42, true);
          var nm = dec.decode(bytes.subarray(p + 46, p + 46 + nl));
          var lnl = dv.getUint16(lho + 26, true), lel = dv.getUint16(lho + 28, true);
          entries[nm] = { method: m, compSize: cs, dataStart: lho + 30 + lnl + lel };
          p += 46 + nl + el + cl;
        }
        break;
      }
    }
    return entries;
  }
  async function inflateRaw(data) {
    if (typeof DecompressionStream !== 'undefined') {
      var ds = new DecompressionStream('deflate-raw');
      var stream = new Blob([data]).stream().pipeThrough(ds);
      return new Uint8Array(await new Response(stream).arrayBuffer());
    }
    if (typeof require !== 'undefined') {
      var zlib = require('zlib');
      return new Uint8Array(zlib.inflateRawSync(Buffer.from(data)));
    }
    throw new Error('No inflate engine available');
  }
  async function readZipEntry(bytes, name) {
    var e = findEntries(bytes)[name];
    if (!e) throw new Error('Not a valid DOCX (missing ' + name + ')');
    var comp = bytes.subarray(e.dataStart, e.dataStart + e.compSize);
    if (e.method === 0) return comp.slice();
    if (e.method === 8) return inflateRaw(comp);
    throw new Error('Unsupported ZIP compression method ' + e.method);
  }
  /* ---------- DOCX <-> paragraphs ---------- */
  function xmlEsc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  function xmlUnesc(s){return String(s).replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&#(\d+);/g,function(m,n){return String.fromCharCode(+n);}).replace(/&amp;/g,'&');}
  /* paragraphs: [{text, bold?, italic?, size?, align?}] or plain strings */
  function paragraphsToDocx(paragraphs, title) {
    var enc = new TextEncoder();
    var body = paragraphs.map(function (p) {
      if (typeof p === 'string') p = { text: p };
      var runs = String(p.text || '').split('\n').map(function (line, i) {
        var rPr = '';
        if (p.bold) rPr += '<w:b/>';
        if (p.italic) rPr += '<w:i/>';
        if (p.size) rPr += '<w:sz w:val="' + Math.round(p.size * 2) + '"/>';
        return (i ? '<w:r><w:br/></w:r>' : '') +
          '<w:r>' + (rPr ? '<w:rPr>' + rPr + '</w:rPr>' : '') +
          '<w:t xml:space="preserve">' + xmlEsc(line) + '</w:t></w:r>';
      }).join('');
      var jc = p.align ? '<w:pPr><w:jc w:val="' + p.align + '"/></w:pPr>' : '';
      return '<w:p>' + jc + runs + '</w:p>';
    }).join('');
    var docXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
      body + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>' +
      '<w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>';
    var types = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>';
    var rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>';
    var core = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ' +
      'xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>' + xmlEsc(title || 'Document') + '</dc:title>' +
      '<dc:creator>Isaac Ochagwu Ijachi — OCHAGWU PDF (Documents)</dc:creator></cp:coreProperties>';
    return zipStore([
      { name: '[Content_Types].xml', data: enc.encode(types) },
      { name: '_rels/.rels', data: enc.encode(rels) },
      { name: 'word/document.xml', data: enc.encode(docXml) },
      { name: 'docProps/core.xml', data: enc.encode(core) }
    ]);
  }
  async function docxToParagraphs(bytes) {
    var xml = new TextDecoder().decode(await readZipEntry(bytes, 'word/document.xml'));
    var paras = [];
    var pRe = /<w:p(?:\s[^>]*)?>([\s\S]*?)<\/w:p>|<w:p(?:\s[^>]*)?\/>/g, m;
    while ((m = pRe.exec(xml))) {
      var inner = m[1] || '';
      var text = '';
      var tRe = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\/>|<w:br\/>/g, t;
      while ((t = tRe.exec(inner))) {
        if (t[1] !== undefined) text += xmlUnesc(t[1]);
        else text += (t[0].indexOf('tab') >= 0 ? '\t' : '\n');
      }
      var bold = /<w:b(?:\s[^>]*)?\/>/.test(inner) && !/<w:b w:val="(?:0|false)"/.test(inner);
      var italic = /<w:i(?:\s[^>]*)?\/>/.test(inner);
      var sz = inner.match(/<w:sz w:val="(\d+)"/);
      paras.push({ text: text, bold: bold, italic: italic, size: sz ? (+sz[1]) / 2 : null });
    }
    return paras;
  }
  function textToParagraphs(text) {
    return String(text || '').replace(/\r\n/g, '\n').split(/\n{2,}/).map(function (b) {
      return { text: b.trim() };
    }).filter(function (p) { return p.text.length; });
  }
  function paragraphsToText(paras) {
    return paras.map(function (p) { return typeof p === 'string' ? p : p.text; }).join('\n\n');
  }
  /* ---------- paragraphs -> PDF (Word->PDF, OCR->PDF, editor export) ---------- */
  function wrapLine(text, font, size, maxW) {
    var words = String(text).split(/\s+/), lines = [], cur = '';
    words.forEach(function (w) {
      var trial = cur ? cur + ' ' + w : w;
      if (font.widthOfTextAtSize(trial, size) > maxW && cur) { lines.push(cur); cur = w; }
      else cur = trial;
      while (font.widthOfTextAtSize(cur, size) > maxW && cur.length > 1) {
        var cut = cur.length - 1;
        while (cut > 1 && font.widthOfTextAtSize(cur.slice(0, cut), size) > maxW) cut--;
        lines.push(cur.slice(0, cut)); cur = cur.slice(cut);
      }
    });
    if (cur || !lines.length) lines.push(cur);
    return lines;
  }
  /* WinAnsi-safe: replace chars Helvetica cannot encode */
  function pdfSafe(s) {
    return String(s).replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"')
      .replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...')
      .replace(/[^\x20-\x7E\xA0-\xFF\n\t]/g, '?');
  }
  async function paragraphsToPdf(paragraphs, title) {
    if (!PDFLib) throw new Error('PDF engine not loaded');
    var doc = await PDFLib.PDFDocument.create();
    var reg = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
    var bold = await doc.embedFont(PDFLib.StandardFonts.HelveticaBold);
    var ital = await doc.embedFont(PDFLib.StandardFonts.HelveticaOblique);
    var PW = 595.28, PH = 841.89, M = 56, maxW = PW - M * 2;
    var page = doc.addPage([PW, PH]), y = PH - M;
    function newPage() { page = doc.addPage([PW, PH]); y = PH - M; }
    paragraphs.forEach(function (p) {
      if (typeof p === 'string') p = { text: p };
      var size = Math.min(28, Math.max(9, p.size || 12));
      var font = p.bold ? bold : (p.italic ? ital : reg);
      var lh = size * 1.45;
      String(p.text || '').split('\n').forEach(function (raw) {
        wrapLine(pdfSafe(raw), font, size, maxW).forEach(function (line) {
          if (y - lh < M) newPage();
          y -= lh;
          var x = M;
          if (p.align === 'center') x = M + (maxW - font.widthOfTextAtSize(line, size)) / 2;
          if (p.align === 'right') x = M + maxW - font.widthOfTextAtSize(line, size);
          page.drawText(line, { x: x, y: y, size: size, font: font, color: PDFLib.rgb(0.08, 0.09, 0.14) });
        });
      });
      y -= size * 0.7;
    });
    doc.setTitle(title || 'Document');
    doc.setProducer('OCHAGWU PDF (Documents)');
    doc.setCreator('Isaac Ochagwu Ijachi');
    return doc.save({ useObjectStreams: true });
  }
  /* ---------- PDF editor: add typed text / highlight / signature line ----------
     edits: [{page:0-based, x, y (from top, points), text, size, color:[r,g,b],
              highlight?:bool, w?, h?}]  Honest limit: this ADDS text/annotations
     on top; it does not rewrite the PDF's original embedded text. */
  async function annotatePdf(bytes, edits) {
    if (!PDFLib) throw new Error('PDF engine not loaded');
    var doc = await PDFLib.PDFDocument.load(bytes);
    var font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
    var bold = await doc.embedFont(PDFLib.StandardFonts.HelveticaBold);
    edits.forEach(function (e) {
      var page = doc.getPage(Math.min(e.page || 0, doc.getPageCount() - 1));
      var H = page.getSize().height;
      if (e.highlight) {
        page.drawRectangle({ x: e.x, y: H - e.y - (e.h || 16), width: e.w || 160, height: e.h || 16,
          color: PDFLib.rgb(1, 0.92, 0.35), opacity: 0.45 });
      }
      if (e.text) {
        String(e.text).split('\n').forEach(function (line, i) {
          page.drawText(pdfSafe(line), { x: e.x, y: H - e.y - (e.size || 12) - i * (e.size || 12) * 1.35,
            size: e.size || 12, font: e.bold ? bold : font,
            color: PDFLib.rgb.apply(null, e.color || [0.05, 0.05, 0.1]) });
        });
      }
    });
    doc.setProducer('OCHAGWU PDF (Documents)');
    return doc.save({ useObjectStreams: true });
  }
  /* Fill AcroForm fields where the PDF has them. values: {fieldName: text} */
  async function fillPdfForm(bytes, values) {
    if (!PDFLib) throw new Error('PDF engine not loaded');
    var doc = await PDFLib.PDFDocument.load(bytes);
    var form = doc.getForm(), filled = [], missing = [];
    Object.keys(values).forEach(function (name) {
      try {
        var f = form.getTextField(name);
        f.setText(String(values[name])); filled.push(name);
      } catch (err) { missing.push(name); }
    });
    return { bytes: await doc.save({ useObjectStreams: true }), filled: filled, missing: missing };
  }
  async function listPdfFormFields(bytes) {
    if (!PDFLib) throw new Error('PDF engine not loaded');
    var doc = await PDFLib.PDFDocument.load(bytes);
    return doc.getForm().getFields().map(function (f) { return f.getName(); });
  }
  /* Group PDF.js text items into lines/paragraphs for PDF->Word.
     items: [{str, transform:[a,b,c,d,x,y], height}] per page. */
  function textItemsToParagraphs(pagesItems) {
    var paras = [];
    pagesItems.forEach(function (items) {
      var lines = {};
      items.forEach(function (it) {
        if (!it.str || !it.str.trim()) return;
        var y = Math.round(it.transform[5] / 4) * 4;
        (lines[y] = lines[y] || []).push(it);
      });
      var ys = Object.keys(lines).map(Number).sort(function (a, b) { return b - a; });
      var cur = '', lastY = null;
      ys.forEach(function (y) {
        var line = lines[y].sort(function (a, b) { return a.transform[4] - b.transform[4]; })
          .map(function (i) { return i.str; }).join(' ').replace(/\s+/g, ' ').trim();
        if (!line) return;
        if (lastY !== null && lastY - y > 26 && cur) { paras.push({ text: cur }); cur = line; }
        else cur = cur ? cur + ' ' + line : line;
        lastY = y;
      });
      if (cur) paras.push({ text: cur });
    });
    return paras;
  }
  var api = { crc32: crc32, zipStore: zipStore, readZipEntry: readZipEntry,
    paragraphsToDocx: paragraphsToDocx, docxToParagraphs: docxToParagraphs,
    textToParagraphs: textToParagraphs, paragraphsToText: paragraphsToText,
    paragraphsToPdf: paragraphsToPdf, annotatePdf: annotatePdf,
    fillPdfForm: fillPdfForm, listPdfFormFields: listPdfFormFields,
    textItemsToParagraphs: textItemsToParagraphs, pdfSafe: pdfSafe };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.DocCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
