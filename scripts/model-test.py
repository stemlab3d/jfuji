import ctranslate2,sentencepiece,time
from pathlib import Path
p=next(Path('reference/models').glob('*zh*'));print(p)
t=ctranslate2.Translator(str(p/'model'),device='cpu',compute_type='int8',inter_threads=2,intra_threads=4)
s=sentencepiece.SentencePieceProcessor(model_file=str(p/'sentencepiece.model'))
x=['住富电梯科技有限公司始创于2010年，是一家集研发、设计、生产、销售及安装、售后服务于一体的大型专业电梯制造企业。','采用先进的节能技术，可实现约40%的节能效果。']*10
start=time.time();r=t.translate_batch([s.encode(a,out_type=str) for a in x],beam_size=2,max_batch_size=32)
print([s.decode(a.hypotheses[0]) for a in r[:2]],time.time()-start)
