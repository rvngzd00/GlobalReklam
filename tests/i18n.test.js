'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const root=path.resolve(__dirname,'..');
const storage=new Map();
const events=[];
const sandbox={
  console,
  localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,String(value))},
  CustomEvent:class CustomEvent{constructor(type,options={}){this.type=type;this.detail=options.detail}},
  document:{documentElement:{lang:'az'},readyState:'complete',querySelector:()=>null,dispatchEvent:event=>events.push(event)},
  NodeFilter:{SHOW_TEXT:4}
};
sandbox.window=sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root,'public/i18n.js'),'utf8'),sandbox,{filename:'i18n.js'});

const i18n=sandbox.GLOBAL_REKLAM_I18N;
assert.equal(i18n.getLanguage(),'az');
assert.equal(i18n.t('Xidmətlər','en'),'Services');
assert.equal(i18n.t('Bazar araşdırması • Rəqib analizi','en'),'Market research • Competitor analysis');
assert.equal(i18n.setLanguage('en'),'en');
assert.equal(storage.get('globalreklam_public_language_v1'),'en');
assert.equal(sandbox.document.documentElement.lang,'en');
assert.equal(events.at(-1).detail.language,'en');
assert.equal(i18n.t('Sorğu göndər'),'Send an inquiry');
assert.equal(i18n.setLanguage('unsupported'),'az');

const textNode={nodeValue:'Xidmətlər',parentElement:{closest:()=>null}};
const attributeValues={'aria-label':'Saytda axtarış'};
const element={
  closest:()=>null,
  hasAttribute:name=>name in attributeValues,
  getAttribute:name=>attributeValues[name],
  setAttribute:(name,value)=>{attributeValues[name]=value}
};
const translationRoot={querySelectorAll:()=>[element]};
sandbox.document.createTreeWalker=()=>{let visited=false;return{currentNode:null,nextNode(){if(visited)return false;visited=true;this.currentNode=textNode;return true}}};
i18n.apply(translationRoot,'en');
assert.equal(textNode.nodeValue,'Services');
assert.equal(attributeValues['aria-label'],'Search the site');
i18n.apply(translationRoot,'az');
assert.equal(textNode.nodeValue,'Xidmətlər');
assert.equal(attributeValues['aria-label'],'Saytda axtarış');

const db=JSON.parse(fs.readFileSync(path.join(root,'data/cms-db.json'),'utf8'));
const displayFields=['title','name','eyebrow','description','summary'];
const allowedBrandCopy=new Set(['GÜNDƏLİK BAKI POÇTU','DAİLYBAKUMAİL.AZ','DAİLYAZERBAİJAN.AZ','DİSCOVERYAZERBAİJAN.AZ']);
const untranslated=[];
const inspect=value=>{
  const source=String(value||'').trim();
  if(!source||allowedBrandCopy.has(source)||!/[əğıöşüçİƏĞÖŞÜÇ]/.test(source))return;
  if(i18n.t(source,'en')===source)untranslated.push(source);
};
for(const collection of ['cms_sections','cms_projects','cms_products']){
  for(const record of db[collection]||[]){
    for(const field of displayFields)inspect(record[field]);
    for(const point of String(record.content||'').split('•'))inspect(point);
  }
}
assert.deepEqual([...new Set(untranslated)],[],`Untranslated CMS homepage copy:\n${[...new Set(untranslated)].join('\n')}`);

const html=fs.readFileSync(path.join(root,'public/index.html'),'utf8');
assert.match(html,/rel="icon" type="image\/png" href="\/assets\/favicon\.png/);
assert.match(html,/rel="apple-touch-icon" href="\/assets\/apple-touch-icon\.png/);
assert.doesNotMatch(html,/\+994 50 264 5400/);
assert.doesNotMatch(html,/oopsworks_web|Website made by/i);
const headerActions=html.slice(html.indexOf('<div class="header-actions">'),html.indexOf('<div class="mega-menu"'));
assert.ok(headerActions.indexOf('id="languageSelect"')>headerActions.indexOf('id="menuToggle"'),'Language selector must remain the rightmost navbar control');
assert.match(headerActions,/<\/div>\s*<label class="language-picker"/,'Language selector must be a standalone direct header control');
assert.doesNotMatch(headerActions,/language-picker-label|>Dil</,'Language control label must not be visible');
assert.match(headerActions,/id="languagePickerValue"[^>]*>AZ/,'Language control must show the selected language outside the native select');
const css=fs.readFileSync(path.join(root,'public/site.css'),'utf8');
assert.match(css,/\.site-header>\.language-picker\{position:absolute;top:50%;right:max\(18px/,'Language selector must be pinned to the viewport edge');
assert.match(css,/\.language-picker select\{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer\}/,'The full language control must open the native selector');
assert.match(css,/@media\(max-width:420px\)\{[\s\S]*?padding-right:92px!important[\s\S]*?right:max\(8px/,'Mobile header must reserve space for the pinned language selector');
const publicHtml=html.slice(html.indexOf('<body'),html.indexOf('<section class="admin-app"'));
const staticAuditHtml=publicHtml.replace(/<h1 id="heroTitle"[^>]*>[^]*?<\/h1>/,'');
const decoded=staticAuditHtml.replace(/<!--[^]*?-->/g,'').replace(/<[^>]+>/g,'\n').replaceAll('&amp;','&').replaceAll('&quot;','"').replaceAll('&#39;',"'");
const staticUntranslated=[];
for(const text of decoded.split('\n').map(value=>value.trim()).filter(Boolean)){
  if(/[əğıöşüçİƏĞÖŞÜÇ]/.test(text)&&i18n.t(text,'en')===text)staticUntranslated.push(text);
}
for(const match of publicHtml.matchAll(/(?:aria-label|placeholder|title)="([^"]+)"/g)){
  const text=match[1].trim();
  if(/[əğıöşüçİƏĞÖŞÜÇ]/.test(text)&&i18n.t(text,'en')===text)staticUntranslated.push(text);
}
assert.deepEqual([...new Set(staticUntranslated)],[],`Untranslated static homepage copy:\n${[...new Set(staticUntranslated)].join('\n')}`);

console.log('i18n tests passed');
