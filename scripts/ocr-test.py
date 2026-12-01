from rapidocr_onnxruntime import RapidOCR
import json,time
from pathlib import Path
m=json.loads(Path('reference/assets.json').read_text(encoding='utf8'))
ocr=RapidOCR(intra_op_num_threads=2,inter_op_num_threads=1)
u=next(u for u in m if 'cishanB' in u);t=time.time();r,_=ocr(str(Path('public')/m[u]));print(time.time()-t);print([x[1] for x in r] if r else [])
