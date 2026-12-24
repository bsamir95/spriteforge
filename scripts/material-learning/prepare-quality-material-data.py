"""Freeze visually reviewed native asset examples. No model predictions are used.
All author domains have one train/validation/test role; diagnostic IDs excluded.
"""
import argparse, hashlib, importlib.util, json, zipfile
from pathlib import Path
import cv2, numpy as np
HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('review_mask',HERE/'review-mask.py');review=importlib.util.module_from_spec(spec);spec.loader.exec_module(review)
LABELS=list(review.LABELS)
ROOT=Path('sample/material-learning-quality-pro');BASE=ROOT/'originals'
sha=lambda b:hashlib.sha256(b).hexdigest()
DOMAINS={
 'idylwild':dict(author='Idylwild',split='train',license='CC0-1.0',licenseUrl='https://creativecommons.org/publicdomain/zero/1.0/',pages=['https://opengameart.org/content/idylwilds-inventory','https://opengameart.org/content/idylwilds-armory']),
 'zwonky':dict(author='zwonky',split='train',license='CC0-1.0',licenseUrl='https://creativecommons.org/publicdomain/zero/1.0/',pages=['https://opengameart.org/content/various-containers']),
 'wareya':dict(author='wareya',split='validation',license='CC0-1.0',licenseUrl='https://creativecommons.org/publicdomain/zero/1.0/',pages=['https://opengameart.org/content/versatile-255-tile-pixel-art-pack']),
 'clodo':dict(author='Clodo',split='test',license='CC-BY-4.0',licenseUrl='https://creativecommons.org/licenses/by/4.0/',pages=['https://opengameart.org/content/free-ceramic-jars']),
 'netty':dict(author='NettySvit',split='test',license='CC0-1.0',licenseUrl='https://creativecommons.org/publicdomain/zero/1.0/',pages=['https://opengameart.org/content/mushroom-village-tileset']),
 'stealthix':dict(author='stealthix',split='test',license='CC0-1.0',licenseUrl='https://creativecommons.org/publicdomain/zero/1.0/',pages=['https://opengameart.org/content/16x16-rpg-icon-pack']),
 'pixelandbeans':dict(author='Pixelandbeans',split='test',license='CC-BY-4.0',licenseUrl='https://creativecommons.org/licenses/by/4.0/',pages=['https://opengameart.org/content/cottage-core-bedroom-furniture-set'])
}
FILES={
 'idylwild-inventory.zip':('idylwild','idylwilds_inventory.zip','ecf73c5d795eb94e409dc361fad51c78b5c640fe44eb44b13e55e572eecca5de'),
 'idylwild-armory.zip':('idylwild','idylwilds_armory.zip','738c7559fa82f23c4cd3de8b98f4431c2a16db8a33e869c04cd3013b6ec7d2db'),
 'zwonky-pottery.png':('zwonky','pottery.png','43e2abb869a41a3358a6a8ee37f1480b52b6a1e33a09f749a0ece878cfba55bb'),
 'zwonky-cauldron.png':('zwonky','cauldron_3.png','c0b7e313b6d5a8ee64cd021da17f0271910996f7f73ac1799d13f1e4f794c394'),
 'zwonky-boxes.png':('zwonky','barrels-and-boxes_1.png','ee02bbb83b6957b94992ad02e51a43a7745f73b005dcf8539690cea10584dd38'),
 'wareya-tiles.png':('wareya','ufeff_tiles_v2.png','2bf4bde7d57bcda8607c0f5c2e02979d7d9d9e5eec4ccc73e8126b3e1cd934b6'),
 'clodo-brown.png':('clodo','pint_brown.png','81dd4e9e7b6adf2ee8e5fddbadf7c46382bb3d900d6eee96e7c2b45f4a4f2c99'),
 'clodo-blue.png':('clodo','pint_blue.png','7151c6aec683d226c287140885e711f636316a318cc15cdc46fd7a8a88d72df1'),
 'netty-mushroomvillage.png':('netty','mushroomvillage_16px_all.png','d61182a6d60e4a88ee205c56e3de66d1b40258666213cb0182204b5cb89ca3b7'),
 'stealthix-icons.png':('stealthix','tileset_icons.png','86001cffdfc1ab2e4f9f83e08a15fc85829fbe51ae2a9c8c8c802b3f37d97342'),
 'pixelandbeans-cottage.png':('pixelandbeans','cottage_core.png','32aa48e7d7b8e74093a9b5876c08de05413c4c081c81dfe599089d6322726107')
}
# Exact original source bytes (hash-bound above). Each explicit reviewed rectangle
# is relative to that crop, with x1,y1 exclusive x2,y2. Pure object regions erode
# the opaque silhouette 1px (uncertain outline retained). This is a conservative
# pixel annotation protocol, not machine classification.
ROWS=[]
def pure(file,member,crop,id,family,material,note):
 ROWS.append(dict(file=file,member=member,cropXYWH=crop,id=id,family=family,
                 annotations=[dict(material=material,regions=None,method='opaque-interior')],reviewNote=note))
