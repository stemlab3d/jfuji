import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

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
  if(!html.includes('<html lang="en" dir="ltr">'))fail('English language and text direction are missing.');
  if((html.match(/<h1\b/g)||[]).length!==1)fail('Expected exactly one primary heading.');
  if(!/<meta name="description" content="[^"]+"/.test(html))fail('Meta description is missing.');
  if(/(?:undefined|\[object Object\])/.test(html))fail('Unresolved template value.');
  const visible=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'').replace(/<style\b[^>]*>[\s\S]*?<\/style>/g,'').replace(/<[^>]+>/g,'');
  if(/[\u3400-\u9fff]/.test(visible))fail('Untranslated Chinese text remains.');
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
assert.equal(manifest.pages,data.pages.length+data.articles.length+data.projects.length+1);
assert.equal(new Set(manifest.routes).size,manifest.routes.length,'Duplicate routes');
for(const route of manifest.routes)if(!fs.existsSync(path.join(out,route.slice(1),'index.html')))errors.push(`Unbuilt route ${route}`);
for(const article of data.articles)if(!article.title||!article.blocks.some(b=>b.text.trim().length>20))errors.push(`News article ${article.id} has no substantive translated body.`);
for(const p of data.projects)if(!p.image)errors.push(`Project ${p.id} has no image.`);
const index=JSON.parse(fs.readFileSync(path.join(out,'search-index.json'),'utf8'));
for(const item of index)if(!manifest.routes.includes(item.url))errors.push(`Search points to an unknown route: ${item.url}`);
for(const file of generated){const size=fs.statSync(file).size;if(size>25*1024*1024)errors.push(`Asset exceeds the Cloudflare 25 MiB limit: ${path.relative(out,file)}`);}
execFileSync(process.execPath,['--check',path.join(root,'public/app.js')],{stdio:'inherit'});
execFileSync(process.execPath,['--check',path.join(root,'scripts/build.mjs')],{stdio:'inherit'});
const wrangler=JSON.parse(fs.readFileSync(path.join(root,'wrangler.jsonc'),'utf8'));
assert.equal(wrangler.assets.directory,'./dist');assert.equal(wrangler.assets.not_found_handling,'404-page');
if(errors.length){console.error(errors.slice(0,80).join('\n'));console.error(`${errors.length} checks failed.`);process.exit(1);}
console.log(`PASS: ${htmlFiles.length} HTML documents, ${manifest.routes.length} routes, ${index.length} search entries, local links and images, English text, article coverage, JavaScript syntax, and Cloudflare asset limits.`);
