from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
import json,time,re,os
OCR=None
def init():
 global OCR
 from rapidocr_onnxruntime import RapidOCR
 OCR=RapidOCR(intra_op_num_threads=2,inter_op_num_threads=1,use_cls=False)
def recognize(p):
 out=Path('reference/ocr')/(p.stem+'.json')
 if out.exists():return
 try:
  result,_=OCR(str(p));rows=[{'box':x[0],'text':x[1],'confidence':float(x[2])} for x in result or [] if x[2]>.65]
  out.write_text(json.dumps(rows,ensure_ascii=False),encoding='utf8')
 except Exception as e:out.write_text(json.dumps({'error':str(e)}),encoding='utf8')
if __name__=='__main__':
 Path('reference/ocr').mkdir(exist_ok=True)
 with ProcessPoolExecutor(max_workers=10,initializer=init) as pool:
  idle=0
  while idle<6:
   todo=[p for p in Path('reference/article-images').glob('*') if not (Path('reference/ocr')/(p.stem+'.json')).exists() and p.stat().st_size>100]
   if todo:
    for i,_ in enumerate(pool.map(recognize,todo)):
     if i%50==0:print('OCR',i,'/',len(todo),flush=True)
    idle=0
   else:idle+=1;time.sleep(10)
 print('OCR complete',flush=True)
