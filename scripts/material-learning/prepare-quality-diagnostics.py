"""Two manually color/region-reviewed external diagnostics, never ML examples."""
from pathlib import Path
import hashlib, json, zipfile, importlib.util
import cv2, numpy as np
root=Path('sample/material-learning-quality-pro')
base=root/'originals';out=root/'diagnostics'
spec=importlib.util.spec_from_file_location('review_mask',Path(__file__).with_name('review-mask.py'));review=importlib.util.module_from_spec(spec);spec.loader.exec_module(review)
sha=lambda b:hashlib.sha256(b).hexdigest()
def rgba(raw):
 im=cv2.imdecode(np.frombuffer(raw,np.uint8),cv2.IMREAD_UNCHANGED)
 assert im is not None and im.dtype==np.uint8 and im.shape[2]==4
 return cv2.cvtColor(im,cv2.COLOR_BGRA2RGBA)
def colors(im,swatches):
 return np.isin((im[...,0].astype(np.uint32)<<16)|(im[...,1].astype(np.uint32)<<8)|im[...,2].astype(np.uint32),[int(s,16) for s in swatches])
def save(id,image,labels,meta,sourceBytes):
 assert np.all(image[...,3][labels<7]==255)
 path=out/(id+'.png');mask=out/(id+'-mask.png')
 assert not path.exists() and not mask.exists()
 assert cv2.imwrite(str(path),cv2.cvtColor(image,cv2.COLOR_RGBA2BGRA))
 review.export_mask(mask,labels);assert np.array_equal(review.import_mask(mask,image),labels)
 return {**meta,'id':id,'image':str(path),'reviewMask':str(mask),'sourceSha256':sha(sourceBytes),'pngSha256':sha(path.read_bytes()),'maskSha256':sha(mask.read_bytes()),'rgbaSha256':sha(image.tobytes()),'counts':{name:int((labels==k).sum()) for k,name in enumerate(review.LABELS)},'unassessedOpaque':int(((image[...,3]==255)&(labels==255)).sum()),'role':'diagnostic-only-excluded-from-all-ML-splits'}
out.mkdir(parents=True,exist_ok=True)
with zipfile.ZipFile(base/'idylwild-inventory.zip') as z:raw=z.read('iron_pickaxe.png')
im=rgba(raw);labels=np.full(im.shape[:2],255,np.uint8)
labels[(im[...,3]==255)&colors(im,['3d2714','5b3c20','795430'])]=0
labels[(im[...,3]==255)&colors(im,['30323a','505360','727987','9399aa','d7dbed'])]=4
r1=save('idylwild-pickaxe',im,labels,{'author':'Idylwild','license':'CC0-1.0','licensePage':'https://opengameart.org/content/idylwilds-inventory','sourceArchive':str(base/'idylwild-inventory.zip'),'sourceArchiveSha256':sha((base/'idylwild-inventory.zip').read_bytes()),'sourceMember':'iron_pickaxe.png','reviewNote':'Author names iron tool. Visually confirmed brown wooden shaft and gray metal blade; common black outline left unknown.'},raw)
raw=(base/'netty-mushroomvillage.png').read_bytes();im=rgba(raw)[16:48,240:256].copy();labels=np.full(im.shape[:2],255,np.uint8);yy=np.arange(im.shape[0])[:,None]
labels[(im[...,3]==255)&(yy<20)&colors(im,['004855','147a8d','c32a9f','fc48aa','00b4aa','00d8aa','45ffc6'])]=2
labels[(im[...,3]==255)&(yy>=20)&colors(im,['6b3412','9a5f45','e89f89','ffc6c1','ffe8e8'])]=5
r2=save('netty-potted-plant',im,labels,{'author':'NettySvit','license':'CC0-1.0','licensePage':'https://opengameart.org/content/mushroom-village-tileset','sourceFile':str(base/'netty-mushroomvillage.png'),'cropXYWH':[240,16,16,32],'reviewNote':'Visually reviewed green/teal leaves and pink flowers above rim; peach/terracotta vessel surfaces below rim. Soil/interior and mixed rim pixels left unknown.'},raw)
(out/'manifest.json').write_text(json.dumps({'version':1,'labels':list(review.LABELS),'labelColorsRgb':review.COLORS.tolist(),'examples':[r1,r2]},indent=2)+'\n')
print(json.dumps([r1['counts'],r2['counts']]))
