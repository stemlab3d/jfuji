from pathlib import Path
import zipfile,json,subprocess
from concurrent.futures import ThreadPoolExecutor
root=Path('reference/models');root.mkdir(exist_ok=True)
with zipfile.ZipFile('reference/zh_en.argosmodel') as z:z.extractall(root); print(z.namelist()[:20])
models=[m for m in json.loads(Path('reference/argospm-index/index.json').read_text(encoding='utf8')) if m['from_code']=='en' and m['to_code'] in ['ru','es','fr','ar','id']]
def get(m):
 p=Path('reference')/(m['code']+'.argosmodel');subprocess.run(['curl.exe','-f','-s','-L','--max-time','150',m['links'][0],'-o',str(p)],check=True)
 with zipfile.ZipFile(p) as z:z.extractall(root)
 print(m['code'],'ready',flush=True)
with ThreadPoolExecutor(max_workers=3) as pool:list(pool.map(get,models))