def regional(file,member,crop,id,family,ann,note):
 ROWS.append(dict(file=file,member=member,cropXYWH=crop,id=id,family=family,
                 annotations=[dict(material=m,regions=rs,method='reviewed-rectangles') for m,rs in ann],reviewNote=note))
I='idylwild-inventory.zip'
# Named inventory classes from published hand-pixeled pack. Exclude mug/plate/inkpot
# (material not specified), mixed ores, thin rope/string and diagnostic pickaxe.
for obj,fam,mat in [
 ('board','wood-plank','wood'),('log','log','wood'),('stick','twig','wood'),
 ('grass','grass','vegetation'),('herb','leafy-herb','vegetation'),('wheat','wheat','vegetation'),
 ('cloth','folded-fabric','cloth'),('silk','folded-fabric','cloth'),
 ('chain','metal-chain','metal'),('iron_ingot','ingot','metal'),('copper_ingot','ingot','metal'),
 ('gold_key','key','metal'),('urn','urn','ceramic'),('leather','leather','out-of-scope'),('rawhide','leather','out-of-scope'),
 ('bone','bone','out-of-scope'),('apple','food','out-of-scope'),('bread','food','out-of-scope'),('mushroom','fungus','out-of-scope')]:
 pure(I,obj+'.png',None,'idylwild-'+obj,fam,mat,'Author-named object; visually confirmed homogeneous material/body. Conservative opaque interior, outline excluded.')
A='idylwild-armory.zip'
for obj,fam,mat in [
 ('cloth_robe','robe','cloth'),('cloth_hood','hood','cloth'),('cloth_pants','pants','cloth'),('cloth_gloves','gloves','cloth'),
 ('cloak','cloak','cloth'),('tattered_shirt','shirt','cloth'),('chainmail_coif','chainmail','metal'),
 ('platemail_helmet','plate-helmet','metal'),('platemail','plate-armor','metal'),('copper_ring','ring','metal'),
 ('leather_gloves','leather-gloves','out-of-scope'),('leather_pants','leather-pants','out-of-scope')]:
 pure(A,obj+'.png',None,'idylwild-'+obj,fam,mat,'Armory author explicitly distinguishes cloth, metal chain/plate and leather sets. Visible opaque interior only.')
# Zwonky labels from source filenames and author description. Do not count
# colour variants of identical pots as independent families.
for k,x in enumerate([0,32]):
 pure('zwonky-pottery.png',None,[x,0,16,16],f'zwonky-pot-{k}','rounded-pot','ceramic','Author labels pottery sheet; whole rounded vessel interior (colour variants same family).')
