from pathlib import Path
import re,json,subprocess,hashlib
from urllib.parse import quote,urlsplit,urlunsplit,unquote
from concurrent.futures import ThreadPoolExecutor
out=Path('public/assets');out.mkdir(parents=True,exist_ok=True)
urls=set()
for p in Path('reference').glob('*.html'):
 text=p.read_text(encoding='utf8').replace('\\/','/')
 urls.update(re.findall(r'https://aosspic10001\.websiteonline\.cn/pro305099/image/[^\s\'"<>]+?\.(?:jpg|png|jpeg|webp|gif|ico)',text,re.I))
manifest={u:'assets/'+hashlib.sha1(u.encode()).hexdigest()[:12]+'.'+u.rsplit('.',1)[-1].lower() for u in urls}
Path('reference/assets.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
def fetch(item):
 u,name=item;p=Path('public')/name
 if p.exists() and p.stat().st_size>100:return
 safe=quote(u,safe=':/%?=&')
 r=subprocess.run(['curl.exe','-f','-L','-e','https://www.jfuji.com/','--max-time','45','-s',safe,'-o',str(p)],capture_output=True)
 if r.returncode:print('FAILED',u,flush=True)
with ThreadPoolExecutor(max_workers=8) as pool:list(pool.map(fetch,manifest.items()))
print('Assets',len(manifest),flush=True)
