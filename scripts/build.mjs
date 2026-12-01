import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, 'dist');
// All generated files live in this single, resolved output directory.
if (out !== path.join(root, 'dist')) throw new Error('Unexpected build output directory.');
fs.rmSync(out, { recursive: true, force: true });
const data = JSON.parse(fs.readFileSync(path.join(root, 'content/en.json'), 'utf8'));
const editorial = JSON.parse(fs.readFileSync(path.join(root, 'content/editorial.en.json'), 'utf8'));
Object.assign(editorial, JSON.parse(fs.readFileSync(path.join(root, 'content/product-editorial.en.json'), 'utf8')));
for (const p of data.pages) {
  const replacement = editorial[p.id] || (p.id === 'about' ? editorial.company : null);
  if (replacement) p.blocks = replacement.map(([kind, text]) => ({ kind, text }));
}
// Range pages link to the complete, reviewed specifications of each product.
const rangePages = new Set(['Passengerelevatorsolutions','VillaElevatorSolution','Freightelevatorsolutions','Escalatorsolutions','olutionforthree-dimensionalgarage','Fullyintelligentparking','Easierhalf-intellectualparking']);
for (const p of data.pages) if (rangePages.has(p.id)) p.blocks = [];
const newsTitles = JSON.parse(fs.readFileSync(path.join(root, 'content/news-titles.en.json'), 'utf8'));
for (const article of data.articles) {
  if (!newsTitles[article.id]) throw new Error(`Missing reviewed title for article ${article.id}`);
  article.title = newsTitles[article.id];
}
const siteUrl = (process.env.SITE_URL || JSON.parse(fs.readFileSync(path.join(root,'content/site.json'),'utf8')).url).replace(/\/$/, '');
if (siteUrl && !/^https:\/\/[^\s/]+(?:\/[^\s]*)?$/.test(siteUrl)) throw new Error('SITE_URL must be an HTTPS URL.');
fs.mkdirSync(out, { recursive: true });
const written = new Set();
const esc = (value = '') => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const url = slug => { const [pathname, hash] = String(slug).split('#'); return `/${pathname ? `${pathname.replace(/^\/|\/$/g, '')}/` : ''}${hash ? `#${hash}` : ''}`; };
const asset = image => `/${image}`;
const page = id => data.pages.find(p => p.id === id);
const bySlug = slug => data.pages.find(p => p.slug === slug);
const arrow = '<span aria-hidden="true">↗</span>';
const right = '<span aria-hidden="true">→</span>';
const link = (slug, label, cls = 'text-link') => `<a class="${cls}" href="${url(slug)}">${esc(label)} ${right}</a>`;
const img = (src, alt, cls = '', eager = false) => src ? `<img src="${asset(src)}" alt="${esc(alt)}" class="${cls}" loading="${eager ? 'eager' : 'lazy'}" decoding="async"${eager ? ' fetchpriority="high"' : ''}>` : '';
const categories = [
  ['passenger','Passenger elevators','Everyday journeys, elevated.','Passengerelevatorsolutions'],
  ['home','Home elevators','Thoughtfully made for your home.','VillaElevatorSolution'],
  ['freight','Freight elevators','Strength that keeps business moving.','Freightelevatorsolutions'],
  ['escalators','Escalators & moving walks','A seamless flow of people.','Escalatorsolutions'],
  ['modernization','Elevator additions','New life for existing buildings.','Solutionforaddingoldbuildings'],
  ['parking','Intelligent parking','Greater possibilities in less space.','olutionforthree-dimensionalgarage']
];
const projectCategories = {industrial:'Industrial',commercial:'Commercial',public:'Public facilities',residential:'Residential',international:'International',hospitality:'Hospitality',other:'Other projects'};
const companyLinks = ['company','page289','culture','developmenthistory','yanfa','honor','fengcai','cishan','Partner'];
const searchIndex = [
  {title:'JFUJI — Elevating life',type:'Home',url:'/'},
  ...data.pages.map(p => ({title:p.title,type:p.slug.startsWith('solutions')?'Solution':'Page',url:url(p.slug)})),
  ...data.articles.map(p => ({title:p.title,type:'News',url:url(p.slug)})),
  ...data.projects.map(p => ({title:p.title,type:'Project',url:url(`projects/project-${p.id}`)}))
];

function header(active = '', transparent = false) {
  return `<a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header ${transparent ? 'is-transparent' : ''}" data-header>
    <a class="brand" href="/" aria-label="JFUJI home"><span class="brand-word"><i>J</i>FUJI<span class="brand-mark">®</span></span><span class="brand-sub">ELEVATOR TECHNOLOGY</span></a>
    <button class="menu-toggle" aria-label="Open navigation" aria-expanded="false" aria-controls="main-nav" data-menu><span></span><span></span></button>
    <nav id="main-nav" class="main-nav" aria-label="Main navigation">
      <details class="nav-dropdown"><summary ${active==='about'?'class="active"':''}>About JFUJI <span aria-hidden="true">⌄</span></summary><div class="dropdown-panel">${link('about','Discover JFUJI')}${companyLinks.map(id=>link(page(id).slug,page(id).title)).join('')}</div></details>
      <details class="nav-dropdown"><summary ${active==='solutions'?'class="active"':''}>Solutions <span aria-hidden="true">⌄</span></summary><div class="dropdown-panel">${link('solutions','All solutions')}${categories.map(c=>link(page(c[3]).slug,c[1])).join('')}</div></details>
      <a href="/projects/"${active==='projects'?' aria-current="page"':''}>Projects</a>
      <a href="/service/"${active==='service'?' aria-current="page"':''}>Service</a>
      <a href="/news/"${active==='news'?' aria-current="page"':''}>News</a>
      <a href="/contact/" class="mobile-contact">Contact us</a>
    </nav>
    <div class="header-actions"><button class="search-toggle" data-search-open aria-label="Search the website"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg></button><span class="language-label" lang="en">EN <span aria-hidden="true">◉</span></span>${link('contact','Let’s talk','button button-small')}</div>
  </header>`;
}

function footer() {
  return `<section class="closing-cta"><div class="container cta-inner"><div><p class="eyebrow">YOUR NEXT PROJECT STARTS HERE</p><h2>Let’s move forward.<br>Together.</h2></div>${link('contact','Talk to our team','button button-white')}</div></section>
  <footer class="site-footer"><div class="container"><div class="footer-grid"><div class="footer-brand"><a class="brand" href="/" aria-label="JFUJI home"><span class="brand-word"><i>J</i>FUJI<span class="brand-mark">®</span></span><span class="brand-sub">ELEVATOR TECHNOLOGY</span></a><p>Elevating life.<br>Connecting possibilities.</p><a class="footer-email" href="mailto:chfsjfuji@163.com">chfsjfuji@163.com ${arrow}</a></div><div><h3>Explore</h3>${link('about','About JFUJI')}${link('solutions','Our solutions')}${link('projects','Our projects')}${link('news','News & insights')}</div><div><h3>Here to help</h3>${link('service','Service & support')}${link('contact','Contact us')}${link('contact#careers','Careers')}<a href="tel:+8675788269988">+86 757 8826 9988</a><span>China service hotline</span><a href="tel:4000088932">400-0088-932</a></div><div><h3>Find us</h3><address>1–3 Changchun Road<br>Yanghe Town, Gaoming District<br>Foshan, Guangdong, China</address><a href="https://www.google.com/maps/search/?api=1&query=JFUJI+Elevator+Changchun+Road+Gaoming+Foshan" target="_blank" rel="noopener noreferrer">Get directions ${arrow}</a></div></div><div class="footer-bottom"><span>© ${new Date().getUTCFullYear()} JFUJI Elevator Technology Co., Ltd.</span><span>Engineered for a better everyday.</span><a href="#top">Back to top ↑</a></div></div></footer>
  <dialog class="search-dialog" data-search-dialog aria-labelledby="search-heading"><div class="search-heading"><h2 id="search-heading">Find your way.</h2><button class="icon-close" data-search-close aria-label="Close search">×</button></div><label for="site-search">Search solutions, projects and news</label><div class="search-field"><input id="site-search" type="search" placeholder="What are you looking for?" autocomplete="off" data-search-input><span aria-hidden="true">↵</span></div><p class="search-status" aria-live="polite" data-search-status>Start typing to explore JFUJI.</p><ul class="search-results" data-search-results></ul></dialog>`;
}

function shell(title, description, body, slug = '', {transparent=false, hero='', noindex=false} = {}) {
  const active=slug.split('/')[0];
  const canonical=siteUrl?`${siteUrl}${url(slug)}`:'';
  return `<!doctype html>
<html lang="en" dir="ltr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#af1530"><title>${esc(title)} | JFUJI Elevator Technology</title><meta name="description" content="${esc(description)}">${noindex?'<meta name="robots" content="noindex">':''}${canonical?`<link rel="canonical" href="${esc(canonical)}"><meta property="og:url" content="${esc(canonical)}">`:''}<meta property="og:type" content="website"><meta property="og:site_name" content="JFUJI"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">${siteUrl&&hero?`<meta property="og:image" content="${esc(siteUrl+asset(hero))}">`:''}<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/styles.css"><script src="/app.js" defer></script></head><body id="top">${header(active,transparent)}<main id="main">${body}</main>${footer()}</body></html>`;
}

function write(slug, html) {
  const file=path.join(out,slug,'index.html');fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,html);written.add(slug);
}

