/* OCHAGWU PDF (Documents) — Sheets + Slides core.
   XLSX/CSV/PPTX read-write, basic formulas. Offline, no paid APIs.
   Built by Isaac Ochagwu Ijachi. */
(function (global) {
  'use strict';
  var Doc = global.DocCore;
  if (!Doc && typeof require !== 'undefined') { try { Doc = require('./doc-core.js'); } catch (e) {} }
  function xmlEsc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  function xmlUnesc(s){return String(s).replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&#(\d+);/g,function(m,n){return String.fromCharCode(+n);}).replace(/&amp;/g,'&');}
  /* ---------- Sheets ---------- */
  function colName(i){var s='';i++;while(i>0){var m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26);}return s;}
  function colIndex(name){var n=0;for(var i=0;i<name.length;i++)n=n*26+(name.charCodeAt(i)-64);return n-1;}
  function parseRef(ref){var m=String(ref).toUpperCase().match(/^([A-Z]+)(\d+)$/);if(!m)return null;return{col:colIndex(m[1]),row:+m[2]-1};}
  /* grid: 2D array of raw strings. Formulas: =SUM(A1:A3) =AVERAGE =MIN =MAX =COUNT
     =A1+B2*3, parentheses, cell refs. Returns computed display values 2D. */
  function computeGrid(grid) {
    var memo = {}, visiting = {};
    function cellVal(r, c) {
      var key = r + ',' + c;
      if (key in memo) return memo[key];
      if (visiting[key]) return '#CYCLE!';
      var raw = (grid[r] && grid[r][c] !== undefined) ? String(grid[r][c]) : '';
      if (raw.charAt(0) !== '=') {
        var n = raw.trim() === '' ? '' : (isNaN(Number(raw)) ? raw : Number(raw));
        memo[key] = n; return n;
      }
      visiting[key] = 1;
      try { memo[key] = evalFormula(raw.slice(1)); }
      catch (e) { memo[key] = '#ERR!'; }
      delete visiting[key];
      return memo[key];
    }
    function rangeVals(a, b) {
      var vals = [];
      for (var r = Math.min(a.row, b.row); r <= Math.max(a.row, b.row); r++)
        for (var c = Math.min(a.col, b.col); c <= Math.max(a.col, b.col); c++) {
          var v = cellVal(r, c); if (typeof v === 'number') vals.push(v);
        }
      return vals;
    }
    function evalFormula(expr) {
      expr = expr.toUpperCase().replace(/\s+/g, '');
      var fn = expr.match(/^(SUM|AVERAGE|MIN|MAX|COUNT)\(([A-Z]+\d+):([A-Z]+\d+)\)$/);
      if (fn) {
        var vals = rangeVals(parseRef(fn[2]), parseRef(fn[3]));
        if (fn[1] === 'COUNT') return vals.length;
        if (!vals.length) return 0;
        if (fn[1] === 'SUM') return vals.reduce(function(a,b){return a+b;},0);
        if (fn[1] === 'AVERAGE') return vals.reduce(function(a,b){return a+b;},0)/vals.length;
        if (fn[1] === 'MIN') return Math.min.apply(null, vals);
        return Math.max.apply(null, vals);
      }
      /* arithmetic with cell refs — tokenise, never eval() */
      var tokens = expr.match(/([A-Z]+\d+|\d+(?:\.\d+)?|[+\-*/()])/g);
      if (!tokens || tokens.join('') !== expr) throw new Error('bad formula');
      var pos = 0;
      function peek(){return tokens[pos];}
      function parseExpr(){var v=parseTerm();while(peek()==='+'||peek()==='-'){var op=tokens[pos++];var r=parseTerm();v=op==='+'?v+r:v-r;}return v;}
      function parseTerm(){var v=parseFactor();while(peek()==='*'||peek()==='/'){var op=tokens[pos++];var r=parseFactor();v=op==='*'?v*r:(r===0?NaN:v/r);}return v;}
      function parseFactor(){
        var t=tokens[pos++];
        if(t==='('){var v=parseExpr();if(tokens[pos++]!==')')throw new Error('paren');return v;}
        if(t==='-')return -parseFactor();
        if(/^[A-Z]+\d+$/.test(t)){var ref=parseRef(t);var cv=cellVal(ref.row,ref.col);if(typeof cv==='string'&&cv.charAt(0)==='#')throw new Error(cv);return typeof cv==='number'?cv:0;}
        return Number(t);
      }
      var out = parseExpr();
      if (pos !== tokens.length) throw new Error('trailing');
      return out;
    }
    return grid.map(function (row, r) {
      return row.map(function (_, c) {
        var v = cellVal(r, c);
        return typeof v === 'number' ? String(Math.round(v * 1e10) / 1e10) : String(v);
      });
    });
  }
  function gridToCsv(grid) {
    return grid.map(function (row) {
      return row.map(function (v) {
        v = String(v === undefined ? '' : v);
        return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
      }).join(',');
    }).join('\n');
  }
  function csvToGrid(text) {
    var rows = [], row = [], cur = '', inQ = false, s = String(text).replace(/\r\n/g, '\n');
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (inQ) {
        if (ch === '"' && s[i+1] === '"') { cur += '"'; i++; }
        else if (ch === '"') inQ = false;
        else cur += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === ',') { row.push(cur); cur = ''; }
      else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += ch;
    }
    row.push(cur); rows.push(row);
    return rows.filter(function (r) { return r.some(function (c) { return c !== ''; }); });
  }
  function gridToXlsx(grid, sheetName) {
    var enc = new TextEncoder();
    var rowsXml = grid.map(function (row, r) {
      var cells = row.map(function (v, c) {
        v = String(v === undefined ? '' : v);
        if (v === '') return '';
        var ref = colName(c) + (r + 1);
        if (v.charAt(0) === '=')
          return '<c r="' + ref + '"><f>' + xmlEsc(v.slice(1).toUpperCase()) + '</f></c>';
        if (!isNaN(Number(v)))
          return '<c r="' + ref + '"><v>' + Number(v) + '</v></c>';
        return '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + xmlEsc(v) + '</t></is></c>';
      }).join('');
      return '<row r="' + (r + 1) + '">' + cells + '</row>';
    }).join('');
    var sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
      rowsXml + '</sheetData></worksheet>';
    var workbook = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
      '<sheet name="' + xmlEsc(sheetName || 'Sheet1') + '" sheetId="1" r:id="rId1"/></sheets></workbook>';
    var types = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>';
    var rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>';
    var wbRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>';
    return Doc.zipStore([
      { name: '[Content_Types].xml', data: enc.encode(types) },
      { name: '_rels/.rels', data: enc.encode(rels) },
      { name: 'xl/workbook.xml', data: enc.encode(workbook) },
      { name: 'xl/_rels/workbook.xml.rels', data: enc.encode(wbRels) },
      { name: 'xl/worksheets/sheet1.xml', data: enc.encode(sheet) }
    ]);
  }
  async function xlsxToGrid(bytes) {
    var dec = new TextDecoder();
    var shared = [];
    try {
      var ss = dec.decode(await Doc.readZipEntry(bytes, 'xl/sharedStrings.xml'));
      var siRe = /<si>([\s\S]*?)<\/si>/g, m;
      while ((m = siRe.exec(ss))) {
        var txt = '', tRe = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g, t;
        while ((t = tRe.exec(m[1]))) txt += xmlUnesc(t[1]);
        shared.push(txt);
      }
    } catch (e) { /* inline strings only */ }
    var sheet = dec.decode(await Doc.readZipEntry(bytes, 'xl/worksheets/sheet1.xml'));
    var grid = [];
    var rowRe = /<row[^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/row>|<row[^>]*>([\s\S]*?)<\/row>/g, rm;
    while ((rm = rowRe.exec(sheet))) {
      var rIdx = rm[1] ? +rm[1] - 1 : grid.length;
      var inner = rm[2] !== undefined ? rm[2] : rm[3];
      var row = [];
      var cRe = /<c\s[^>]*r="([A-Z]+)\d+"([^>]*)>([\s\S]*?)<\/c>/g, cm;
      while ((cm = cRe.exec(inner))) {
        var c = colIndex(cm[1]), attrs = cm[2], body = cm[3], val = '';
        var f = body.match(/<f[^>]*>([\s\S]*?)<\/f>/);
        var v = body.match(/<v>([\s\S]*?)<\/v>/);
        var is = body.match(/<is>[\s\S]*?<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/);
        if (f) val = '=' + xmlUnesc(f[1]);
        else if (/t="s"/.test(attrs) && v) val = shared[+v[1]] || '';
        else if (is) val = xmlUnesc(is[1]);
        else if (v) val = xmlUnesc(v[1]);
        while (row.length <= c) row.push('');
        row[c] = val;
      }
      while (grid.length <= rIdx) grid.push([]);
      grid[rIdx] = row;
    }
    return grid;
  }
  /* ---------- Slides ---------- */
  /* slides: [{title, body}] body lines separated by \n (bullets) */
  function slidesToPptx(slides, title) {
    var enc = new TextEncoder();
    function txBox(id, name, x, y, cx, cy, paras, size, bold) {
      var ps = paras.map(function (t) {
        return '<a:p><a:r><a:rPr lang="en-GB" sz="' + size * 100 + '"' + (bold ? ' b="1"' : '') +
          '/><a:t>' + xmlEsc(t) + '</a:t></a:r></a:p>';
      }).join('');
      return '<p:sp><p:nvSpPr><p:cNvPr id="' + id + '" name="' + name + '"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr/></p:nvSpPr>' +
        '<p:spPr><a:xfrm><a:off x="' + x + '" y="' + y + '"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm>' +
        '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>' +
        '<p:txBody><a:bodyPr wrap="square"><a:normAutofit/></a:bodyPr><a:lstStyle/>' + ps + '</p:txBody></p:sp>';
    }
    var entries = [];
    var slideIds = slides.map(function (_, i) {
      return '<p:sldId id="' + (256 + i) + '" r:id="rId' + (i + 2) + '"/>';
    }).join('');
    var presentation = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
      'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">' +
      '<p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>' +
      '<p:sldIdLst>' + slideIds + '</p:sldIdLst>' +
      '<p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>';
    var presRels = ['<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>']
      .concat(slides.map(function (_, i) {
        return '<Relationship Id="rId' + (i + 2) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide' + (i + 1) + '.xml"/>';
      })).join('');
    var master = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
      'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">' +
      '<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>' +
      '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>' +
      '</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>' +
      '<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>' +
      '<p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>';
    var layout = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
      'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank">' +
      '<p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>' +
      '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>' +
      '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>';
    var theme = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="OCHAGWU">' +
      '<a:themeElements><a:clrScheme name="OCHAGWU">' +
      '<a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1>' +
      '<a:dk2><a:srgbClr val="1F3864"/></a:dk2><a:lt2><a:srgbClr val="E7E6E6"/></a:lt2>' +
      '<a:accent1><a:srgbClr val="C8102E"/></a:accent1><a:accent2><a:srgbClr val="ED7D31"/></a:accent2>' +
      '<a:accent3><a:srgbClr val="A5A5A5"/></a:accent3><a:accent4><a:srgbClr val="FFC000"/></a:accent4>' +
      '<a:accent5><a:srgbClr val="5B9BD5"/></a:accent5><a:accent6><a:srgbClr val="70AD47"/></a:accent6>' +
      '<a:hlink><a:srgbClr val="0563C1"/></a:hlink><a:folHlink><a:srgbClr val="954F72"/></a:folHlink></a:clrScheme>' +
      '<a:fontScheme name="OCHAGWU"><a:majorFont><a:latin typeface="Calibri"/></a:majorFont>' +
      '<a:minorFont><a:latin typeface="Calibri"/></a:minorFont></a:fontScheme>' +
      '<a:fmtScheme name="OCHAGWU"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst>' +
      '<a:lnStyleLst><a:ln><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst>' +
      '<a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>' +
      '<a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme>' +
      '</a:themeElements></a:theme>';
    var types = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>' +
      '<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>' +
      '<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>' +
      '<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>' +
      slides.map(function (_, i) {
        return '<Override PartName="/ppt/slides/slide' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>';
      }).join('') + '</Types>';
    function relsXml(inner){return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + inner + '</Relationships>';}
    entries.push(
      { name: '[Content_Types].xml', data: enc.encode(types) },
      { name: '_rels/.rels', data: enc.encode(relsXml('<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>')) },
      { name: 'ppt/presentation.xml', data: enc.encode(presentation) },
      { name: 'ppt/_rels/presentation.xml.rels', data: enc.encode(relsXml(presRels)) },
      { name: 'ppt/slideMasters/slideMaster1.xml', data: enc.encode(master) },
      { name: 'ppt/slideMasters/_rels/slideMaster1.xml.rels', data: enc.encode(relsXml(
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>' +
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>')) },
      { name: 'ppt/slideLayouts/slideLayout1.xml', data: enc.encode(layout) },
      { name: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels', data: enc.encode(relsXml(
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>')) },
      { name: 'ppt/theme/theme1.xml', data: enc.encode(theme) }
    );
    slides.forEach(function (s, i) {
      var bullets = String(s.body || '').split('\n').filter(function (l) { return l.trim(); })
        .map(function (l) { return '•  ' + l.replace(/^[-•]\s*/, ''); });
      var slide = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
        'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree>' +
        '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>' +
        '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>' +
        txBox(2, 'Title', 685800, 457200, 10820400, 1143000, [s.title || ''], 32, true) +
        txBox(3, 'Body', 685800, 1828800, 10820400, 4114800, bullets.length ? bullets : [''], 20, false) +
        '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>';
      entries.push({ name: 'ppt/slides/slide' + (i + 1) + '.xml', data: enc.encode(slide) });
      entries.push({ name: 'ppt/slides/_rels/slide' + (i + 1) + '.xml.rels', data: enc.encode(relsXml(
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>')) });
    });
    return Doc.zipStore(entries);
  }
  async function pptxToSlides(bytes) {
    var dec = new TextDecoder(), slides = [];
    for (var i = 1; i <= 200; i++) {
      var xml;
      try { xml = dec.decode(await Doc.readZipEntry(bytes, 'ppt/slides/slide' + i + '.xml')); }
      catch (e) { break; }
      var texts = [], tRe = /<a:t>([\s\S]*?)<\/a:t>/g, t;
      while ((t = tRe.exec(xml))) texts.push(xmlUnesc(t[1]));
      slides.push({ title: texts[0] || '', body: texts.slice(1).join('\n').replace(/^•\s*/gm, '') });
    }
    if (!slides.length) throw new Error('No slides found — not a valid PPTX');
    return slides;
  }
  var api = { colName: colName, parseRef: parseRef, computeGrid: computeGrid,
    gridToCsv: gridToCsv, csvToGrid: csvToGrid, gridToXlsx: gridToXlsx,
    xlsxToGrid: xlsxToGrid, slidesToPptx: slidesToPptx, pptxToSlides: pptxToSlides };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.SuiteCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
