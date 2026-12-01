import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { parseHTML } from 'linkedom';
import { languages, runtimeEnglish, localizedUrl } from './locales.mjs';

const root=path.resolve(import.meta.dirname,'..');
const out=path.join(root,'dist');
const manifest=JSON.parse(fs.readFileSync(path.join(out,'build-manifest.json'),'utf8'));
const data=JSON.parse(fs.readFileSync(path.join(root,'content/en.json'),'utf8'));
const errors=[];
function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.join(dir,e.name)):[path.join(dir,e.name)]);}
const generated=files(out);
const htmlFiles=generated.filter(file=>file.endsWith('.html'));
const known=new Map();
for(const file of htmlFiles){const html=fs.readFileSync(file,'utf8');known.set(file,{html,ids:new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]))});}
for(const [file,{html,ids}] of known){
  const relative=path.relative(out,file);
  const fail=message=>errors.push(`${relative}: ${message}`);
  const first=relative.split(path.sep)[0];
  const language=languages.find(l=>l.code===first)||languages[0];
  const {document}=parseHTML(html);
  if(document.documentElement.lang!==language.code||document.documentElement.dir!==language.dir)fail('Incorrect language or text direction.');
  const switches=[...document.querySelectorAll('.language-switch a')];
  if(switches.length!==6||new Set(switches.map(a=>a.getAttribute('hreflang'))).size!==6)fail('Six distinct language links are required.');
  if(document.querySelectorAll('.language-switch a[aria-current]').length!==1)fail('Exactly one current language is required.');
  const baseRoute=relative.endsWith('404.html')?'/':('/'+relative.replaceAll(path.sep,'/').replace(/index\.html$/,'' )).replace(/^\/(ru|es|fr|ar|id)\//,'/');
  for(const target of languages){const anchor=switches.find(a=>a.getAttribute('hreflang')===target.code);if(anchor?.getAttribute('href')!==localizedUrl(baseRoute,target.code))fail(`Language switch loses page context: ${target.code}`);}
  if(!relative.endsWith('404.html')){
    const alternates=[...document.querySelectorAll('link[rel="alternate"][hreflang]')];
    if(alternates.length!==7)fail('Expected six hreflang alternates plus x-default.');
    const canonical=document.querySelector('link[rel="canonical"]');
    if(!canonical||new URL(canonical.href).pathname!==localizedUrl(baseRoute,language.code))fail('Incorrect localized canonical URL.');
    for(const target of [...languages,{code:'x-default'}]){const link=alternates.find(a=>a.hreflang===target.code);if(!link||new URL(link.href).pathname!==localizedUrl(baseRoute,target.code==='x-default'?'en':target.code))fail('Incorrect hreflang target.');}
  }
  const scripts=[...document.querySelectorAll('script[src]')].map(s=>s.getAttribute('src'));
  if(scripts.indexOf(`/locales/${language.code}.js`)>=scripts.indexOf('/app.js')||!scripts.includes(`/locales/${language.code}.js`))fail('Locale configuration must load before app.js.');
  if((html.match(/<h1\b/g)||[]).length!==1)fail('Expected exactly one primary heading.');
  if(!/<meta name="description" content="[^"]+"/.test(html))fail('Meta description is missing.');
  if(/(?:undefined|\[object Object\])/.test(html))fail('Unresolved template value.');
  const visible=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'').replace(/<style\b[^>]*>[\s\S]*?<\/style>/g,'').replace(/<[^>]+>/g,'');
  if(/[\u3400-\u9fff]/.test(visible))fail('Untranslated Chinese text remains.');
  if(visible.includes('▁'))fail('Translation tokenizer artifacts remain.');
  for(const tag of html.matchAll(/<img\b[^>]*>/g))if(!/\balt="[^"]*"/.test(tag[0]))fail('Image has no alternative text.');
  for(const ref of html.matchAll(/\b(?:href|src)="([^"]+)"/g)){
    const value=ref[1].replaceAll('&amp;','&');
    if(/^(https?:|mailto:|tel:|data:)/.test(value))continue;
    if(value.startsWith('#')){if(!ids.has(value.slice(1)))fail(`Missing anchor ${value}`);continue;}
    const [pathname,fragment]=value.split('#');
    const target=path.resolve(out,'.'+pathname.split('?')[0]);
    if(!target.startsWith(out+path.sep)&&target!==out){fail(`Asset escapes output: ${value}`);continue;}
    let resolved=target;
    if(fs.existsSync(target)&&fs.statSync(target).isDirectory())resolved=path.join(target,'index.html');
    if(!fs.existsSync(resolved))fail(`Broken local URL: ${value}`);
    else if(fragment&&known.has(resolved)&&!known.get(resolved).ids.has(fragment))fail(`Missing target anchor: ${value}`);
  }
}
assert.equal(manifest.language,'en');
assert.equal(manifest.articles,data.articles.length);
assert.equal(manifest.projects,data.projects.length);
assert.deepEqual(manifest.languages,languages.map(l=>l.code));
assert.equal(manifest.pages,(data.pages.length+data.articles.length+data.projects.length+1)*languages.length);
assert.equal(new Set(manifest.routes).size,manifest.routes.length,'Duplicate routes');
for(const route of manifest.routes)if(!fs.existsSync(path.join(out,route.slice(1),'index.html')))errors.push(`Unbuilt route ${route}`);
for(const article of data.articles)if(!article.title||!article.blocks.some(b=>b.text.trim().length>20))errors.push(`News article ${article.id} has no substantive translated body.`);
for(const p of data.projects)if(!p.image)errors.push(`Project ${p.id} has no image.`);
let searchEntries=0;
for(const language of languages){
  const prefix=language.code==='en'?'':language.code;
  const index=JSON.parse(fs.readFileSync(path.join(out,prefix,'search-index.json'),'utf8'));searchEntries+=index.length;
  const reviewed=JSON.parse(fs.readFileSync(path.join(root,'content/locales/reviewed.json'),'utf8'));
  const contact=parseHTML(fs.readFileSync(path.join(out,prefix,'contact/index.html'),'utf8')).document;
  const contactTitle=reviewed.find(row=>row[0]==="Let's build your next chapter.")[languages.indexOf(language)];
  assert.equal(contact.querySelector('h1').textContent,contactTitle,`HTML entities must not split translated sentences: ${language.code}`);
  const home=parseHTML(fs.readFileSync(path.join(out,prefix,'index.html'),'utf8')).document;
  const solutionLabel=reviewed.find(row=>row[0]==='Escalators & moving walks')[languages.indexOf(language)];
  assert.ok([...home.querySelectorAll('.solution-card h3')].some(node=>node.textContent===solutionLabel),`Ampersands must not split translated labels: ${language.code}`);
  if(language.code==='ar')for(const item of index.filter(item=>/^\/ar\/news\/\d+\/$/.test(item.url)))if(!/[\u0600-\u06ff]/.test(item.title))errors.push(`Untranslated Arabic news title: ${item.url}`);
  assert.equal(index.length,manifest.pagesPerLanguage);
  for(const item of index){if(!manifest.routes.includes(item.url))errors.push(`Search points to an unknown route: ${item.url}`);if(language.code!=='en'&&!item.url.startsWith(`/${language.code}/`))errors.push('Search escapes current language.');}
  const runtime=JSON.parse(fs.readFileSync(path.join(out,'locales',`${language.code}.js`),'utf8').replace(/^window.JFUJI_LOCALE=/,'').replace(/;\s*$/,''));
  for(const [key,original] of Object.entries(runtimeEnglish)){
    assert.ok(runtime.messages[key]?.trim(),`Missing runtime message ${language.code}/${key}`);
    assert.deepEqual(runtime.messages[key].match(/\{\w+\}/g)||[],original.match(/\{\w+\}/g)||[],`Broken placeholders ${language.code}/${key}`);
  }
}
for(const file of generated){const size=fs.statSync(file).size;if(size>25*1024*1024)errors.push(`Asset exceeds the Cloudflare 25 MiB limit: ${path.relative(out,file)}`);}
assert.ok(generated.length<20000,'Cloudflare free-tier asset count limit exceeded.');
execFileSync(process.execPath,['--check',path.join(root,'public/app.js')],{stdio:'inherit'});
execFileSync(process.execPath,['--check',path.join(root,'scripts/build.mjs')],{stdio:'inherit'});
const wrangler=JSON.parse(fs.readFileSync(path.join(root,'wrangler.jsonc'),'utf8'));
assert.equal(wrangler.assets.directory,'./dist');assert.equal(wrangler.assets.not_found_handling,'404-page');
if(errors.length){console.error(errors.slice(0,80).join('\n'));console.error(`${errors.length} checks failed.`);process.exit(1);}
console.log(`PASS: ${htmlFiles.length} HTML documents, ${manifest.routes.length} routes, ${searchEntries} search entries; all six languages, RTL, language switching, metadata, links, images, placeholders and Cloudflare asset limits.`);
