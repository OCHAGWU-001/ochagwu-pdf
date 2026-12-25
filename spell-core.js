/* OCHAGWU PDF spell check — offline, on-device. Dictionary: SCOWL
   2020.12.07 (see DICTIONARY-LICENCE.md) + Nigerian English terms.
   Honest scope: dictionary spelling + light grammar checks (repeated
   words, a/an, capital after full stop, double spaces). Not a full
   grammar AI — suggestions are ranked by edit distance + word commonness. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SpellCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var dict = [], set = {}, rank = {}, custom = {}, ignored = {};
  var COMMON_MISSPELLINGS = {occured:1,writting:1,recieve:1,adress:1,goverment:1,seperate:1,enviroment:1,accomodate:1,definately:1,neccessary:1,teh:1,wich:1,thier:1,freind:1,langage:1,documnet:1,speling:1,libary:1,calender:1,alot:1,untill:1,withing:1,comming:1,begining:1,existance:1,independant:1,publically:1,realy:1,finaly:1,usualy:1,basicly:1,accross:1,apparantly:1,arguement:1,beleive:1,buisness:1,concious:1,experiance:1,foriegn:1,grammer:1,happend:1,knowlege:1,liason:1,maintainance:1,noticable:1,preferance:1,refering:1,rember:1,rythm:1,succesful:1,tommorrow:1,vaccuum:1,wierd:1};
  function load(words) {
    dict = words; set = {}; rank = {};
    for (var i = 0; i < words.length; i++) { set[words[i]] = 1; rank[words[i]] = i; }
  }
  function norm(w) { return String(w || '').toLowerCase().replace(/’/g, "'"); }
  function known(w) {
    var k = norm(w);
    if (!k) return true;
    if (COMMON_MISSPELLINGS[k]) return false;
    if (set[k] || custom[k] || ignored[k]) return true;
    if (/^[0-9]/.test(k)) return true;               // numbers, dates
    if (/^[A-Z]{2,}$/.test(w)) return true;          // acronyms INEC, WAEC
    if (k.indexOf('-') > 0) return k.split('-').every(known);
    if (/'s$/.test(k) && set[k.slice(0, -2)]) return true;
    if (/s'$/.test(k) && set[k.slice(0, -1)]) return true;
    // regular inflections of known stems
    var stems = [k.replace(/ies$/, 'y'), k.replace(/es$/, ''), k.replace(/s$/, ''),
      k.replace(/ing$/, ''), k.replace(/ing$/, 'e'), k.replace(/(.)\1ing$/, '$1'),
      k.replace(/ed$/, ''), k.replace(/ed$/, 'e'), k.replace(/(.)\1ed$/, '$1'),
      k.replace(/ly$/, ''), k.replace(/er$/, ''), k.replace(/est$/, '')];
    for (var i = 0; i < stems.length; i++) if (stems[i] && stems[i] !== k && set[stems[i]]) return true;
    return false;
  }
  function edits1(w) {
    var out = {}, alpha = 'abcdefghijklmnopqrstuvwxyz', i, j;
    for (i = 0; i < w.length; i++) out[w.slice(0, i) + w.slice(i + 1)] = 1;                    // delete
    for (i = 0; i < w.length - 1; i++) out[w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2)] = 1; // transpose
    for (i = 0; i < w.length; i++) for (j = 0; j < 26; j++) out[w.slice(0, i) + alpha[j] + w.slice(i + 1)] = 1; // replace
    for (i = 0; i <= w.length; i++) for (j = 0; j < 26; j++) out[w.slice(0, i) + alpha[j] + w.slice(i)] = 1;   // insert
    return Object.keys(out);
  }
  function dist(a, b) { // Damerau–Levenshtein, small words only
    var m = a.length, n = b.length, d = [], i, j;
    for (i = 0; i <= m; i++) { d[i] = [i]; }
    for (j = 0; j <= n; j++) d[0][j] = j;
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) {
      var c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[m][n];
  }
  function suggest(word, limit) {
    limit = limit || 6;
    var w = norm(word), found = {}, i, c;
    if (known(w)) return [];
    var e1 = edits1(w);
    for (i = 0; i < e1.length; i++) if (set[e1[i]] || custom[e1[i]]) found[e1[i]] = 1;
    if (Object.keys(found).length < limit) { // second edit round, capped
      for (i = 0; i < e1.length && Object.keys(found).length < 40; i++) {
        var e2 = edits1(e1[i]);
        for (var j = 0; j < e2.length; j++) if (set[e2[j]]) found[e2[j]] = 2;
      }
    }
    // split-word suggestion: "alot" -> "a lot"
    for (i = 1; i < w.length; i++)
      if (set[w.slice(0, i)] && set[w.slice(i)]) found[w.slice(0, i) + ' ' + w.slice(i)] = 1;
    var list = Object.keys(found).map(function (s) {
      var dd = s.indexOf(' ') > 0 ? 0 : dist(w, s);
      var r = rank[s.split(' ')[0]] || 999999;
      var prefix = (s[0] === w[0] ? 0 : 1);
      return { s: s, score: dd * 1000000 + prefix * 100000 + Math.min(r, 99999) };
    }).sort(function (a, b) { return a.score - b.score; });
    // match capitalisation of the typed word
    return list.slice(0, limit).map(function (x) {
      if (/^[A-Z]/.test(word)) return x.s.charAt(0).toUpperCase() + x.s.slice(1);
      return x.s;
    });
  }
  function checkText(text) {
    var out = [], re = /[A-Za-z][A-Za-z'’\-]*/g, m;
    while ((m = re.exec(text || ''))) {
      var w = m[0].replace(/['’\-]+$/, '');
      if (w.length > 1 && !known(w)) out.push({ word: w, index: m.index, suggestions: suggest(w, 6) });
    }
    return out;
  }
  function grammarLite(text) {
    var out = [], t = String(text || ''), m;
    var rep = /\b([A-Za-z]+)\s+\1\b/gi;
    while ((m = rep.exec(t))) out.push({ type: 'repeated', index: m.index, found: m[0], fix: m[1], note: 'Repeated word' });
    var aan = /\b(a)\s+([aeiou][a-z]*)/gi;
    while ((m = aan.exec(t))) if (!/^(uni|use|user|euro|one|once)/i.test(m[2]))
      out.push({ type: 'a-an', index: m.index, found: m[0], fix: 'an ' + m[2], note: 'Use “an” before a vowel sound' });
    var cap = /[.!?]\s+([a-z])/g;
    while ((m = cap.exec(t))) out.push({ type: 'capital', index: m.index, found: m[0], fix: m[0].slice(0, -1) + m[1].toUpperCase(), note: 'Capital letter after full stop' });
    if (/ {2,}/.test(t)) out.push({ type: 'spaces', index: t.search(/ {2,}/), found: '  ', fix: ' ', note: 'Double space' });
    return out;
  }
  return {
    load: load, known: known, suggest: suggest, checkText: checkText, grammarLite: grammarLite,
    size: function () { return dict.length; },
    addCustom: function (w) { custom[norm(w)] = 1; },
    setCustom: function (list) { custom = {}; (list || []).forEach(function (w) { custom[norm(w)] = 1; }); },
    ignore: function (w) { ignored[norm(w)] = 1; }
  };
});
