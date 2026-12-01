const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const locale = window.JFUJI_LOCALE;
const t = (key, values = {}) => {
  const message = locale.messages[key];
  return message.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? `{${name}}`);
};
const localUrl = route => locale.prefix + route;
const number = value => new Intl.NumberFormat(locale.locale).format(value);
const normalize = value => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

const menu = $('[data-menu]');
menu?.addEventListener('click', () => {
  const open = menu.getAttribute('aria-expanded') !== 'true';
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', t(open ? 'closeMenu' : 'openMenu'));
  $('#main-nav').classList.toggle('is-open', open);
});
document.addEventListener('click', event => {
  $$('.nav-dropdown[open],.language-switch[open]').forEach(details => { if (!details.contains(event.target)) details.open = false; });
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  $$('.nav-dropdown[open],.language-switch[open]').forEach(details => { details.open = false; });
  if (menu?.getAttribute('aria-expanded') === 'true') menu.click();
});
$$('.nav-dropdown').forEach(details => details.addEventListener('toggle', () => {
  if(details.open) $$('.nav-dropdown').filter(item => item !== details).forEach(item => {item.open = false;});
}));

const hero = $('[data-hero]');
if (hero) {
  const slides = [
    ...['/solutions/','/solutions/home/','/solutions/escalators/'].map((href,index)=>({
      title:[t(`heroTitle${index}`),t(`heroSubtitle${index}`)],
      description:[t(`heroDescription${index}a`),t(`heroDescription${index}b`)],
      href:localUrl(href),label:t(`heroLink${index}`)
    }))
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
  if (!searchRequest) searchRequest = fetch(localUrl('/search-index.json')).then(response => {
    if (!response.ok) throw new Error('Search index unavailable');
    return response.json();
  }).then(items => { searchIndex=items; return items; }).catch(error=>{searchRequest=null;throw error;});
  return searchRequest;
}
function closeSearch(){ dialog?.close(); }
$$('[data-search-open]').forEach(button => button.addEventListener('click', () => {
  dialog.showModal();$('[data-search-input]').focus();
  getSearchIndex().catch(() => { $('[data-search-status]').textContent=t('searchUnavailable'); });
}));
$('[data-search-close]')?.addEventListener('click',closeSearch);
dialog?.addEventListener('click',event=>{ if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeSearch();} });
let searchVersion=0;
$('[data-search-input]')?.addEventListener('input',async event=>{
  const version=++searchVersion;
  const query=normalize(event.target.value);
  const list=$('[data-search-results]');const status=$('[data-search-status]');list.replaceChildren();
  if(!query){status.textContent=t('searchStart');return;}
  status.textContent=t('searching');
  try {
    const index=await getSearchIndex();if(version!==searchVersion)return;
    const words=query.split(/\s+/);const results=index.filter(item=>words.every(word=>normalize(item.title+' '+item.type).includes(word)));
    status.textContent=results.length?t('results',{count:number(results.length)})+(results.length>20?' · '+t('firstResults',{count:number(20)}):''):t('noResults');
    results.slice(0,20).forEach(item=>{const li=document.createElement('li');const a=document.createElement('a');a.href=item.url;const type=document.createElement('span');type.textContent=item.type;const title=document.createElement('span');title.textContent=item.title;a.append(type,title);li.append(a);list.append(li);});
  } catch { if(version===searchVersion) status.textContent=t('searchUnavailable'); }
});

