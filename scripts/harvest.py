"""Reconstruct public source content into structured data (migration only).

Run after crawl.py, archive.py, assets.py, article-assets.py and ocr.py.
Reference downloads and OCR/model caches are deliberately not committed.
"""
from pathlib import Path
from bs4 import BeautifulSoup
from PIL import Image
import json, re, hashlib, html

ROOT = Path(__file__).resolve().parent.parent
REF = ROOT / 'reference'
CONTENT = ROOT / 'content'
MEDIA = ROOT / 'public/media'
MEDIA.mkdir(parents=True, exist_ok=True)
catalog = json.loads((CONTENT / 'catalog.json').read_text(encoding='utf8'))
assets = json.loads((REF / 'assets.json').read_text(encoding='utf8'))
article_assets = json.loads((REF / 'article-images.json').read_text(encoding='utf8'))
cn = re.compile(r'[\u3400-\u9fff]')

def clean(t):
    return re.sub(r'\s+', ' ', html.unescape(BeautifulSoup(t, 'html.parser').get_text(' ', strip=True))).strip()

def read(name):
    return BeautifulSoup((REF / name).read_text(encoding='utf8'), 'html.parser')

def media(url, width=1600):
    if not url: return ''
    source = ROOT / 'public' / assets[url] if url in assets else REF / 'article-images' / article_assets.get(url, 'missing')
    name = hashlib.sha256(url.encode()).hexdigest()[:16] + '.webp'
    target = MEDIA / name
    if target.exists(): return 'media/' + name
    try:
        with Image.open(source) as im:
            im = im.convert('RGB')
            im.thumbnail((width, 2200))
            im.save(target, 'WEBP', quality=83, method=4)
        return 'media/' + name
    except Exception: return ''

def byname(name):
    url = next((u for u in assets if u.rsplit('/',1)[-1] == name), '')
    return media(url)

hero_names = {
    'city':'banner_ma81.jpg', 'factory':'航拍_(1).jpg', 'passenger':'14.jpg',
    'home':'banner2.jpg', 'villa':'1677221259215.jpg', 'platform':'v69l.jpg',
    'freight':'banner3.jpg', 'escalator':'411.jpg', 'transit':'4_2.jpg', 'walk':'4_3.jpg',
    'retrofit':'banner4.jpg', 'parking':'1zhv.jpg', 'showroom':'3o1l.jpg',
    'manufacturing':'v04x.JPG', 'service':'w3g6.jpg', 'team':'u65h.jpg',
    'compact':'121.jpg', 'mrl':'131.jpg', 'speed':'14.jpg', 'panoramic':'151.jpg',
    'firefighter':'161.jpg', 'stretcher':'171.jpg', 'hospital':'171.jpg', 'interior':'P070-1.jpg',
    'freight-machine':'tawe.jpg','freight-mrl':'33.jpg', 'rotary':'6_11.jpg',
    'tower':'6_121.jpg', 'round':'6_131.jpg', 'shuttle':'6_141.jpg','stacker':'6_15.jpg',
    'simpleparking':'6_21_245t.jpg','independent':'6_221.jpg','twolevel':'6_231.jpg','sevenlevel':'6_241.jpg',
    'industrial':'vmrj.jpg', 'commercial':'c6px.jpg', 'residential':'pmt9.jpg',
    'international':'ARABELLAPLAZA_yba0.jpg', 'hotel':'8spg.png'
}
heroes = {key: byname(value) for key,value in hero_names.items()}

def blocks_from_titles(s):
    result = []
    for e in s.select('.wp-title_content'):
        t=clean(e.get_text(' ',strip=True))
        if not cn.search(t): continue
        if any(x in t for x in ['填写信息','获取报价','服务热线','Copyright','视频号','友情链接','关注我们']):continue
        if t in ['联系我们','EN']:continue
        if re.match(r'^\d+\s*[.、]?\s*$',t):continue
        # Existing bilingual captions are represented by the Chinese source once.
        t=re.sub(r'(?<=[\u4e00-\u9fff）)])\s+[A-Za-z][A-Za-z\s&,().\-’]+$', '', t)
        if t and t not in [b['text'] for b in result]:result.append({'kind':'heading' if len(t)<36 else 'paragraph','text':t})
    return result

