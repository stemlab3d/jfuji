import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {parseHTML} from 'linkedom';
import {languages} from './locales.mjs';

const out=path.resolve(import.meta.dirname,'../dist');
const app=fs.readFileSync(path.join(out,'app.js'),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));

// DOM-level interaction checks, without starting a website or a local server.
function open(code,route='',clipboardDenied=false){
  const prefix=code==='en'?'':`/${code}`;
  const {window,document}=parseHTML(fs.readFileSync(path.join(out,prefix,route,'index.html'),'utf8'));
  const runtime=JSON.parse(fs.readFileSync(path.join(out,'locales',`${code}.js`),'utf8').replace(/^window.JFUJI_LOCALE=/,'').replace(/;\s*$/,''));
  const requests=[];const copied=[];
  for(const element of document.querySelectorAll('*'))element.scrollIntoView=()=>{};
  for(const textarea of document.querySelectorAll('textarea'))textarea.select=()=>textarea.setAttribute('data-selected','true');
  const dialog=document.querySelector('dialog');dialog.showModal=()=>dialog.setAttribute('open','');dialog.close=()=>dialog.removeAttribute('open');
  for(const select of document.querySelectorAll('select'))Object.defineProperty(select,'value',{writable:true,value:select.querySelector('[selected]')?.getAttribute('value')||select.querySelector('option')?.getAttribute('value')||''});
  const form=document.querySelector('form');
  if(form){
    form.elements=Object.fromEntries([...form.querySelectorAll('[name]')].map(input=>[input.name,input]));
    form.reportValidity=()=>true;
    for(const input of Object.values(form.elements)){input.setCustomValidity=value=>{input.validationMessage=value;};input.reportValidity=()=>!input.validationMessage;}
  }
  const location={href:`https://example.test${prefix}/${route?route+'/':''}`,search:''};
  const context=vm.createContext({document,window:{JFUJI_LOCALE:runtime},console,URL,URLSearchParams,Intl,
    location,history:{replaceState:(_state,_title,url)=>{location.href=String(url);}},
    matchMedia:()=>({matches:true}),navigator:{clipboard:{writeText:async text=>{if(clipboardDenied)throw new Error('Permission denied');copied.push(text);}}},
    FormData:class{constructor(form){this.values=Object.entries(form.elements).map(([name,input])=>[name,input.value||'']);}[Symbol.iterator](){return this.values[Symbol.iterator]();}},
    fetch:async url=>{requests.push(url);return {ok:true,json:async()=>JSON.parse(fs.readFileSync(path.join(out,url),'utf8'))};}
  });
  vm.runInContext(app,context,{filename:'app.js'});
  const fire=(selector,event='click')=>document.querySelector(selector).dispatchEvent(new window.Event(event,{bubbles:true,cancelable:true}));
  return {document,fire,runtime,requests,copied,form,location,window,prefix};
}

for(const {code} of languages){
  test(`${code}: hero, menu and localized search`,async()=>{
    const page=open(code);const {document,fire,runtime,prefix}=page;
    fire('[data-menu]');assert.equal(document.querySelector('[data-menu]').getAttribute('aria-expanded'),'true');
    assert.equal(document.querySelector('[data-menu]').getAttribute('aria-label'),runtime.messages.closeMenu);
    fire('[data-slide="1"]');
    assert.equal(document.querySelector('[data-hero-link]').getAttribute('href'),prefix+'/solutions/home/');
    assert.ok(document.querySelector('h1').textContent.includes(runtime.messages.heroTitle1));
    fire('[data-search-open]');await tick();
    const index=JSON.parse(fs.readFileSync(path.join(out,prefix,'search-index.json'),'utf8'));
    document.querySelector('[data-search-input]').value=index.find(item=>item.type!==index[0].type).title;
    fire('[data-search-input]','input');await tick();
    assert.deepEqual(page.requests,[prefix+'/search-index.json']);
    const results=[...document.querySelectorAll('.search-results a')];assert.ok(results.length>0);
    for(const result of results)assert.ok(result.getAttribute('href').startsWith(prefix+'/'));
    document.querySelector('[data-search-input]').value='zzzz-no-such-project-998877';fire('[data-search-input]','input');await tick();
    assert.equal(document.querySelector('[data-search-status]').textContent,runtime.messages.noResults);
    fire('[data-search-close]');assert.equal(document.querySelector('dialog').hasAttribute('open'),false);
  });
  test(`${code}: project filters, pagination and empty state`,()=>{
    const {document,fire,prefix,location}=open(code,'projects');
    const visible=()=>[...document.querySelectorAll('[data-filter-item]')].filter(item=>!item.hidden);
    assert.equal(visible().length,12);
    fire('[data-pagination] button:last-child');assert.ok(location.href.includes('page=2'));assert.equal(visible().length,12);
    document.querySelector('[data-filter-category]').value='international';fire('[data-filter-category]','change');
    assert.ok(visible().every(item=>item.dataset.category==='international'));
    for(const item of visible())assert.ok(item.querySelector('a').getAttribute('href').startsWith(prefix+'/projects/'));
    document.querySelector('[data-filter-search]').value='zzzz-998877';fire('[data-filter-search]','input');
    assert.equal(visible().length,0);assert.equal(document.querySelector('[data-filter-empty]').hidden,false);
  });
  test(`${code}: inquiry draft and validation do not send a message`,async()=>{
    const {document,fire,form,runtime,copied,requests}=open(code,'contact');
    form.elements.name.value='   ';form.elements.message.value='A new building with two elevators.';
    fire('form','submit');assert.equal(form.elements.name.validationMessage,runtime.messages.invalidName);
    form.elements.name.value='Test visitor';fire('[name="name"]','input');assert.equal(form.elements.name.validationMessage,'');
    form.elements.email.value='visitor@example.com';form.elements.country.value='Indonesia';
    form.elements.message.value='short';fire('form','submit');assert.equal(form.elements.message.validationMessage,runtime.messages.invalidMessage);
    form.elements.message.value='A new building with two elevators.';fire('[name="message"]','input');fire('form','submit');
    const draft=document.querySelector('[data-email-draft]').getAttribute('href');assert.ok(draft.startsWith('mailto:chfsjfuji@163.com?'));
    const params=new URLSearchParams(draft.split('?')[1]);assert.equal(params.get('subject'),runtime.messages.inquirySubject);
    assert.ok(params.get('body').includes(runtime.messages.greeting));assert.ok(params.get('body').includes('visitor@example.com'));
    assert.equal(document.querySelector('[data-inquiry-result]').hidden,false);
    fire('[data-copy-inquiry]');await tick();assert.equal(copied[0],params.get('body'));
    assert.equal(document.querySelector('[data-copy-inquiry]').textContent,runtime.messages.copied);
    assert.deepEqual(requests,[]);
  });
}
test('Arabic inquiry offers a copy fallback when clipboard access is denied',async()=>{
  const {document,fire,form,runtime}=open('ar','contact',true);
  form.elements.name.value='Test visitor';form.elements.email.value='visitor@example.com';form.elements.message.value='Two home elevators for a new residential project.';
  fire('form','submit');fire('[data-copy-inquiry]');await tick();
  assert.equal(document.querySelector('[data-inquiry-text]').getAttribute('data-selected'),'true');
  assert.equal(document.querySelector('[data-copy-inquiry]').textContent,runtime.messages.copyFallback);
});