$$('[data-filter-list]').forEach(list=>{
  const items=$$('[data-filter-item]',list);const search=$('[data-filter-search]',list);const category=$('[data-filter-category]',list);const pagination=$('[data-pagination]',list);const count=$('[data-filter-count]',list);const empty=$('[data-filter-empty]',list);const size=Number(list.dataset.pageSize)||12;
  let current=1;
  const params=new URLSearchParams(location.search);
  if(search)search.value=params.get('q')||'';
  if(category&&[...category.options].some(option=>option.value===params.get('type')))category.value=params.get('type');
  const requestedPage=Number(params.get('page'));
  current=Number.isFinite(requestedPage)?Math.max(1,Math.floor(requestedPage)):1;
  function render(keepPosition=false){
    const query=normalize(search?.value||'');const type=category?.value||'all';
    const matches=items.filter(item=>(type==='all'||item.dataset.category===type)&&query.split(/\s+/).every(word=>normalize(item.dataset.title||'').includes(word)));
    const pages=Math.max(1,Math.ceil(matches.length/size));current=Math.min(current,pages);
    const visible=new Set(matches.slice((current-1)*size,current*size));items.forEach(item=>{item.hidden=!visible.has(item);});
    count.textContent=t(category?'projectCount':'storyCount',{count:number(matches.length)});empty.hidden=matches.length>0;pagination.replaceChildren();
    function button(label,pageNumber,active=false,aria=''){const b=document.createElement('button');b.type='button';b.textContent=label;b.disabled=pageNumber<1||pageNumber>pages;if(active)b.setAttribute('aria-current','page');b.setAttribute('aria-label',aria||t('page',{count:number(pageNumber)}));b.addEventListener('click',()=>{current=pageNumber;render(true);list.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});});pagination.append(b);}
    if(pages>1){button(t('previous'),current-1,false,t('previousPage'));const numbers=[...new Set([1,current-1,current,current+1,pages])].filter(n=>n>=1&&n<=pages).sort((a,b)=>a-b);let last=0;for(const n of numbers){if(last&&n-last>1){const ellipsis=document.createElement('span');ellipsis.textContent='…';pagination.append(ellipsis);}button(number(n),n,n===current);last=n;}button(t('next'),current+1,false,t('nextPage'));}
    if(keepPosition){const next=new URL(location.href);next.searchParams.delete('q');next.searchParams.delete('type');next.searchParams.delete('page');if(query)next.searchParams.set('q',search.value);if(category&&type!=='all')next.searchParams.set('type',type);if(current>1)next.searchParams.set('page',String(current));history.replaceState(null,'',next);}
  }
  search?.addEventListener('input',()=>{current=1;render(true);});category?.addEventListener('change',()=>{current=1;render(true);});render();
});

const inquiry=$('[data-inquiry]');
let preparedInquiry='';
inquiry?.addEventListener('submit',event=>{
  event.preventDefault();if(!inquiry.reportValidity())return;
  const values=Object.fromEntries(new FormData(inquiry));
  if(!String(values.name).trim()){inquiry.elements.name.setCustomValidity(t('invalidName'));inquiry.elements.name.reportValidity();return;}
  if(String(values.message).trim().length<10){inquiry.elements.message.setCustomValidity(t('invalidMessage'));inquiry.elements.message.reportValidity();return;}
  const subject=t('inquirySubject')+(values.solution?' — '+values.solution:'');
  preparedInquiry=`${t('greeting')}\n\n${String(values.message).trim()}\n\n${['name','email','company','phone','country','solution'].map(key=>`${t(key)}: ${values[key]||t('notSpecified')}`).join('\n')}\n`;
  $('[data-email-draft]').href=`mailto:chfsjfuji@163.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(preparedInquiry)}`;
  $('[data-inquiry-text]').value=preparedInquiry;
  const result=$('[data-inquiry-result]');result.hidden=false;result.scrollIntoView({block:'nearest',behavior:'smooth'});
});
inquiry?.elements.message.addEventListener('input',()=>inquiry.elements.message.setCustomValidity(''));
inquiry?.elements.name.addEventListener('input',()=>inquiry.elements.name.setCustomValidity(''));
$('[data-copy-inquiry]')?.addEventListener('click',async event=>{
  const button=event.currentTarget;
  try{await navigator.clipboard.writeText(preparedInquiry);button.textContent=t('copied');}
  catch{const textarea=$('[data-inquiry-text]');textarea.focus();textarea.select();button.textContent=t('copyFallback');}
});
