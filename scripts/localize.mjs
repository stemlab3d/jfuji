import fs from 'node:fs';
import path from 'node:path';
import {parseHTML} from 'linkedom';
import {languages,runtimeEnglish,attributes,needsTranslation,textNodes,localizedUrl} from './locales.mjs';

const root=path.resolve(import.meta.dirname,'..');
const out=path.join(root,'dist');
const content=path.join(root,'content/locales');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const baseManifest=read(path.join(out,'build-manifest.json'));
const routes=baseManifest.routes;
const baseSearch=read(path.join(out,'search-index.json'));
const pages=routes.map(route=>({route,file:path.join(out,route.slice(1),'index.html')}));
pages.push({route:'/404/',file:path.join(out,'404.html'),notFound:true});
const originals=pages.map(p=>({...p,html:fs.readFileSync(p.file,'utf8')}));
const siteUrl=(process.env.SITE_URL||read(path.join(root,'content/site.json')).url).replace(/\/$/,'');
const reviewed=read(path.join(content,'reviewed.json'));
function parseDocument(html) {
  const {document}=parseHTML(html);
  // The parser emits separate text nodes around HTML entities. Translate complete
  // sentences, including apostrophes and ampersands, instead of isolated fragments.
  document.normalize();
  return document;
}

function strings(document,callback) {
  textNodes(document,node=>callback(node.textContent.trim()));
  for(const attr of attributes)for(const node of document.querySelectorAll(`[${attr}]`))callback(node.getAttribute(attr).trim());
  for(const node of document.querySelectorAll('meta[name="description"],meta[property="og:title"],meta[property="og:description"]'))callback(node.getAttribute('content').trim());
}

if(process.argv.includes('--extract-translations')) {
  const unique=new Set(Object.values(runtimeEnglish));
  for(const item of originals) strings(parseDocument(item.html),text=>{if(needsTranslation(text))unique.add(text);});
  for(const item of baseSearch){unique.add(item.title);unique.add(item.type);}
  fs.mkdirSync(content,{recursive:true});
  fs.writeFileSync(path.join(content,'source.en.json'),JSON.stringify([...unique].sort(),null,2));
  console.log(`Extracted ${unique.size} unique translation strings from all English pages and interactive controls.`);
} else {
  const allRoutes=[];
  fs.mkdirSync(path.join(out,'locales'),{recursive:true});
  for(const language of languages) {
    const {code,dir,locale}=language;
    const dictionary=code==='en'?{}:{...read(path.join(content,`${code}.json`)),...Object.fromEntries(reviewed.map(row=>[row[0],row[languages.indexOf(language)]]))};
    const editorialFile=path.join(content,`reviewed.${code}.json`);
    if(fs.existsSync(editorialFile))Object.assign(dictionary,read(editorialFile));
    const t=text=>{
      if(code==='en'||!needsTranslation(text))return text;
      if(text.endsWith(' | JFUJI Elevator Technology'))return t(text.slice(0,-' | JFUJI Elevator Technology'.length))+' | JFUJI';
      if(!dictionary[text]?.trim())throw new Error(`Missing ${code} translation: ${text.slice(0,160)}`);
      return dictionary[text];
    };
    const runtime={code,locale,dir,prefix:code==='en'?'':`/${code}`,messages:Object.fromEntries(Object.entries(runtimeEnglish).map(([key,value])=>[key,t(value)]))};
    fs.writeFileSync(path.join(out,'locales',`${code}.js`),`window.JFUJI_LOCALE=${JSON.stringify(runtime).replaceAll('<','\\u003c')};\n`);
    for(const item of originals) {
      const document=parseDocument(item.html);
      document.documentElement.setAttribute('lang',code);
      document.documentElement.setAttribute('dir',dir);
      textNodes(document,node=>{
        const original=node.textContent;const text=original.trim();
        if(needsTranslation(text))node.textContent=original.replace(text,t(text));
      });
      for(const attr of attributes)for(const node of document.querySelectorAll(`[${attr}]`))node.setAttribute(attr,t(node.getAttribute(attr).trim()));
      for(const node of document.querySelectorAll('meta[name="description"],meta[property="og:title"],meta[property="og:description"]'))node.setAttribute('content',t(node.getAttribute('content').trim()));
      for(const time of document.querySelectorAll('time[datetime]'))time.textContent=new Date(time.getAttribute('datetime')+'T00:00:00Z').toLocaleDateString(locale,{day:'2-digit',month:'short',year:'numeric',calendar:'gregory',timeZone:'UTC'});
      for(const anchor of document.querySelectorAll('a[href]')) {
        const href=anchor.getAttribute('href');
        const route=href.split(/[?#]/)[0];
        if(routes.includes(route))anchor.setAttribute('href',localizedUrl(href,code));
      }
      for(const field of document.querySelectorAll('input[type="email"],input[type="tel"],a[href^="tel:"],a[href^="mailto:"],.brand'))field.setAttribute('dir','ltr');
      for(const node of document.querySelectorAll('.language-label')) {
        const switcher=document.createElement('details');switcher.className='language-switch';
        const summary=document.createElement('summary');summary.textContent=code.toUpperCase();summary.setAttribute('aria-label',t(runtimeEnglish.language));switcher.append(summary);
        const nav=document.createElement('nav');nav.setAttribute('aria-label',t(runtimeEnglish.language));
        for(const target of languages){const a=document.createElement('a');a.href=localizedUrl(item.notFound?'/':item.route,target.code);a.lang=target.code;a.dir=target.dir;a.setAttribute('hreflang',target.code);a.textContent=target.name;if(code===target.code)a.setAttribute('aria-current','true');nav.append(a);}
        switcher.append(nav);node.replaceWith(switcher);
      }
      const script=document.createElement('script');script.src=`/locales/${code}.js`;script.defer=true;document.head.insertBefore(script,document.querySelector('script[src="/app.js"]'));
      if(siteUrl&&!item.notFound) {
        const canonical=siteUrl+localizedUrl(item.route,code);
        document.querySelector('link[rel="canonical"]')?.setAttribute('href',canonical);
        document.querySelector('meta[property="og:url"]')?.setAttribute('content',canonical);
        for(const target of [...languages,{code:'x-default'}]){const link=document.createElement('link');link.rel='alternate';link.hreflang=target.code;link.href=siteUrl+localizedUrl(item.route,target.code==='x-default'?'en':target.code);document.head.append(link);}
      }
      const localizedRoute=localizedUrl(item.route,code);
      const file=item.notFound?path.join(out,code==='en'?'':code,'404.html'):path.join(out,localizedRoute.slice(1),'index.html');
      fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,'<!doctype html>\n'+document.documentElement.outerHTML);
      if(!item.notFound)allRoutes.push(localizedRoute);
    }
    const index=baseSearch.map(item=>({...item,title:t(item.title),type:t(item.type),url:localizedUrl(item.url,code)}));
    fs.writeFileSync(path.join(out,code==='en'?'':code,'search-index.json'),JSON.stringify(index));
    console.log(`Localized ${pages.length} documents and ${index.length} search entries: ${code}.`);
  }
  if(siteUrl)fs.writeFileSync(path.join(out,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${allRoutes.map(route=>`<url><loc>${siteUrl+route}</loc></url>`).join('')}</urlset>`);
  fs.writeFileSync(path.join(out,'build-manifest.json'),JSON.stringify({...baseManifest,languages:languages.map(l=>l.code),pages:allRoutes.length,pagesPerLanguage:routes.length,routes:allRoutes},null,2));
}
