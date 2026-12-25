/* OCHAGWU PDF (Documents) Sheets + Slides tests. Run: node tests/test_suite_core.js */
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const Suite = require('../suite-core.js');
const Doc = require('../doc-core.js');
let passed = 0;
function ok(name, cond) { assert(cond, name); passed++; console.log('  ✓', name); }
(async () => {
  console.log('OCHAGWU PDF (Documents) suite tests');
  /* sheets typing + formulas */
  const grid = [
    ['Item', 'Qty', 'Price', 'Total'],
    ['Rice', '2', '85000', '=B2*C2'],
    ['Beans', '1', '62000', '=B3*C3'],
    ['', '', 'TOTAL', '=SUM(D2:D3)'],
    ['Avg price', '=AVERAGE(C2:C3)', 'Max', '=MAX(C2:C3)'],
    ['Check', '=(2+3)*4', 'Count', '=COUNT(C2:C3)']
  ];
  const computed = Suite.computeGrid(grid);
  ok('formula =B2*C2', computed[1][3] === '170000');
  ok('formula =SUM range', computed[3][3] === '232000');
  ok('formula =AVERAGE', computed[4][1] === '73500');
  ok('formula =MAX', computed[4][3] === '85000');
  ok('formula parentheses arithmetic', computed[5][1] === '20');
  ok('formula =COUNT', computed[5][3] === '2');
  ok('cycle formula flagged, no hang', Suite.computeGrid([['=B1', '=A1']])[0][0] === '#CYCLE!' ||
     Suite.computeGrid([['=B1', '=A1']])[0][0] === '#ERR!');
  /* CSV round-trip with quotes/commas */
  const csv = Suite.gridToCsv([['a,b', 'say "hi"'], ['1', '2']]);
  const back = Suite.csvToGrid(csv);
  ok('CSV round-trip quotes/commas', back[0][0] === 'a,b' && back[0][1] === 'say "hi"');
  /* XLSX export -> import round-trip, formulas kept */
  const xlsx = Suite.gridToXlsx(grid, 'Sales');
  ok('XLSX is ZIP package', xlsx[0] === 0x50 && xlsx[1] === 0x4B);
  const gridBack = await Suite.xlsxToGrid(xlsx);
  ok('XLSX round-trip values', gridBack[1][0] === 'Rice' && gridBack[1][2] === '85000');
  ok('XLSX round-trip formula kept', gridBack[1][3] === '=B2*C2' && gridBack[3][3] === '=SUM(D2:D3)');
  ok('XLSX re-import computes same total', Suite.computeGrid(gridBack)[3][3] === '232000');
  /* slides create -> PPTX -> import */
  const deck = [
    { title: 'OCHAGWU PDF (Documents)', body: 'Type and edit\nConvert and OCR' },
    { title: 'Premium $2.99', body: 'One-time, no subscription' },
    { title: 'Thank you', body: 'Questions?' }
  ];
  const pptx = Suite.slidesToPptx(deck, 'Launch');
  ok('PPTX is ZIP package', pptx[0] === 0x50 && pptx[1] === 0x4B);
  const deckBack = await Suite.pptxToSlides(pptx);
  ok('PPTX round-trip 3 slides', deckBack.length === 3);
  ok('PPTX round-trip title/body', deckBack[0].title === 'OCHAGWU PDF (Documents)' &&
     deckBack[0].body.includes('Type and edit') && deckBack[1].title === 'Premium $2.99');
  /* slides -> PDF export path */
  const paras = [];
  deck.forEach(s => { paras.push({ text: s.title, bold: true, size: 22 }); paras.push({ text: s.body }); });
  const pdf = await Doc.paragraphsToPdf(paras, 'Launch');
  ok('slides->PDF valid', Buffer.from(pdf.subarray(0, 5)).toString() === '%PDF-');
  const outDir = path.join(__dirname, 'output'); fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'sheet-export.xlsx'), xlsx);
  fs.writeFileSync(path.join(outDir, 'deck-export.pptx'), pptx);
  console.log(`\nALL ${passed} SUITE TESTS PASSED`);
})().catch(e => { console.error('TEST FAILURE:', e); process.exit(1); });
