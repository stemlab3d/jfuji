from pathlib import Path
from bs4 import BeautifulSoup
import json,re
out={}
for p in Path('reference').glob('*.html'):
 if p.name in ['home.html','home-en.html','index.html']:continue
 s=BeautifulSoup(p.read_text(encoding='utf8'),'html.parser')
 for e in s.select('script,style,[type=new_navigation]'):e.decompose()
 texts=[e.get_text(' ',strip=True) for e in s.select('.wp-title_content')]
 out[p.stem]={'texts':texts,'images':[{'src':e.get('src'),'alt':e.get('alt',''),'style':e.get('style','')} for e in s.select('img')], 'links':[{'href':e.get('href'),'text':e.get_text(' ',strip=True)} for e in s.select('a[href]')]}
Path('reference/extracted.json').write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf8')
for k,v in out.items():
 print('\n## '+k)
 for t in v['texts']:
  if t not in ['EN','联系我们','获取报价','关注我们'] and not any(x in t for x in ['Copyright','服务热线','视频号','友情链接']):print(t)
