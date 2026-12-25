/* OCHAGWU PDF (Documents) suite tests — editor/convert/annotate round-trips.
   Run: node tests/test_doc_core.js */
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const zlib = require('zlib');
const Doc = require('../doc-core.js');
const core = require('../pdf-core.js');
let passed = 0;
function ok(name, cond) { assert(cond, name); passed++; console.log('  ✓', name); }
const validPdf = b => Buffer.from(b.subarray(0, 5)).toString() === '%PDF-';

(async () => {
  console.log('OCHAGWU PDF (Documents) doc-core tests');

  /* typing in editor -> paragraphs -> DOCX -> back (edit round-trip) */
  const typed = [
    { text: 'My Application Letter', bold: true, size: 20, align: 'center' },
    { text: 'Dear Sir/Ma,\nI, Isaac Ochagwu Ijachi, apply for the role. Price & terms <agreed>.' },
    { text: 'Signed: Isaac Ochagwu Ijachi', italic: true }
  ];
  const docx = Doc.paragraphsToDocx(typed, 'My Application Letter');
  ok('DOCX is a ZIP package', docx[0] === 0x50 && docx[1] === 0x4B);
  ok('DOCX opens with python-style central directory', Doc.crc32(new TextEncoder().encode('123456789')) === 0xCBF43926);
  const back = await Doc.docxToParagraphs(docx);
  ok('DOCX round-trip keeps 3 paragraphs', back.length === 3);
  ok('DOCX round-trip keeps heading + bold', back[0].text === 'My Application Letter' && back[0].bold);
  ok('DOCX round-trip keeps line break + XML escapes',
     back[1].text.includes('Isaac Ochagwu Ijachi') && back[1].text.includes('\n') &&
     back[1].text.includes('Price & terms <agreed>'));

  /* deflated DOCX from real Word (zlib-deflated entries) must read too */
  const xml = new TextEncoder().encode('<?xml version="1.0"?><w:document xmlns:w="urn:x"><w:body>' +
    '<w:p><w:r><w:t>Deflated Word paragraph one.</w:t></w:r></w:p>' +
    '<w:p><w:r><w:t>Second </w:t></w:r><w:r><w:tab/></w:r><w:r><w:t>part.</w:t></w:r></w:p>' +
    '</w:body></w:document>');
  const deflated = zlib.deflateRawSync(Buffer.from(xml));
  /* hand-build zip with method 8 */
  const name = new TextEncoder().encode('word/document.xml');
  const crc = Doc.crc32(xml);
  const u16 = v => [v & 255, (v >> 8) & 255];
  const u32 = v => [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >> 24) & 255];
  const local = new Uint8Array([].concat(u32(0x04034b50), u16(20), u16(0x800), u16(8), u16(0), u16(0x21),
    u32(crc), u32(deflated.length), u32(xml.length), u16(name.length), u16(0)));
  const cen = new Uint8Array([].concat(u32(0x02014b50), u16(20), u16(20), u16(0x800), u16(8), u16(0), u16(0x21),
    u32(crc), u32(deflated.length), u32(xml.length), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(0)));
  const cdOff = local.length + name.length + deflated.length;
  const end = new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(1), u16(1),
    u32(cen.length + name.length), u32(cdOff), u16(0)));
  const wordDocx = Buffer.concat([local, name, deflated, cen, name, end]);
  const wordParas = await Doc.docxToParagraphs(new Uint8Array(wordDocx));
  ok('deflated (real Word) DOCX reads', wordParas.length === 2 &&
     wordParas[0].text === 'Deflated Word paragraph one.' && wordParas[1].text === 'Second \tpart.');

  /* Word -> PDF + editor export PDF */
  const pdf = await Doc.paragraphsToPdf(typed, 'My Application Letter');
  ok('paragraphs->PDF valid, 1 page', validPdf(pdf) && (await core.pdfInfo(pdf)).pages === 1);
  const long = Array.from({ length: 60 }, (_, i) => ({ text: 'Paragraph ' + (i + 1) + '. ' + 'Long typed document content for pagination testing. '.repeat(4) }));
  const longPdf = await Doc.paragraphsToPdf(long, 'Long');
  ok('long typed doc paginates', (await core.pdfInfo(longPdf)).pages >= 3);

  /* PDF -> Word text grouping (PDF.js items shape) */
  const items = [[
    { str: 'Hello', transform: [1,0,0,1,56,760] }, { str: 'world', transform: [1,0,0,1,110,760] },
    { str: 'next line', transform: [1,0,0,1,56,744] },
    { str: 'New paragraph', transform: [1,0,0,1,56,700] }
  ]];
  const grouped = Doc.textItemsToParagraphs(items);
  ok('PDF text items group into lines/paragraphs',
     grouped.length === 2 && grouped[0].text === 'Hello world next line' && grouped[1].text === 'New paragraph');
  const pdfWord = Doc.paragraphsToDocx(grouped, 'From PDF');
  ok('PDF->Word DOCX round-trips', (await Doc.docxToParagraphs(pdfWord))[0].text === 'Hello world next line');

  /* annotate: add typed text + highlight + signature on a PDF page */
  const edited = await Doc.annotatePdf(pdf, [
    { page: 0, x: 56, y: 760, text: 'Signed: Isaac Ochagwu Ijachi — 25 Dec 2026', size: 12, highlight: true, w: 320, h: 18 },
    { page: 0, x: 56, y: 120, text: 'APPROVED', size: 20, bold: true, color: [0.78, 0.09, 0.16] }
  ]);
  ok('annotated PDF valid, pages kept, grew', validPdf(edited) &&
     (await core.pdfInfo(edited)).pages === 1 && edited.length > 1000);

  /* form fill */
  const PDFLib = require('../lib/pdf-lib.min.js');
  const fdoc = await PDFLib.PDFDocument.create();
  const fpage = fdoc.addPage([595, 842]);
  const field = fdoc.getForm().createTextField('full_name');
  field.addToPage(fpage, { x: 56, y: 700, width: 300, height: 24 });
  const formPdf = await fdoc.save();
  ok('form fields listed', JSON.stringify(await Doc.listPdfFormFields(formPdf)) === '["full_name"]');
  const filled = await Doc.fillPdfForm(formPdf, { full_name: 'Isaac Ochagwu Ijachi', nope: 'x' });
  ok('form fill reports filled + missing', filled.filled.join() === 'full_name' && filled.missing.join() === 'nope');
  ok('filled form PDF valid', validPdf(filled.bytes));

  /* OCR text -> paragraphs -> DOCX/PDF (engine tested separately) */
  const ocrParas = Doc.textToParagraphs('INVOICE 299\nTotal due today.\n\nThank you.');
  ok('OCR text splits paragraphs', ocrParas.length === 2);
  ok('OCR->DOCX round-trips', (await Doc.docxToParagraphs(Doc.paragraphsToDocx(ocrParas, 'OCR')))[0].text.includes('INVOICE 299'));
  ok('OCR->PDF valid', validPdf(await Doc.paragraphsToPdf(ocrParas, 'OCR')));

  /* images->PDF regression (free core) */
  const jpg = fs.readFileSync(path.join(__dirname, 'fixtures', 'scan.jpg'));
  const imgPdf = await core.imagesToPdf([{ bytes: new Uint8Array(jpg), type: 'jpg' }]);
  ok('images->PDF still works', validPdf(imgPdf));

  const outDir = path.join(__dirname, 'output'); fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'editor-export.docx'), docx);
  fs.writeFileSync(path.join(outDir, 'editor-export.pdf'), pdf);
  fs.writeFileSync(path.join(outDir, 'annotated-signed.pdf'), edited);
  console.log(`\nALL ${passed} DOC TESTS PASSED`);
})().catch(e => { console.error('TEST FAILURE:', e); process.exit(1); });
