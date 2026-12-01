from pathlib import Path
from bs4 import BeautifulSoup
from urllib.parse import quote
from concurrent.futures import ThreadPoolExecutor
import re,json,subprocess,hashlib,time
root=Path('reference');out=root/'article-images';out.mkdir(exist_ok=True)
seen={}
def fetch(item):
 u,n=item;p=out/n
 if p.exists() and p.stat().st_size>100:return
 r=subprocess.run(['curl.exe','-f','-s','-L','-e','https://www.jfuji.com/','--max-time','40','--retry','1',quote(u,safe=':/%?=&'),'-o',str(p)],capture_output=True)
 if r.returncode:print('FAILED',u,flush=True)
while True:
 urls=set()
 for p in root.glob('article-[0-9]*.html'):
  if '-en' in p.name:continue
  s=BeautifulSoup(p.read_text(encoding='utf8'),'html.parser')
  for img in s.select('.artview_detail img'):
   u=img.get('src','')
   if 'websiteonline.cn' in u:urls.add(u)
 todo={u:hashlib.sha1(u.encode()).hexdigest()[:16]+'.'+u.split('?')[0].rsplit('.',1)[-1] for u in urls if u not in seen}
 with ThreadPoolExecutor(max_workers=8) as pool:list(pool.map(fetch,todo.items()))
 seen.update(todo);(root/'article-images.json').write_text(json.dumps(seen,ensure_ascii=False,indent=2),encoding='utf8')
 print('Downloaded article assets:',len(seen),flush=True)
 if len(list(root.glob('article-[0-9]*.html')))>=309:break
 time.sleep(10)