def ocr_text(url):
    name=article_assets.get(url)
    if not name:return []
    p=REF/'ocr'/(Path(name).stem+'.json')
    if not p.exists():return []
    rows=json.loads(p.read_text(encoding='utf8'))
    if not isinstance(rows,list):return []
    # Keep textual editorial blocks; short incidental signage stays in the photo.
    if sum(len(cn.findall(r['text'])) for r in rows)<25:return []
    text=[];last_y=None;last_h=20;current=''
    for r in rows:
        t=r['text'].strip()
        if not t:continue
        box=r['box'];y=min(v[1] for v in box);h=max(v[1] for v in box)-y
        if last_y is not None and y-last_y>last_h*1.9 and current:
            text.append(current);current=''
        current+=t if cn.search(t) else ' '+t+' '
        last_y=y;last_h=max(h,12)
    if current:text.append(current)
    return [clean(t) for t in text if len(cn.findall(t))>=5]

pages=[]
exclude={'c8eq.png','3obm.png','qom1.jpg','xj5j.png','ls0h.jpg','a7bs.jpg','zrfl.png','1506132806416005392.jpg','1506132815752031486.jpg','dib.jpg','9guw.jpg'}
gallery_pages={'page289','fengcai','Cardecoration','Cardecoration2','Cardecoration3','Platformtypevillaelevator'}
for key,meta in catalog.items():
    s=read(key+'.html')
    for e in s.select('#site_footer,[inbuttom="1"],[type=new_navigation],[type=new_message_form],script,style'):e.decompose()
    blocks=blocks_from_titles(s)
    gallery=[]
    if key in gallery_pages:
        seen=set()
        for img in s.select('img'):
            url=img.get('data-original',img.get('src',''));name=url.rsplit('/',1)[-1]
            if name in exclude or 'captcha' in url or url in seen:continue
            seen.add(url);path=media(url)
            if path:gallery.append({'image':path,'caption':clean(img.get('alt','')) or meta[1]})
    if key=='cishan':
        blocks=[{'kind':'heading','text':'Charity and shared responsibility'}, {'kind':'paragraph','text':'Sustainable development is a direction we have always believed in and will continue to follow. Across our products, services, capabilities and responsibilities, we work to improve through thoughtful, practical action.'},{'kind':'paragraph','text':'As a corporate citizen, we recognize our responsibility for the sustainable use of resources and protection of the environment. We actively support charitable and public-interest initiatives, staying true to our commitment to social responsibility.'}]
    if key=='Partner':
        gallery=[]
        for img in s.select('img'):
            name=img.get('src','').rsplit('/',1)[-1]
            if name not in exclude and name not in ['hzut.jpg','Vector_2652.jpg']:
                # Logos are represented as translated names in the redesigned site.
                labels={'fute.jpg':'Ford','benz.jpg':'Mercedes-Benz','bmw.jpg':'BMW','kaidelake.jpg':'Cadillac','bigu iyuan.jpg':'Country Garden','biguiyuan.jpg':'Country Garden','zhongguotiejian.jpg':'China Railway Construction','zhongye.jpg':'MCC Group','yidong.jpg':'China Mobile','dianxin.jpg':'China Telecom','nanfangdianwang.jpg':'China Southern Power Grid','tianjie.jpg':'Tengey Group','huanguanjiari.jpg':'Crowne Plaza Huizhou','dongpeng.jpg':'Dongpeng','tianzhougucheng.jpg':'Tianzhou Ancient Town','guangdongjishu.jpg':'Guangdong Polytechnic Normal University','huanqiuchecheng.jpg':'Universal International Car City','gaomingnongshang.jpg':'Gaoming Rural Commercial Bank','xinwenkuanye.jpg':'Xinwen Mining Group','pyrc.jpg':'PYRC'}
                if name in labels:blocks.append({'kind':'heading','text':labels[name]})
    if key=='honor':
        for img in s.select('img[data-original]'):
            t=clean(img.get('alt',''))
            if t:blocks.append({'kind':'heading','text':t})
    # Careers are editorial content on the source contact page.
    if key=='contact':
        for item in s.select('[type=article_list] li'):
            title=item.select_one('.title');abstract=item.select_one('.abstract')
            if title:blocks.append({'kind':'heading','text':clean(title.get_text(' ',strip=True))})
            if abstract:blocks.append({'kind':'paragraph','text':clean(abstract.get_text(' ',strip=True))})
    pages.append({'id':key,'slug':meta[0],'title':meta[1],'headline':meta[2],'intro':meta[3],'hero':heroes[meta[4]],'blocks':blocks,'gallery':gallery,'source':'https://www.jfuji.com/'+key+'.html'})

