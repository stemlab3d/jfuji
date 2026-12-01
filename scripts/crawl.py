from bs4 import BeautifulSoup
from pathlib import Path
from urllib.parse import urljoin,urlparse
from concurrent.futures import ThreadPoolExecutor,as_completed
import requests,json,re,time,subprocess
ROOT='https://www.jfuji.com/'
folder=Path('reference'); folder.mkdir(exist_ok=True)
home=BeautifulSoup((folder/'home.html').read_text(encoding='utf8'),'html.parser')
urls={a['href']:a.get_text(' ',strip=True) for a in home.select('a[href]') if a['href'].startswith(ROOT) and '.html' in a['href']}
(folder/'navigation.json').write_text(json.dumps(urls,ensure_ascii=False,indent=2),encoding='utf8')
def fetch(item):
 url,label=item; name=urlparse(url).path.split('/')[-1]
 try:
  target=folder/name
  if not target.exists():
   subprocess.run(['curl.exe','-f','-L','--retry','1','--max-time','65','-s',url,'-o',str(target)],check=True)
  return name,True
 except Exception as e:return name,str(e)
with ThreadPoolExecutor(max_workers=6) as pool:
 for r in pool.map(fetch,urls.items()): print(r,flush=True)
