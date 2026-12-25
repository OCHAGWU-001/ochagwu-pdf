/* OCHAGWU PDF 7-day Premium trial + gating tests. Run: node tests/test_premium_trial.js */
'use strict';
const fs=require('fs'),assert=require('assert');
const P=require('../premium.js');
let n=0;const ok=(name,c)=>{assert(c,name);n++;console.log('  ✓',name)};
const DAY=86400000,t0=Date.UTC(2026,11,25,12);
ok('no trial record = none',P.trialState(null,t0).status==='none');
const rec=P.startTrialRec(null,t0);
ok('start stamps timestamp',rec.startedAt===t0);
ok('day 0 active, 7 days left',P.trialState(rec,t0).status==='active'&&P.trialState(rec,t0).daysLeft===7);
ok('day 6 active, 1 day left',P.trialState(rec,t0+6*DAY).daysLeft===1);
ok('just before expiry active',P.trialState(rec,t0+7*DAY-1).status==='active');
ok('at 7 days expired (locks)',P.trialState(rec,t0+7*DAY).status==='expired');
ok('restart never extends active trial',P.startTrialRec(rec,t0+3*DAY).startedAt===t0);
ok('restart never revives expired trial',P.trialState(P.startTrialRec(rec,t0+30*DAY),t0+30*DAY).status==='expired');
ok('trialActive helper',P.trialActive(rec,t0+DAY)&&!P.trialActive(rec,t0+8*DAY));
/* gating: Word + Word-to-PDF free; OCR/image/Excel/PowerPoint premium */
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const cfg=JSON.parse(html.match(/OCHAGWU_PREMIUM_CONFIG=(\{.*?\});/)[1].replace(/(\w+):/g,'"$1":'));
const free={premium:false},pro={premium:true};
for(const f of ['editor','word-to-pdf','compress','merge','split','pack','info'])
  ok('FREE without premium/trial: '+f,P.gate(cfg,free,f)===true);
for(const f of ['ocr','image-to-word','image-to-pdf','images','sheets','slides','pdf-to-word','annotate'])
  ok('PREMIUM locked when free: '+f,P.gate(cfg,free,f)===false&&P.gate(cfg,pro,f)===true);
ok('price kept $2.99',cfg.priceUsd===2.99);
ok('dashboard + outline + ruler + zoom present',/panel-home/.test(html)&&/doc-outline/.test(html)&&/doc-ruler/.test(html)&&/doc-zoom/.test(html));
ok('trial copy present, never dead-end',/7-day FREE/.test(html)&&/trialPrompt/.test(html));
console.log(n+' premium trial tests passed');