function sectionHead(kicker, title, description='', target='', label='Explore more') {
  return `<div class="section-heading"><div><p class="eyebrow">${esc(kicker)}</p><h2>${title}</h2>${description?`<p class="section-description">${esc(description)}</p>`:''}</div>${target?link(target,label):''}</div>`;
}
function solutionCards() {
  return `<div class="solution-grid">${categories.map((c,i)=>{const p=page(c[3]);return `<a class="solution-card" href="${url(p.slug)}"><div class="card-image">${img(p.hero,c[1])}<span class="card-number">0${i+1}</span><span class="circle-arrow">${arrow}</span></div><div class="card-copy"><h3>${esc(c[1])}</h3><p>${esc(c[2])}</p></div></a>`;}).join('')}</div>`;
}
function projectCard(p, filter=false) {
  return `<article class="project-card"${filter?` data-filter-item data-category="${esc(p.category)}" data-title="${esc(p.title)}"`:''}><a href="${url(`projects/project-${p.id}`)}"><div class="card-image">${img(p.image,p.title)}<span class="circle-arrow">${arrow}</span></div><p class="eyebrow">${esc(projectCategories[p.category])}</p><h3>${esc(p.title)}</h3></a></article>`;
}
function newsCard(p, filter=false) {
  return `<article class="news-card"${filter?` data-filter-item data-title="${esc(p.title)}"`:''}><a href="${url(p.slug)}"><div class="card-image">${img(p.image,p.title)}<span class="circle-arrow">${arrow}</span></div><div class="news-meta"><span>JFUJI JOURNAL</span><time datetime="${esc(p.date)}">${esc(date(p.date))}</time></div><h3>${esc(p.title)}</h3><span class="read-story">Read the story ${right}</span></a></article>`;
}
function date(value) {return value?new Date(value+'T00:00:00Z').toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'}):'';}
function breadcrumbs(p, parents=[]) {
  return `<nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a>${parents.map(([s,t])=>`<span aria-hidden="true">/</span><a href="${url(s)}">${esc(t)}</a>`).join('')}<span aria-hidden="true">/</span><span aria-current="page">${esc(p.title)}</span></nav>`;
}
function blocks(items, cls='editorial-content') {
  return `<div class="${cls}">${items.map(b=>b.kind==='heading'?`<h3>${esc(b.text)}</h3>`:`<p>${esc(b.text)}</p>`).join('')}</div>`;
}
function gallery(items) {
  return items.length?`<div class="gallery-grid">${items.map(item=>`<figure>${img(item.image,item.caption)}<figcaption>${esc(item.caption)}</figcaption></figure>`).join('')}</div>`:'';
}
function hero(p, kind='general') {
  const parents=p.slug.startsWith('solutions/')?[['solutions','Solutions']]:p.slug.startsWith('about/')?[['about','About JFUJI']]:[];
  return `<section class="page-hero ${kind==='product'?'product-hero':''}"><div class="container">${breadcrumbs(p,parents)}<div class="page-hero-grid"><div class="page-hero-copy"><p class="eyebrow">${esc(p.title)}</p><h1>${esc(p.headline)}</h1><p class="lead">${esc(p.intro)}</p>${kind==='product'?link('contact', 'Discuss your project','button'):''}</div><div class="page-hero-image">${img(p.hero,p.title,'',true)}<span class="image-caption">JFUJI · ENGINEERED TO CONNECT</span></div></div></div></section>`;
}
function filterToolbar(type, count, category='all') {
  return `<div class="filter-toolbar"><label class="filter-search"><span>Search ${type}</span><input type="search" placeholder="Search by name or keyword" data-filter-search></label>${type==='projects'?`<label class="filter-select"><span>Project type</span><select data-filter-category><option value="all" ${category==='all'?'selected':''}>All projects</option>${Object.entries(projectCategories).map(([v,t])=>`<option value="${v}" ${category===v?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`:''}<p class="filter-count" data-filter-count aria-live="polite">${count} ${type}</p></div>`;
}

const home = `<section class="home-hero" data-hero>
  <div class="hero-backdrop">${img(data.heroes.city,'Modern architecture rising above the city','hero-slide is-active',true)}${img(data.heroes.home,'A home elevator in a refined residential interior','hero-slide')}${img(data.heroes.escalator,'Escalators connecting a modern public building','hero-slide')}</div><div class="hero-shade"></div>
  <div class="container hero-content"><p class="eyebrow"><span class="tiny-square"></span> ENGINEERED FOR A BETTER EVERYDAY</p><h1 data-hero-title>Elevating life.<br>Connecting possibilities.</h1><p class="hero-description" data-hero-description>Thoughtful engineering. Seamless journeys.<br>Complete mobility solutions for a world on the move.</p><a href="/solutions/" class="button button-white" data-hero-link>Explore our solutions ${right}</a></div>
  <div class="hero-bottom container"><div class="hero-tabs" role="group" aria-label="Featured solutions"><button class="is-active" aria-pressed="true" data-slide="0"><span>01</span> Urban mobility</button><button aria-pressed="false" data-slide="1"><span>02</span> Life at home</button><button aria-pressed="false" data-slide="2"><span>03</span> Connected spaces</button></div><a class="scroll-cue" href="#solutions">SCROLL TO DISCOVER <span>↓</span></a></div>
</section>
<section class="proof-strip"><div class="container proof-grid"><div><strong>2010</strong><span>Our journey began</span></div><div><strong>88</strong><span>Established elevator models</span></div><div><strong>50<span>+</span></strong><span>Export countries & regions</span></div><div><strong>168<span>m</span></strong><span>New elevator test tower</span></div></div></section>
<section class="section container" id="solutions">${sectionHead('BUILT AROUND YOUR WORLD','Every building is different.<br>So is its way up.','From a private residence to a city landmark, find the right solution for your space.','solutions','Discover all solutions')}${solutionCards()}</section>
<section class="about-feature"><div class="container about-feature-grid"><div class="about-image">${img(data.heroes.factory,'JFUJI manufacturing campus and elevator test tower in Foshan')}<div class="image-note"><span>FOSHAN, CHINA</span><strong>Where ideas<br>take shape.</strong></div></div><div class="about-copy"><p class="eyebrow">MEET JFUJI</p><h2>A complete vision.<br>A higher standard.</h2><p>Since 2010, we have brought research, design, manufacturing, installation and service together with one purpose: to create a better life through elevators.</p><p>From our manufacturing base in Foshan to projects around the world, we combine technical expertise with an understanding of how people and buildings move.</p><div class="about-facts"><div><strong>145,000 <span>m²</span></strong><span>Built-up manufacturing area</span></div><div><strong>A1</strong><span>China’s highest elevator production qualification</span></div></div>${link('about/company','Get to know JFUJI')}</div></div></section>
<section class="section container">${sectionHead('PLACES WE HELP CONNECT','Made for the real world.','','projects','Explore our projects')}<div class="three-grid">${[data.projects.find(p=>p.category==='international'),data.projects.find(p=>p.category==='industrial'),data.projects.find(p=>p.category==='residential')].filter(Boolean).map(p=>projectCard(p)).join('')}</div></section>
<section class="service-feature"><div class="container"><div class="service-heading"><div><p class="eyebrow">WITH YOU, AT EVERY LEVEL</p><h2>Great journeys start<br>with lasting support.</h2></div><p>From the first conversation to everyday operation, our service network helps your building keep moving.</p></div><div class="service-steps"><div><span>01 / PLAN</span><h3>Built around you.</h3><p>Project consultation and solutions that match your building’s requirements.</p></div><div><span>02 / DELIVER</span><h3>Precision in practice.</h3><p>Certified installation teams and standardized processes, from delivery to handover.</p></div><div><span>03 / CARE</span><h3>Here for the long term.</h3><p>Tailored maintenance, remote monitoring and a 24-hour customer service center.</p></div></div>${link('service','Discover our service commitment','text-link light-link')}</div></section>
<section class="section container">${sectionHead('THE JFUJI JOURNAL','Progress, in motion.','','news','All news & insights')}<div class="three-grid">${data.articles.slice(0,3).map(p=>newsCard(p)).join('')}</div></section>`;
write('',shell('Elevating life. Connecting possibilities.','Explore JFUJI elevators, escalators and intelligent parking. Complete building mobility solutions, manufactured in Foshan and serving projects worldwide.',home,'',{transparent:true,hero:data.heroes.city}));

function contact(p) {
  return `${hero(p)}<section class="section container contact-layout"><div class="contact-details"><p class="eyebrow">A CONVERSATION CAN CHANGE EVERYTHING</p><h2>Tell us what you<br>have in mind.</h2><p>Whether you are planning a new building, adding an elevator or looking for support, we would love to hear from you.</p><dl><div><dt>Email</dt><dd><a href="mailto:chfsjfuji@163.com">chfsjfuji@163.com ${arrow}</a></dd></div><div><dt>Telephone</dt><dd><a href="tel:+8675788269988">+86 757 8826 9988</a></dd></div><div><dt>China service hotline</dt><dd><a href="tel:4000088932">400-0088-932</a></dd></div><div><dt>Fax</dt><dd>+86 757 8826 9933</dd></div><div><dt>Visit us</dt><dd>1–3 Changchun Road, Yanghe Town,<br>Gaoming District, Foshan, Guangdong, China</dd></div></dl></div><div class="inquiry-panel"><p class="eyebrow">PROJECT INQUIRY</p><h2>Let’s find your solution.</h2><p>Complete the details below to prepare an email to our team.</p><form data-inquiry><div class="form-grid"><label>Full name <span>*</span><input name="name" autocomplete="name" required maxlength="100"></label><label>Email address <span>*</span><input name="email" type="email" autocomplete="email" required maxlength="200"></label><label>Company<input name="company" autocomplete="organization" maxlength="160"></label><label>Phone number<input name="phone" type="tel" autocomplete="tel" maxlength="60"></label><label>Country / region<input name="country" autocomplete="country-name" maxlength="100"></label><label>Solution of interest<select name="solution"><option value="">Please select</option>${categories.map(c=>`<option>${esc(c[1])}</option>`).join('')}<option>Service & support</option></select></label></div><label>Your project <span>*</span><textarea name="message" required minlength="10" maxlength="4000" rows="5" placeholder="Tell us about your building, location and requirements."></textarea></label><p class="form-note">This form prepares a message in your email app. Your inquiry is sent only when you send that email.</p><button class="button" type="submit">Prepare inquiry ${right}</button><div class="inquiry-result" data-inquiry-result hidden aria-live="polite"><h3>Your inquiry is ready.</h3><p>Open the draft in your email app, or copy it and send it to <a href="mailto:chfsjfuji@163.com">chfsjfuji@163.com</a>.</p><a class="button" data-email-draft>Open email draft ${arrow}</a><button class="text-link" type="button" data-copy-inquiry>Copy inquiry</button><textarea readonly aria-label="Prepared inquiry" data-inquiry-text rows="9"></textarea></div></form></div></section>${p.blocks.length?`<section class="section section-soft" id="careers"><div class="container narrow">${sectionHead('GROW WITH US','Careers at JFUJI.','The following roles were published on the source website in August 2023. Contact our team to check current availability.')}${blocks(p.blocks)}</div></section>`:''}`;
}

for (const p of data.pages) {
  let body='';const top=p.slug.split('/')[0];
  if (p.id==='contact') body=contact(p);
  else if(p.id==='news')body=`${hero(p)}<section class="section container" data-filter-list data-page-size="12">${filterToolbar('stories',data.articles.length)}<div class="three-grid">${data.articles.map(a=>newsCard(a,true)).join('')}</div><p class="empty-results" data-filter-empty hidden>No stories match your search. Try another keyword.</p><nav class="pagination" aria-label="News pages" data-pagination></nav></section>`;
  else if(top==='projects') {
    const cat=p.id==='cases'?'all':p.slug.split('/')[1];
    body=`${hero(p)}<section class="section container" data-filter-list data-page-size="12">${filterToolbar('projects',data.projects.length,cat)}<div class="three-grid">${data.projects.map(x=>projectCard(x,true)).join('')}</div><p class="empty-results" data-filter-empty hidden>No projects match your search. Try another keyword or project type.</p><nav class="pagination" aria-label="Project pages" data-pagination></nav></section>`;
  } else if(p.id==='products')body=`${hero(p)}<section class="section container">${sectionHead('ONE PARTNER. MANY POSSIBILITIES.','Find your way forward.')}${solutionCards()}</section>`;
  else if(top==='solutions') {
    const children=data.pages.filter(x=>x.slug.startsWith(p.slug+'/')&&x.slug.split('/').length===p.slug.split('/').length+1);
    // Automated and semi-automated parking have further products in a flat directory.
    const special=p.id==='Fullyintelligentparking'?['Verticalcycling','Verticalhoist','Roundtowergarage','Horizontalmovement','Intellectualaisle-stack','Single-sideaislestack','Bigcar']:p.id==='Easierhalf-intellectualparking'?['Easyhoist','Noavoidance','2Felevationhorizontal-movement','7Felevationhorizontal-movement']:[];
    const related=special.length?special.map(page):children;
    body=`${hero(p,'product')}${related.length?`<section class="section container">${sectionHead('EXPLORE THE RANGE','A solution for your space.')}<div class="product-grid">${related.map(x=>`<a class="product-tile" href="${url(x.slug)}"><div class="card-image">${img(x.hero,x.title)}<span class="circle-arrow">${arrow}</span></div><h3>${esc(x.title)}</h3><p>${esc(x.intro)}</p></a>`).join('')}</div></section>`:''}${p.blocks.length?`<section class="section section-soft"><div class="container detail-layout"><div><p class="eyebrow">DESIGNED WITH PURPOSE</p><h2>The details<br>make the difference.</h2><p class="detail-note">Specifications and available options depend on the selected configuration and project requirements. Our team can help confirm the right specification for your building.</p>${link('contact','Ask our specialists')}</div>${blocks(p.blocks)}</div></section>`:''}${p.gallery.length?`<section class="section container">${sectionHead('EXPLORE YOUR OPTIONS','Details, beautifully considered.')}${gallery(p.gallery)}</section>`:''}`;
  } else if(p.id==='about') {
    body=`${hero(p)}<section class="section container detail-layout"><div><p class="eyebrow">OUR STORY</p><h2>Expertise, from<br>the ground up.</h2></div>${blocks(p.blocks)}</section><section class="section section-soft"><div class="container">${sectionHead('A CLOSER LOOK','Discover what drives us.')}<div class="about-link-grid">${companyLinks.map((id,i)=>{const x=page(id);return `<a href="${url(x.slug)}"><span>0${i+1}</span><h3>${esc(x.title)}</h3>${arrow}</a>`;}).join('')}</div></div></section>`;
  } else {
    body=`${hero(p)}<section class="section container ${p.gallery.length?'':'narrow'}">${p.blocks.length?blocks(p.blocks):''}${gallery(p.gallery)}</section><section class="related-pages container"><p class="eyebrow">MORE ABOUT JFUJI</p><div>${companyLinks.filter(id=>id!==p.id).map(id=>link(page(id).slug,page(id).title)).join('')}</div></section>`;
  }
  write(p.slug,shell(p.title,p.intro,body,p.slug,{hero:p.hero}));
}

for(const a of data.articles) {
  const index=data.articles.indexOf(a);const related=data.articles.slice(index+1,index+4).length?data.articles.slice(index+1,index+4):data.articles.slice(0,3).filter(x=>x.id!==a.id);
  const body=`<article class="article-page"><div class="container narrow">${breadcrumbs(a,[['news','News & insights']])}<div class="article-heading"><p class="eyebrow">JFUJI JOURNAL <span>·</span> <time datetime="${esc(a.date)}">${esc(date(a.date))}</time></p><h1>${esc(a.title)}</h1></div></div><div class="container article-cover">${img(a.image,a.title,'',true)}</div><div class="container narrow article-body">${blocks(a.blocks)}${a.photos.length?gallery(a.photos.slice(0,4).filter(x=>x!==a.image).map(image=>({image,caption:a.title}))):''}<div class="article-end"><span>JFUJI Elevator Technology Co., Ltd.</span>${link('news','Back to news')}</div></div></article><section class="section section-soft"><div class="container">${sectionHead('KEEP EXPLORING','More from JFUJI.')}<div class="three-grid">${related.map(p=>newsCard(p)).join('')}</div></div></section>`;
  write(a.slug,shell(a.title,a.title,body,a.slug,{hero:a.image}));
}
for(const p of data.projects) {
  const slug=`projects/project-${p.id}`;const body=`<section class="project-detail"><div class="container">${breadcrumbs(p,[['projects','Our projects']])}<p class="eyebrow">${esc(projectCategories[p.category])} PROJECT</p><h1>${esc(p.title)}</h1><div class="project-detail-image">${img(p.image,p.title,'',true)}</div><div class="project-summary"><div><p class="eyebrow">PROJECT PORTFOLIO</p><h2>Connecting people.<br>Supporting places.</h2></div><div><p>${esc(p.title)} is part of the JFUJI ${esc(projectCategories[p.category].toLowerCase())} project portfolio.</p><p>Planning a similar project? Talk to our team about your building and vertical transportation requirements.</p>${link('contact','Discuss your project','button')}</div></div></div></section>`;
  write(slug,shell(p.title,`Explore ${p.title} in JFUJI’s project portfolio.`,body,slug,{hero:p.image}));
}

fs.writeFileSync(path.join(out,'404.html'),shell('Page not found','Find your way back to JFUJI solutions, projects and support.',`<section class="not-found container"><p class="eyebrow">404 · PAGE NOT FOUND</p><h1>A different way up.</h1><p>This page may have moved. Let’s get you back on your way.</p>${link('','Back to home','button')}${link('solutions','Explore our solutions')}</section>`,'404',{noindex:true}));
for(const file of ['styles.css','app.js','favicon.svg','_headers','brand-dark.webp','brand-light.webp']) fs.copyFileSync(path.join(root,'public',file),path.join(out,file));
// Upload only images actually used by a generated page; migration intermediates stay out of deployments.
const usedMedia = new Set();
for(const slug of written)for(const match of fs.readFileSync(path.join(out,slug,'index.html'),'utf8').matchAll(/src="\/media\/([^"/]+)"/g))usedMedia.add(match[1]);
fs.mkdirSync(path.join(out,'media'),{recursive:true});
for(const name of usedMedia)fs.copyFileSync(path.join(root,'public/media',name),path.join(out,'media',name));
fs.writeFileSync(path.join(out,'search-index.json'),JSON.stringify(searchIndex));
fs.writeFileSync(path.join(out,'_redirects'),data.pages.map(p=>`/${p.id}.html ${url(p.slug)} 301`).join('\n')+'\n/news-dt.html /news/ 301\n');
fs.writeFileSync(path.join(out,'robots.txt'),`User-agent: *\nAllow: /\n${siteUrl?`Sitemap: ${siteUrl}/sitemap.xml\n`:''}`);
if(siteUrl)fs.writeFileSync(path.join(out,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[...written].map(s=>`<url><loc>${esc(siteUrl+url(s))}</loc></url>`).join('')}</urlset>`);
else if(fs.existsSync(path.join(out,'sitemap.xml')))fs.unlinkSync(path.join(out,'sitemap.xml'));
fs.writeFileSync(path.join(out,'build-manifest.json'),JSON.stringify({language:'en',pages:written.size,articles:data.articles.length,projects:data.projects.length,routes:[...written].map(url)},null,2));
console.log(`Built ${written.size} English pages: ${data.pages.length} information pages, ${data.projects.length} projects, ${data.articles.length} news articles, and home.`);
await import('./localize.mjs');