category_map={'工业园项目':'industrial','城市综合体项目':'commercial','公共项目':'public','优质住宅项目':'residential','海外项目':'international','酒店项目':'hospitality','其他项目':'other'}
projects={}
for p in [REF/'cases.html',*sorted(REF.glob('cases-list-*.html'))]:
    s=read(p.name)
    for item in s.select('li.wp-new-article-style_lis'):
        a=item.select_one('a[productlistid]');img=item.select_one('img');cat=item.select_one('.category')
        if not a or not img:continue
        id=a['productlistid'];title=clean(img.get('alt',''))
        if not title:continue
        projects[id]={'id':id,'title':title,'category':category_map.get(clean(cat.get_text()) if cat else '','other'),'image':media(img.get('data-original',img.get('src','')))}

listmeta={}
for p in [REF/'news.html',*REF.glob('news-list-*.html')]:
    s=read(p.name)
    for item in s.select('li.lihout'):
        a=item.select_one('a[articleid]');img=item.select_one('img');d=item.select_one('.time')
        if a and img:listmeta[a['articleid']]={'title':clean(img.get('alt','')),'date':clean(d.get_text()) if d else '', 'thumbnail':img.get('src','')}
articles=[];missing=[]
for aid,info in sorted(listmeta.items(),key=lambda x:x[1]['date'],reverse=True):
    s=read('article-'+aid+'.html');body=s.select_one('.artview_detail')
    blocks=[];photos=[];seen=set();image_count=0;ocr_count=0
    if body:
        for e in body.select('p,img'):
            if e.name=='p':
                if e.find('p'):continue
                t=clean(e.get_text(' ',strip=True))
                if len(t)>1 and t not in seen:
                    seen.add(t);blocks.append({'kind':'paragraph','text':t})
            else:
                url=e.get('src','');image_count+=1
                texts=ocr_text(url)
                if texts:
                    ocr_count+=1
                    for t in texts:
                        if t not in seen:seen.add(t);blocks.append({'kind':'paragraph','text':t})
                else:
                    photo=media(url,1200)
                    if photo and photo not in photos:photos.append(photo)
        if not blocks:
            t=clean(body.get_text(' ',strip=True))
            if t:blocks.append({'kind':'paragraph','text':t})
    if not blocks:missing.append(aid)
    thumb=media(info['thumbnail'],1000)
    # Prefer a photograph over a Chinese editorial poster for the article cover.
    if ocr_text(info['thumbnail']) and photos:thumb=photos[0]
    articles.append({'id':aid,'slug':'news/'+aid,'title':info['title'],'date':info['date'],'image':thumb or heroes['factory'],'blocks':blocks,'photos':photos,'source':'https://www.jfuji.com/news-dt.html?article_id='+aid,'imageCount':image_count,'ocrImageCount':ocr_count})

output={'pages':pages,'projects':list(projects.values()),'articles':articles,'heroes':heroes}
(CONTENT/'source.json').write_text(json.dumps(output,ensure_ascii=False,indent=2),encoding='utf8')
report={'source':'https://www.jfuji.com/','pages':len(pages),'projects':len(projects),'articles':len(articles),'articleImages':len(article_assets),'ocrCompleted':len(list((REF/'ocr').glob('*.json'))),'articlesWithoutBody':missing}
(REF/'coverage.json').write_text(json.dumps(report,indent=2),encoding='utf8')
print(json.dumps(report,indent=2))
