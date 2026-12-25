/* File-picker persistence self-test (Android WebView + Windows WebView2
   share this JS): select images -> Done -> thumbnails retained, cancel
   keeps selection, Create PDF works. Needs jsdom:
   NODE_PATH=/tmp/jsdomtest/node_modules node tests/test_file_picker.js */
'use strict';
let JSDOM;
try { ({ JSDOM } = require('jsdom')); }
catch (e) { console.log('SKIP: jsdom not installed (self-test only)'); process.exit(0); }
const fs = require('fs'), assert = require('assert'), path = require('path');
const root = path.join(__dirname, '..');
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
html = html.replace(/<script src="(pdf\.min|tesseract)[^"]*"><\/script>/g, '');
for (const f of ['lib/pdf-lib.min.js', 'pdf-core.js', 'doc-core.js', 'suite-core.js', 'premium.js', 'seasonal.js']) {
  const tag = `<script src="${path.basename(f)}"></script>`;
  html = html.replace(tag, () => '<script>' +
    fs.readFileSync(path.join(root, f), 'utf8').replace(/<\/script>/g, '<\\/script>') + '</script>');
}
let n = 0; const ok = (name, c) => { assert(c, name); n++; console.log('  ✓', name); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const dom = new JSDOM(html, { url: 'https://localhost/', runScripts: 'dangerously', pretendToBeVisual: true,
    beforeParse(w) {
      w.URL.createObjectURL = () => 'blob:thumb';
      w.URL.revokeObjectURL = () => {};
      w.HTMLElement.prototype.scrollIntoView = function () {};
      w.HTMLAnchorElement.prototype.click = function () {};
      w.localStorage.setItem('ochagwu_trial', JSON.stringify({ startedAt: Date.now() })); // Premium trial: images unlocked
    } });
  const w = dom.window, d = w.document;
  d.querySelector('[data-panel="images"]').click();
  const drop = d.querySelector('[data-drop="images"]'), input = drop.querySelector('input');
  let clicks = 0; const realClick = input.click.bind(input);
  input.click = () => { clicks++; input.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
  drop.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  ok('one tap opens picker exactly once (no bubbled re-open)', clicks === 1);

  const png = fs.readFileSync(path.join(root, 'tests/fixtures/page.png'));
  const jpg = fs.readFileSync(path.join(root, 'tests/fixtures/scan.jpg'));
  const files = [new w.File([png], 'page.png', { type: 'image/png' }),
                 new w.File([jpg], 'scan.jpg', { type: 'image/jpeg' })];
  Object.defineProperty(input, 'files', { value: files, configurable: true });
  input.dispatchEvent(new w.Event('change', { bubbles: true }));
  await sleep(300);
  let items = d.querySelectorAll('#files-images li');
  ok('Done returns both images to the app', items.length === 2);
  ok('thumbnails rendered', d.querySelectorAll('#files-images img.thumb').length === 2);
  ok('ready message shown', /2 image\(s\) ready/.test(d.querySelector('#res-images').textContent));

  input.dispatchEvent(new w.Event('cancel', { bubbles: true }));
  Object.defineProperty(input, 'files', { value: [], configurable: true });
  input.dispatchEvent(new w.Event('change', { bubbles: true }));
  await sleep(100);
  ok('cancel/empty pick keeps selection', d.querySelectorAll('#files-images li').length === 2);

  d.querySelector('[data-panel="editor"]').click();
  d.querySelector('[data-panel="images"]').click();
  ok('selection retained across panel switches', d.querySelectorAll('#files-images li').length === 2);

  d.querySelector('#btn-images').click();
  await sleep(800);
  ok('Create PDF from retained images', /Created a 2-page PDF/.test(d.querySelector('#res-images').textContent));
  console.log(n + ' file-picker tests passed');
  dom.window.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
