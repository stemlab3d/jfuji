const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const normalize = value => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

const menu = $('[data-menu]');
menu?.addEventListener('click', () => {
  const open = menu.getAttribute('aria-expanded') !== 'true';
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  $('#main-nav').classList.toggle('is-open', open);
});
document.addEventListener('click', event => {
  $$('.nav-dropdown[open]').forEach(details => { if (!details.contains(event.target)) details.open = false; });
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  $$('.nav-dropdown[open]').forEach(details => { details.open = false; });
  if (menu?.getAttribute('aria-expanded') === 'true') menu.click();
});
$$('.nav-dropdown').forEach(details => details.addEventListener('toggle', () => {
  if(details.open) $$('.nav-dropdown').filter(item => item !== details).forEach(item => {item.open = false;});
}));

const hero = $('[data-hero]');
if (hero) {
  const slides = [
    {title:['Elevating life.','Connecting possibilities.'], description:['Thoughtful engineering. Seamless journeys.','Complete mobility solutions for a world on the move.'],href:'/solutions/',label:'Explore our solutions'},
    {title:['Closer to home.','A level above.'],description:['Personal spaces. Effortless connections.','Discover home elevators designed around your life.'],href:'/solutions/home/',label:'Discover home elevators'},
    {title:['Connecting spaces.','Keeping life in motion.'],description:['From everyday places to shared destinations.','Smooth, continuous movement for the modern city.'],href:'/solutions/escalators/',label:'Explore escalators & moving walks'}
  ];
  const lines = (element, values) => element.replaceChildren(...values.flatMap((text, index) => index ? [document.createElement('br'),document.createTextNode(text)] : [document.createTextNode(text)]));
  $$('[data-slide]').forEach(button => button.addEventListener('click', () => {
    const index = Number(button.dataset.slide);
    $$('.hero-slide',hero).forEach((image,i) => image.classList.toggle('is-active', i === index));
    $$('[data-slide]').forEach((item,i) => {item.classList.toggle('is-active',i===index);item.setAttribute('aria-pressed',String(i===index));});
    lines($('[data-hero-title]'),slides[index].title);
    lines($('[data-hero-description]'),slides[index].description);
    const target=$('[data-hero-link]');target.href=slides[index].href;target.replaceChildren(document.createTextNode(slides[index].label+' '));
    const arrow=document.createElement('span');arrow.textContent='→';arrow.setAttribute('aria-hidden','true');target.append(arrow);
  }));
}

const dialog = $('[data-search-dialog]');
let searchIndex;
let searchRequest;
async function getSearchIndex() {
  if (searchIndex) return searchIndex;
  if (!searchRequest) searchRequest = fetch('/search-index.json').then(response => {
    if (!response.ok) throw new Error('Search index unavailable');
    return response.json();
  }).then(items => { searchIndex=items; return items; }).catch(error=>{searchRequest=null;throw error;});
  return searchRequest;
}
function closeSearch(){ dialog?.close(); }
$$('[data-search-open]').forEach(button => button.addEventListener('click', () => {
  dialog.showModal();$('[data-search-input]').focus();
  getSearchIndex().catch(() => { $('[data-search-status]').textContent='Search is temporarily unavailable. Please use the navigation to explore the website.'; });
}));
$('[data-search-close]')?.addEventListener('click',closeSearch);
dialog?.addEventListener('click',event=>{ if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeSearch();} });
let searchVersion=0;
$('[data-search-input]')?.addEventListener('input',async event=>{
  const version=++searchVersion;
  const query=normalize(event.target.value);
  const list=$('[data-search-results]');const status=$('[data-search-status]');list.replaceChildren();
  if(!query){status.textContent='Start typing to explore JFUJI.';return;}
  status.textContent='Searching…';
  try {
    const index=await getSearchIndex();if(version!==searchVersion)return;
    const words=query.split(/\s+/);const results=index.filter(item=>words.every(word=>normalize(item.title+' '+item.type).includes(word)));
    status.textContent=results.length?`${results.length} result${results.length===1?'':'s'} found${results.length>20?' · showing the first 20':''}.`:'No results found. Try “home”, “freight” or “service”.';
    results.slice(0,20).forEach(item=>{const li=document.createElement('li');const a=document.createElement('a');a.href=item.url;const type=document.createElement('span');type.textContent=item.type;const title=document.createElement('span');title.textContent=item.title;a.append(type,title);li.append(a);list.append(li);});
  } catch { if(version===searchVersion) status.textContent='Search is temporarily unavailable. Please use the navigation to explore the website.'; }
});