pure('zwonky-pottery.png',None,[0,32,16,16],'zwonky-teapot','teapot','ceramic','Author names teapot; visible pottery body, outline left unknown.')
pure('zwonky-cauldron.png',None,[0,0,16,16],'zwonky-cauldron','cauldron','metal','Author named cauldron; gray metal vessel interior, outline and tiny handles excluded.')
for k,x in enumerate([16,32,48]):
 pure('zwonky-boxes.png',None,[x,0,16,16],f'zwonky-crate-{k}','wood-crate','wood','Author named crates; visible plank interior; variants kept same family.')
regional('zwonky-boxes.png',None,[0,0,16,16],'zwonky-barrel','barrel',[('wood',[[4,3,11,5],[4,8,11,11],[5,13,11,15]])],
 'Wooden stave regions reviewed in barrel, metal bands and common outline withheld.')
# Independent validation domain, not a source of the diagnostic pair.
W='wareya-tiles.png'
regional(W,None,[208,0,16,16],'wareya-bed','bed',[('cloth',[[0,6,12,11]])],'Visible textile blanket/pillow region; wooden frame and boundaries left unknown.')
pure(W,None,[32,192,16,16],'wareya-carpet','carpet','cloth','Author describes carpets; whole patterned textile interior.')
pure(W,None,[160,0,16,16],'wareya-armor','armor','metal','Visually metallic plate cuirass, limb outlines excluded.')
regional(W,None,[224,48,16,16],'wareya-chest','chest',[('wood',[[3,6,13,10]])],'Chest plank panels only, clasp and outer edge omitted.')
regional(W,None,[208,32,16,16],'wareya-door','door',[('wood',[[2,1,11,14]])],'Wooden paneled door, knob omitted.')
pure(W,None,[96,192,16,16],'wareya-rock','rock','stone','Distinct stone boulder interior.')
pure(W,None,[224,0,16,16],'wareya-leaves','leaf','vegetation','Green leaf clump interior.')
pure(W,None,[64,176,16,16],'wareya-water','water','out-of-scope','Blue water surface, outside six materials.')
# Clodo explicit named ceramic jar source, new blind author and distinct
# whole-object silhouettes. Original source pixel scale retained (no resample).
for file,rect,id,fam in [
 ('clodo-brown.png',[24,26,38,37],'rounded-vase','rounded-vase'),
 ('clodo-blue.png',[150,12,32,51],'narrow-neck','narrow-neck'),
 ('clodo-brown.png',[410,12,46,51],'flare-foot-vase','flare-foot'),
 ('clodo-blue.png',[913,209,60,46],'double-handle-jar','double-handle'),
 ('clodo-brown.png',[272,409,63,38],'wide-amphora','wide-amphora'),
 ('clodo-blue.png',[661,438,52,9],'plate','plate'),
 ('clodo-brown.png',[399,593,64,46],'squat-pot','squat-pot')]:
 pure(file,None,rect,'clodo-'+id,fam,'ceramic','Author explicitly labels ceramic jars; original isolated intact silhouette, no broken/webbed variant, opaque interior only.')
# Netty potted and empty same family omitted (diagnostic-only). Other distinct
# environment assets, including foliage, trunk, stone and wooden props.
N='netty-mushroomvillage.png'
regional(N,None,[128,128,16,32],'netty-tree-small','tree',[('vegetation',[[1,1,15,24]]),('wood',[[5,27,11,31]])],
 'Small tree crown and visible trunk surface only; fringe and shadow uncertain.')
pure(N,None,[16,160,16,16],'netty-stone-path','stone-path','stone','Visually stone paving tile interior.')
pure(N,None,[160,64,16,16],'netty-rock-wall','rock-wall','stone','Visually separate rock wall tile interior.')
regional(N,None,[160,224,16,16],'netty-barrel','barrel',[('wood',[[4,2,12,5],[4,8,12,11],[4,12,12,14]])],
 'Barrel wooden top and stave body, pale bands excluded where possible; ambiguous border not labeled.')
