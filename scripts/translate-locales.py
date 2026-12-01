"""Offline migration only: produce committed dictionaries; never run in Cloudflare."""
from pathlib import Path
import json, re, os, time, sys
import ctranslate2, sentencepiece

ROOT=Path(__file__).resolve().parent.parent
REF=ROOT/'reference'
OUT=ROOT/'content/locales'
strings=json.loads((OUT/'source.en.json').read_text(encoding='utf8'))
handles=[]
for directory in (REF/'gpu-deps').rglob('bin'):
    os.environ['PATH']=str(directory.resolve())+os.pathsep+os.environ['PATH']
    if hasattr(os,'add_dll_directory'): handles.append(os.add_dll_directory(str(directory.resolve())))
device='cuda' if ctranslate2.get_cuda_device_count() else 'cpu'

def chunks(text):
    # Preserve all content; split before model context limits rather than truncating.
    parts=re.split(r'(?<=[.!?;])\s+',text)
    result=[];current=''
    for part in parts:
        while len(part)>500:
            if current:result.append(current);current=''
            cut=part.rfind(' ',0,500)
            if cut<200:cut=500
            result.append(part[:cut]);part=part[cut:].strip()
        if len(current)+len(part)>500:result.append(current);current=''
        current=(current+' '+part).strip()
    if current:result.append(current)
    return result

for lang in sys.argv[1:] or ['ru','es','fr','ar','id']:
    model=next(p for p in (REF/'models').iterdir() if 'en_'+lang in p.name)
    if (model/'sentencepiece.model').exists():
        tokenizer=sentencepiece.SentencePieceProcessor(model_file=str(model/'sentencepiece.model'))
        encode=lambda text:tokenizer.encode(text,out_type=str)
    else:
        from argostranslate.tokenizer import BPETokenizer
        tokenizer=BPETokenizer(model/'bpe.model','en',lang)
        encode=tokenizer.encode
    engine=ctranslate2.Translator(str(model/'model'),device=device,compute_type='float16' if device=='cuda' else 'int8',intra_threads=4)
    target=OUT/(lang+'.json')
    memory=json.loads(target.read_text(encoding='utf8')) if target.exists() else {}
    pending=[s for s in strings if s not in memory]
    started=time.time();print(lang,device,'pending',len(pending),flush=True)
    for offset in range(0,len(pending),48):
        batch=pending[offset:offset+48];segments=[];ranges=[]
        for text in batch:
            parts=chunks(text);ranges.append((len(segments),len(parts)));segments.extend(parts)
        results=engine.translate_batch([encode(s) for s in segments],beam_size=3,max_batch_size=32,max_decoding_length=512,repetition_penalty=1.1)
        decoded=[tokenizer.decode(r.hypotheses[0]).strip() for r in results]
        for original,(a,n) in zip(batch,ranges):
            value=' '.join(decoded[a:a+n]).replace('▁',' ');value=re.sub(r'\s+',' ',value).strip();value=re.sub(r'JFU\s*JI|JFUji|Jfuji|JFuji','JFUJI',value)
            memory[original]=value
        target.write_text(json.dumps(memory,ensure_ascii=False,indent=2),encoding='utf8')
        if offset%480==0:print(lang,offset+len(batch),'/',len(pending),'seconds',round(time.time()-started),flush=True)
    print(lang,'complete',round(time.time()-started),'seconds',flush=True)
    del engine