$$('[data-filter-list]').forEach(list=>{
  const items=$$('[data-filter-item]',list);const search=$('[data-filter-search]',list);const category=$('[data-filter-category]',list);const pagination=$('[data-pagination]',list);const count=$('[data-filter-count]',list);const empty=$('[data-filter-empty]',list);const size=Number(list.dataset.pageSize)||12;
  let current=1;
  const params=new URLSearchParams(location.search);
  if(search)search.value=params.get('q')||'';
  if(category&&[...category.options].some(option=>option.value===params.get('type')))category.value=params.get('type');
  current=Math.max(1,Number(params.get('page'))||1);
  function render(keepPosition=false){
    const query=normalize(search?.value||'');const type=category?.value||'all';
    const matches=items.filter(item=>(type==='all'||item.dataset.category===type)&&query.split(/\s+/).every(word=>normalize(item.dataset.title||'').includes(word)));
    const pages=Math.max(1,Math.ceil(matches.length/size));current=Math.min(current,pages);
    const visible=new Set(matches.slice((current-1)*size,current*size));items.forEach(item=>{item.hidden=!visible.has(item);});
    count.textContent=`${matches.length} ${category?'projects':'stories'}`;empty.hidden=matches.length>0;pagination.replaceChildren();
    function button(label,pageNumber,active=false){const b=document.createElement('button');b.type='button';b.textContent=label;b.disabled=pageNumber<1||pageNumber>pages;if(active)b.setAttribute('aria-current','page');b.setAttribute('aria-label',label==='Previous'||label==='Next'?`${label} page`:`Page ${pageNumber}`);b.addEventListener('click',()=>{current=pageNumber;render(true);list.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});});pagination.append(b);}
    if(pages>1){button('Previous',current-1);const numbers=[...new Set([1,current-1,current,current+1,pages])].filter(n=>n>=1&&n<=pages).sort((a,b)=>a-b);let last=0;for(const n of numbers){if(last&&n-last>1){const ellipsis=document.createElement('span');ellipsis.textContent='…';pagination.append(ellipsis);}button(String(n),n,n===current);last=n;}button('Next',current+1);}
    if(keepPosition){const next=new URL(location.href);next.searchParams.delete('q');next.searchParams.delete('type');next.searchParams.delete('page');if(query)next.searchParams.set('q',search.value);if(category&&type!=='all')next.searchParams.set('type',type);if(current>1)next.searchParams.set('page',String(current));history.replaceState(null,'',next);}
  }
  search?.addEventListener('input',()=>{current=1;render(true);});category?.addEventListener('change',()=>{current=1;render(true);});render();
});

const inquiry=$('[data-inquiry]');
let preparedInquiry='';
inquiry?.addEventListener('submit',event=>{
  event.preventDefault();if(!inquiry.reportValidity())return;
  const values=Object.fromEntries(new FormData(inquiry));
  if(!String(values.name).trim()||String(values.message).trim().length<10){inquiry.elements.message.setCustomValidity('Please describe your project in at least 10 characters.');inquiry.elements.message.reportValidity();return;}
  const subject=`JFUJI project inquiry${values.solution?' — '+values.solution:''}`;
  preparedInquiry=`Hello JFUJI team,\n\n${String(values.message).trim()}\n\nName: ${values.name}\nEmail: ${values.email}\nCompany: ${values.company||'—'}\nPhone: ${values.phone||'—'}\nCountry / region: ${values.country||'—'}\nSolution: ${values.solution||'Not specified'}\n`;
  $('[data-email-draft]').href=`mailto:chfsjfuji@163.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(preparedInquiry)}`;
  $('[data-inquiry-text]').value=preparedInquiry;
  const result=$('[data-inquiry-result]');result.hidden=false;result.scrollIntoView({block:'nearest',behavior:'smooth'});
});
inquiry?.elements.message.addEventListener('input',()=>inquiry.elements.message.setCustomValidity(''));
$('[data-copy-inquiry]')?.addEventListener('click',async event=>{
  try{await navigator.clipboard.writeText(preparedInquiry);event.target.textContent='Copied to clipboard';}
  catch{const textarea=$('[data-inquiry-text]');textarea.focus();textarea.select();event.target.textContent='Text selected — copy with your keyboard';}
});
