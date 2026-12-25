const fs=require('fs'),assert=require('assert');
const h=fs.readFileSync('index.html','utf8');
let n=0;const t=(name,fn)=>{fn();n++;console.log('ok',name)};
t('splash white bg logo auto-dismiss skip',()=>{assert(h.includes('id="splash"'));assert(h.includes('logo-splash.png'));assert(h.includes('background:#fff'));assert(h.includes('setTimeout(hide,1900)'));assert(h.includes("sp.addEventListener('click',hide)"));});
t('ribbon tabs all',()=>{['home','insert','layout','refs','review','view','tools','premium'].forEach(x=>assert(h.includes('data-wtab="'+x+'"'),x))});
t('home tools',()=>{['fmt-font','fmt-size','fmt-color','fmt-hilite','fmt-case','strikeThrough','subscript','superscript','insertUnorderedList','insertOrderedList','outdent','indent','removeFormat'].forEach(x=>assert(h.includes(x),x))});
t('insert/layout/refs/review/view/tools',()=>{['ins-table','ins-image','ins-link','ins-header','ins-footer','ins-pagenum','page-size','page-orient','page-margin','ref-toc','ref-footnote','rev-spell','rev-count','find-text','replace-text','view-ruler','doc-template','tool-autosave','tool-restore'].forEach(x=>assert(h.includes(x),x))});
t('premium locked notice + price trial',()=>{assert(h.includes('data-premium-tool'));assert(h.includes('$2.99'));assert(h.includes('7-day'))});
t('sheets formula bar + slides outline preserved',()=>{assert(h.includes('sheet-formula'));assert(h.includes('slides-outline'))});
t('image picker guard preserved',()=>{assert(h.includes("input.addEventListener('click',function(e){e.stopPropagation();})"));assert(h.includes('retainFile'))});
t('version 1.3 + logo file',()=>{assert(h.includes('v1.3'));assert(fs.existsSync('logo-splash.png'))});
console.log(n+' writer v1.3 tests passed');
// professional office redesign assertions
t('professional redesign: slim titlebar, no big red header',()=>{assert(h.includes('titlebar-right'));assert(h.includes('header{background:#f5f5f5'));assert(h.lastIndexOf('header{background:#f5f5f5')>h.indexOf('header{background:linear-gradient'))});
t('ribbon groups + right rail + status zoom',()=>{assert(h.includes('class="rgrp"'));assert(h.includes('>Font</span>'));assert(h.includes('>Paragraph</span>'));assert(h.includes('right-rail'));assert(h.includes('id="doc-zoom"'));assert(h.includes('Page: 1/1'))});
t('grey canvas white page',()=>{assert(h.includes('.writer-layout{gap:0;background:#e6e6e6'));assert(h.includes('#doc-editor{box-shadow:0 1px 6px'))});
console.log('redesign tests passed');

t('WPS-reference chrome',()=>{['Document1','AutoSave','autosave-switch','Upgrade Premium','Share','Format','Painter','Calibri (Body)','Smart Format','AI Spell Check','AI Proofing','spell-switch','data-placeholder','linear-gradient(135deg,#f6f1e7'].forEach(x=>assert(h.includes(x),x));assert(!h.includes('WPS Office'));assert(!h.includes('WPS AI'))});
console.log('WPS-reference tests passed');

t('exact WPS scale metrics',()=>{['height:48px','height:40px','height:118px','height:28px','width:48px','min-height:1485px','width:min(1050px,94%)','editor-mode'].forEach(x=>assert(h.includes(x),x))});
t('real SVG icons no emoji in writer chrome',()=>{assert((h.match(/<svg class="ic"/g)||[]).length>=25);const w=h.slice(h.indexOf('writer-topbar'),h.indexOf('writer-extra'));assert(!/[\u{1F300}-\u{1FAFF}]/u.test(w),'emoji in writer')});
console.log('WPS-scale tests passed');
