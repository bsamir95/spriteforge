"""Freeze existing licensed native crops + author-owned scene holdout.
No model inference. Supplement only visually reviewed snow/paper negatives.
Masks use existing categorical annotation colors; unknown remains transparent."""
from pathlib import Path
import json,hashlib
import numpy as np
from PIL import Image
ROOT=Path('sample/pro-reference-intelligence-g/material')
ROOT.mkdir(parents=True,exist_ok=True)
COLORS=np.array([[184,122,66],[125,145,166],[75,184,89],[208,105,152],[97,178,216],[232,164,88],[91,94,105]],dtype=np.uint8)
LABELS=['wood','stone','vegetation','cloth','metal','ceramic','out-of-scope']
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def rgba(p):return np.array(Image.open(p).convert('RGBA'))
sources=[
 ('sample/material-learning-quality-pro/manifest.json','validation'),
 ('sample/material-validation-intake-dec25/manifest.json','validation'),
 ('sample/material-learning-quality-pro/diagnostics/manifest.json','validation'),
 ('sample/material-test-intake-dec25/manifest.json','test'),
 (str(ROOT/'scene-holdout/manifest.json'),'test'),
]
supplement={
 'pixel-boy-snow-terracotta-pot': ([(231,244,255),(137,196,203)],'Visually reviewed snow under pot; not ceramic. No black outline.'),
 'alexs-assets-blue-scroll-ribbon': ([(217,160,102),(238,195,154)],'Reviewed unrolled parchment is out of six material classes; ribbon remains cloth. No rolled-end ambiguity.'),
 'alexs-assets-red-scroll-ribbon': ([(217,160,102),(238,195,154)],'Same exact parchment motif, same family; no black outlines.'),
}
rows=[];src=[]
for path,split in sources:
 d=json.loads(Path(path).read_text());src.append({'path':path,'sha256':sha(path),'split':split,'domains':d.get('domains',{})})
 for e in d['examples']:
  if 'diagnostics' in path:
   if e['id']!='idylwild-pickaxe':continue
   e={**e,'split':'validation','authorDomain':'idylwild-calibration','family':'idylwild/pickaxe-exposed-guided-diagnostic'}
  if e['split']!=split:continue
  assert sha(e['image'])==e['pngSha256'] and sha(e['reviewMask'])==e['maskSha256']
  im,mask=rgba(e['image']),rgba(e['reviewMask'])
  assert im.shape==mask.shape
  assert np.all((mask[:,:,3]==0)|(im[:,:,3]==255))
  out=dict(e)
  if e['id'] in supplement:
   tones,note=supplement[e['id']]
   sel=np.any(np.all(im[:,:,:3,None]==np.array(tones,dtype=np.uint8).T,axis=2),axis=2)&(im[:,:,3]==255)&(mask[:,:,3]==0)
   assert np.count_nonzero(sel)>0
   mask[sel]=[*COLORS[6],255]
   p=ROOT/(e['id']+'-reviewed-negative-mask.png');Image.fromarray(mask).save(p)
   out.update(reviewMask=str(p),maskSha256=sha(p),supplementalKnownUnsupported={'pixels':int(sel.sum()),'rgb':tones,'note':note,'baseMaskSha256':e['maskSha256']})
  counts={name:int(np.count_nonzero((mask[:,:,3]==255)&np.all(mask[:,:,:3]==color,axis=2))) for name,color in zip(LABELS,COLORS)}
  assert sum(counts.values())==np.count_nonzero(mask[:,:,3]==255)
  out.update(counts=counts,unassessedOpaque=int(np.count_nonzero((im[:,:,3]==255)&(mask[:,:,3]==0))))
  rows.append(out)
assert not set(e['authorDomain'] for e in rows if e['split']=='validation') & set(e['authorDomain'] for e in rows if e['split']=='test')
assert not set(e['family'] for e in rows if e['split']=='validation') & set(e['family'] for e in rows if e['split']=='test')
manifest={'schema':'spriteforge-guided-material-research-g','policy':'No trained model. Validate threshold on prior validation, previously unused Pixel-boy intake and already exposed Idylwild mixed diagnostic (calibration only; not a new holdout). Test previously unscored but curator-visible Alex intake plus internal authored scene; no blind human acceptance. Test masks only supply fixed simulated user marks and metrics after selection; no fitting.','labels':LABELS,'colors':COLORS.tolist(),'sources':src,'examples':rows}
(ROOT/'frozen-inputs.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
print([(split,len([e for e in rows if e['split']==split])) for split in ['validation','test']])
print('manifest sha256',sha(ROOT/'frozen-inputs.json'))