# Separate artist compact RPG icons. Known metallic key/ingot, symbol and
# potion outside scope. No model-derived semantic label.
S='stealthix-icons.png'
pure(S,None,[32,16,16,16],'stealthix-key','key','metal','Visually silver key interior.')
pure(S,None,[0,0,16,16],'stealthix-ingot','ingot','metal','Visually metal ingot broad interior.')
regional(S,None,[16,48,16,16],'stealthix-blade','blade',[('metal',[[5,1,15,10]])],'Metal blade only; ambiguous grip omitted.')
pure(S,None,[16,16,16,16],'stealthix-potion','potion','out-of-scope','Glass-like potion bottle outside material taxonomy, opaque interior only.')
pure(S,None,[16,0,16,16],'stealthix-heart','symbol','out-of-scope','Game UI heart symbol is out-of-scope.')
# Pixelandbeans author names rug, wooden stool, brass duck and bed.
P='pixelandbeans-cottage.png'
pure(P,None,[241,4,74,59],'pixelandbeans-rug','rug','cloth','Author names soft fabric rug; patterned textile interior only.')
pure(P,None,[158,35,19,23],'pixelandbeans-stool','stool','wood','Author explicitly names wooden stool, interior only.')
pure(P,None,[207,18,18,12],'pixelandbeans-duck','brass-duck','metal','Author explicitly names brass duck, visible metal interior.')
regional(P,None,[0,5,53,58],'pixelandbeans-bed','bed',[('cloth',[[8,14,46,33]])],
 'Pillows/blanket in visually reviewed center rectangle. Frame material uncertain, intentionally unlabelled.')
regional(P,None,[190,31,36,30],'pixelandbeans-dresser','dresser',[('wood',[[4,3,32,9],[4,13,15,17],[20,13,32,17]])],
 'Painted drawer wood panels, handle hardware and surrounding shade withheld.')

# Per-image visual review corrections before freezing. Background is opaque
# gray in the zwonky original atlas: exclude it explicitly, do not alter source.
# Remove visibly mixed material examples instead of guessing their whole mask.
for r in ROWS:
    id=r['id']
    if id.startswith('idylwild-'):
        r['excludeRgb']=['000000']
    if id=='idylwild-log':
        r['excludeRgb']+=['1f3a02','6e953b'];r['reviewNote']+=' Green sprouts excluded.'
    if id=='idylwild-cloth_robe':
        r['annotations'][0]['regions']=[[8,18,24,30]]
        r['reviewNote']+=' The belt/clasp and upper trim are withheld; only lower cloth skirt.'
    if id.startswith('zwonky-'):
        r['backgroundRgb']=['5a5268'];r['excludeRgb']=['000000','110c07']
        r['reviewNote']+=' Opaque gray atlas background and black/common dark outline omitted.'
    if id=='zwonky-barrel':
        r['annotations'][0]['includeRgb']=['a46422','493c2b']
    if id=='netty-barrel':
        r['annotations'][0]['includeRgb']=['5e3a4c','48364d','685762','c69090']
        r['reviewNote']+=' Pale bands/hardware and common outline excluded by visually checked swatches.'
    if id=='stealthix-key':
        r['annotations'][0]['method']='opaque-confirmed-thin-material'
        r['reviewNote']+=' The whole visibly silver, very thin key is labeled; transparent background stays unknown.'
def rgba(raw):
 im=cv2.imdecode(np.frombuffer(raw,np.uint8),cv2.IMREAD_UNCHANGED)
 assert im is not None and im.dtype==np.uint8 and im.ndim==3 and im.shape[2]==4
 return cv2.cvtColor(im,cv2.COLOR_BGRA2RGBA)
