from pathlib import Path
from bs4 import BeautifulSoup
from concurrent.futures import ThreadPoolExecutor
import subprocess,json,re
root=Path('reference'); tasks=[]
for kind,count,module,layer,cat in [('news',52,'article','layerB55775F488EB62A0B4F5528949739D51','article_category=1'),('cases',21,'product','layerE64C65D0BD5D11FEC7C8B73E7B6ADE72','product_category=&product_category_more=5,6,7,8,9,10,11,12')]:
 for i in range(2,count+1):tasks.append((f'https://www.jfuji.com/index.php?_m={module}_list&_a=get_page&{cat}&layer_id={layer}&page={i}',root/f'{kind}-list-{i}.html'))
def fetch(t):
 u,p=t
 if p.exists() and p.stat().st_size>1000:return
 r=subprocess.run(['curl.exe','-s','-f','-L','--retry','2','--max-time','40',u,'-o',str(p)],capture_output=True)
 if r.returncode:print('FAILED',p,flush=True)
with ThreadPoolExecutor(max_workers=6) as pool:list(pool.map(fetch,tasks))
articles={}
for p in [root/'news.html',*root.glob('news-list-*.html')]:
 s=BeautifulSoup(p.read_text(encoding='utf8'),'html.parser')
 for a in s.select('a[href*="article_id="]'):
  aid=re.search(r'article_id=(\d+)',a['href']).group(1)
  articles[aid]=a.get_text(' ',strip=True) or articles.get(aid,'')
(root/'article-titles.json').write_text(json.dumps(articles,ensure_ascii=False,indent=2),encoding='utf8')
print('Articles',len(articles),flush=True)
tasks=[(f'https://www.jfuji.com/news-dt.html?article_id={aid}',root/f'article-{aid}.html') for aid in articles]
with ThreadPoolExecutor(max_workers=6) as pool:list(pool.map(fetch,tasks))
print('Archive downloaded',flush=True)
