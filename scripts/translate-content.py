"""Offline, cached translation used only when updating content, never at runtime."""
from pathlib import Path
import json,re,time,sys,os
import ctranslate2,sentencepiece

ROOT=Path(__file__).resolve().parent.parent
CONTENT=ROOT/'content'
REF=ROOT/'reference'
CN=re.compile(r'[\u3400-\u9fff]')
LANG=sys.argv[1] if len(sys.argv)>1 else 'en'
PAIR='zh_en' if LANG=='en' else 'en_'+LANG
MODEL=next(p for p in (REF/'models').iterdir() if PAIR in p.name)
sp=sentencepiece.SentencePieceProcessor(model_file=str(MODEL/'sentencepiece.model'))
_dll_handles=[]
for directory in (REF/'gpu-deps').rglob('bin') if (REF/'gpu-deps').exists() else []:
    os.environ['PATH']=str(directory.resolve())+os.pathsep+os.environ['PATH']
    if hasattr(os,'add_dll_directory'):_dll_handles.append(os.add_dll_directory(str(directory.resolve())))
device='cuda' if ctranslate2.get_cuda_device_count() and (REF/'gpu-deps').exists() else 'cpu'
engine=ctranslate2.Translator(str(MODEL/'model'),device=device,compute_type='float16' if device=='cuda' else 'int8',inter_threads=2,intra_threads=4)
print('Translation device:',device,flush=True)
memory_path=CONTENT/('memory.'+LANG+'.json')
memory=json.loads(memory_path.read_text(encoding='utf8')) if memory_path.exists() else {}
overrides_path=CONTENT/('overrides.'+LANG+'.json')
overrides=json.loads(overrides_path.read_text(encoding='utf8')) if overrides_path.exists() else {}
memory.update(overrides)

def norm(t):
    for a,b in [('住富电梯科技有限公司','JFUJI Elevator Technology Co., Ltd.'),('住友富士电梯有限公司','Sumitomo Fuji Elevator Co., Ltd.'),('住富电梯','JFUJI elevators'),('住友富士','JFUJI'),('住富','JFUJI'),('安承','ARCH')]:t=t.replace(a,b)
    return t

def split(t):
    # A sentence may not exceed the model context; do not silently truncate text.
    parts=re.split(r'(?<=[。！？；\n])',t) if LANG=='en' else re.split(r'(?<=[.!?;])\s+',t)
    chunks=[];current='';limit=190 if LANG=='en' else 550
    for part in parts:
        while len(part)>limit:
            if current:chunks.append(current);current=''
            stop=max(part.rfind(x,0,limit) for x in ['，',',',' '])
            stop=stop+1 if stop>limit//2 else limit
            chunks.append(part[:stop]);part=part[stop:]
        if len(current)+len(part)>limit:
            chunks.append(current);current=''
        current+=part if LANG=='en' else (' ' if current else '')+part
    if current:chunks.append(current)
    return chunks or [t]

FIELDS={'title','headline','intro','text','caption'}
source=json.loads((CONTENT/('source.json' if LANG=='en' else 'en.json')).read_text(encoding='utf8'))
strings=set()
def collect(value):
    if isinstance(value,dict):
        for k,v in value.items():
            if k in FIELDS and isinstance(v,str) and v and (LANG!='en' or CN.search(v)):strings.add(v)
            else:collect(v)
    elif isinstance(value,list):
        for v in value:collect(v)
collect(source)
if LANG!='en':
    ui=json.loads((CONTENT/'ui.en.json').read_text(encoding='utf8'))
    strings.update(ui.values())
pending=sorted(t for t in strings if t not in memory)
print(LANG,'unique strings',len(strings),'pending',len(pending),flush=True)
start=time.time()
for offset in range(0,len(pending),64):
    batch=pending[offset:offset+64];chunks=[];ranges=[]
    for t in batch:
        parts=split(norm(t) if LANG=='en' else t)
        ranges.append((len(chunks),len(parts)));chunks.extend(parts)
    results=engine.translate_batch([sp.encode(t,out_type=str) for t in chunks],beam_size=2,max_batch_size=48,max_decoding_length=384,repetition_penalty=1.1)
    decoded=[sp.decode(r.hypotheses[0]).replace('▁',' ').strip() for r in results]
    for t,(a,n) in zip(batch,ranges):
        value=' '.join(decoded[a:a+n]);value=re.sub(r'\s+',' ',value).strip()
        value=re.sub(r'JFU\s*JI|JFUji|Jfuji|JFuji','JFUJI',value)
        memory[t]=value
    memory_path.write_text(json.dumps(memory,ensure_ascii=False,indent=2),encoding='utf8')
    if offset%256==0:print(LANG,offset+len(batch),'/',len(pending),'seconds',round(time.time()-start),flush=True)
memory.update(overrides)
def apply(value):
    if isinstance(value,dict):return {k:memory.get(v,v) if k in FIELDS and isinstance(v,str) else apply(v) for k,v in value.items()}
    if isinstance(value,list):return [apply(v) for v in value]
    return value
translated=apply(source)
(CONTENT/(LANG+'.json')).write_text(json.dumps(translated,ensure_ascii=False,indent=2),encoding='utf8')
if LANG!='en':(CONTENT/('ui.'+LANG+'.json')).write_text(json.dumps({k:memory.get(v,v) for k,v in ui.items()},ensure_ascii=False,indent=2),encoding='utf8')
print('Wrote',LANG,'in',round(time.time()-start),'seconds',flush=True)
