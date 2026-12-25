const fs=require('fs'),assert=require('assert');
const Spell=require('../spell-core.js');
global.window={};eval(fs.readFileSync('spell-dict.js','utf8'));
Spell.load(window.OCHAGWU_DICT.split(' '));
let n=0;const t=(name,fn)=>{fn();n++;console.log('ok',name)};
t('dictionary large offline',()=>assert(Spell.size()>100000,Spell.size()));
t('UK/US/Nigerian known',()=>['organise','organize','behaviour','behavior','colour','color','favourite','favorite','centre','center','licence','license','jollof','egusi','suya','Lagos','Bauchi','Ochagwu','Ijachi','naira','WAEC','INEC'].forEach(w=>assert(Spell.known(w),w)));
t('typos flagged with right top suggestion',()=>{
  const cases={teh:'the',recieve:'receive',adress:'address',goverment:'government',seperate:'separate',occured:'occurred',enviroment:'environment',accomodate:'accommodate',definately:'definitely',neccessary:'necessary',wich:'which',thier:'their',freind:'friend',writting:'writing',langage:'language',documnet:'document',speling:'spelling',libary:'library',publich:'publish',calender:'calendar'};
  for(const [bad,good] of Object.entries(cases)){assert(!Spell.known(bad),bad);const s=Spell.suggest(bad,6);assert(s.includes(good),bad+' -> '+s.join(','));}
});
t('alot split suggestion',()=>assert(Spell.suggest('alot',6).includes('a lot')));
t('capitalisation preserved',()=>assert(/^[A-Z]/.test(Spell.suggest('Teh',3)[0])));
t('checkText finds errors only',()=>{const e=Spell.checkText('The goverment recieve the documnet in Lagos.');assert.deepStrictEqual(e.map(x=>x.word),['goverment','recieve','documnet']);});
t('grammar lite',()=>{const g=Spell.grammarLite('the the cat. a apple fell');assert(g.some(x=>x.type==='repeated'));assert(g.some(x=>x.type==='a-an'));assert(g.some(x=>x.type==='capital'));});
t('custom + ignore',()=>{Spell.addCustom('ochagwutech');assert(Spell.known('ochagwutech'));Spell.ignore('xyzabc');assert(Spell.known('xyzabc'));});
t('UI wired in index',()=>{const h=fs.readFileSync('index.html','utf8');['spell-dict.js','spell-core.js','spell-menu','spell-err','rev-spell','Correct all','Add to dictionary'].forEach(x=>assert(h.includes(x),x));});
console.log(n+' spell tests passed, dict='+Spell.size());