def main():
 p=argparse.ArgumentParser();p.add_argument('out',type=Path,nargs='?',default=ROOT);args=p.parse_args();out=args.out
 examples=out/'examples';masks=out/'review-masks'
 examples.mkdir(parents=True,exist_ok=False);masks.mkdir(parents=True,exist_ok=False)
 fileMeta={};records=[];seen=set()
 for f,(source,download,expected) in FILES.items():
  raw=(BASE/f).read_bytes();assert sha(raw)==expected,(f,sha(raw),expected)
  fileMeta[f]=dict(source=source,path=str(BASE/f),downloadUrl='https://opengameart.org/sites/default/files/'+download,sha256=expected)
 for r in ROWS:
  f=r['file'];domain=FILES[f][0];raw=(BASE/f).read_bytes()
  if r['member'] is not None:
   with zipfile.ZipFile(BASE/f) as z:raw=z.read(r['member'])
  im=rgba(raw)
  if r['cropXYWH'] is not None:
   x,y,w,h=r['cropXYWH'];assert x>=0 and y>=0 and x+w<=im.shape[1] and y+h<=im.shape[0];im=im[y:y+h,x:x+w].copy()
  h,w=im.shape[:2];assert 1<=w<=128 and 1<=h<=128
  assert sha(im.tobytes()) not in seen, r['id'];seen.add(sha(im.tobytes()))
  opaque=im[...,3]==255
  # Exclude the uncertain outermost object edge and reviewed atlas background.
  packed=(im[...,0].astype(np.uint32)<<16)|(im[...,1].astype(np.uint32)<<8)|im[...,2].astype(np.uint32)
  foreground=opaque&~np.isin(packed,[int(s,16) for s in r.get('backgroundRgb',[])])
  safe=cv2.erode(foreground.astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_CROSS,(3,3)),borderType=cv2.BORDER_CONSTANT,borderValue=0)>0
  allowed=~np.isin(packed,[int(s,16) for s in r.get('excludeRgb',[])])
  lbl=np.full((h,w),255,np.uint8)
  for a in r['annotations']:
   if a['regions'] is None:sel=(foreground if a['method']=='opaque-confirmed-thin-material' else safe).copy()
   else:
    sel=np.zeros((h,w),bool)
    for x1,y1,x2,y2 in a['regions']:
     assert 0<=x1<x2<=w and 0<=y1<y2<=h,(r['id'],a['regions'],w,h)
     sel[y1:y2,x1:x2]=True
    sel &= safe
   sel &= allowed
   if 'includeRgb' in a:sel &= np.isin(packed,[int(s,16) for s in a['includeRgb']])
   assert not np.any(sel&(lbl<7))
   lbl[sel]=LABELS.index(a['material'])
  assert np.any(lbl<7),r['id']
  image=examples/(r['id']+'.png');mask=masks/(r['id']+'.png')
  assert cv2.imwrite(str(image),cv2.cvtColor(im,cv2.COLOR_RGBA2BGRA))
  review.export_mask(mask,lbl);assert np.array_equal(review.import_mask(mask,im),lbl)
  records.append({**r,'authorDomain':domain,'split':DOMAINS[domain]['split'],'family':domain+'/'+r['family'],
   'sourceMemberSha256':sha(raw),'image':str(ROOT/'examples'/image.name),'reviewMask':str(ROOT/'review-masks'/mask.name),
   'pngSha256':sha(image.read_bytes()),'rgbaSha256':sha(im.tobytes()),'maskSha256':sha(mask.read_bytes()),
   'labelsSha256':sha(lbl.tobytes()),'counts':{c:int((lbl==k).sum()) for k,c in enumerate(LABELS)},
   'unassessedOpaque':int((opaque&(lbl==255)).sum()),'width':w,'height':h})
 manifest={'version':1,'policy':'Visually reviewed artist-named object parts / authored semantic descriptions; opaque native interior and reviewed regions only; unknown stays transparent. Source domain is indivisible. No AI labels, no recolor split leakage, two diagnostic-only images and their related families excluded.','labels':LABELS,'domains':DOMAINS,'files':fileMeta,'examples':records}
 (out/'manifest.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
 for s in ('train','validation','test'):
  rows=[r for r in records if r['split']==s]
  print(s,len(rows),'images',len(set(r['family'] for r in rows)),'families',{c:sum(r['counts'][c] for r in rows) for c in LABELS})
if __name__=='__main__':main()
