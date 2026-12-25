from PIL import Image,ImageDraw
from pathlib import Path
from collections import Counter,defaultdict
import hashlib,json,sys,math
d=Path(__file__).resolve().parent
sha=lambda b:hashlib.sha256(b).hexdigest()
file_sha=lambda p:sha(p.read_bytes())
data={
 'crumpaloo':{'author':'Crumpaloo','page':'https://crumpaloo.itch.io/gagw','file':'crumpaloo-RPG-V1.0.png','originalListedName':'RPG V1.0.png','license':'CC0-1.0','licenseURL':'https://creativecommons.org/publicdomain/zero/1.0/','licenseEvidence':'Creator page CC0 link and CC0 metadata; creator explicitly indicates no generative AI used.','expectedSHA':'ef4f65f3971fa32dcb0c77ce53917e5da986e998ec8474f33b2dbbbf0eff6a51','scale':1},
 'wonki':{'author':'Wonki Son','page':'https://wonki-son.itch.io/free-top-down-rocks-packs','file':'wonki-gray.png','originalListedName':'gray.png','license':'CC0-1.0','licenseURL':'https://creativecommons.org/publicdomain/zero/1.0/','licenseEvidence':'Creator page says Complete CC0; creator metadata says no generative AI. Native raster has partial-alpha and color artefacts, quarantined from training.','expectedSHA':'d0ea10d7e43c3b9f09eb1d85bcd7f8894b818399378253585b23b2c7f0c4c7e6','scale':4},
 'newc42':{'author':'Newc42','page':'https://newc-42.itch.io/medieval-fantasy-16-x-16-pixel-art-items','file':'newc42-items.png','originalListedName':'Normal .png file','license':'CC0-1.0','licenseURL':'https://creativecommons.org/publicdomain/zero/1.0/','licenseEvidence':'Creator page directly links CC0; CC0 metadata and no generative AI. Creator identifies palette Nanner Pancakes.','expectedSHA':'269011c5cb34402db964c1e58ea3088e15cac9520b9973a9ee26762ce424c509','scale':1}}
imgs={}
for author,src in data.items():
 p=d/'originals'/src['file']; assert file_sha(p)==src['expectedSHA'];im=Image.open(p).convert('RGBA');src.update({'bytes':p.stat().st_size,'originalWH':im.size,'partialAlphaOriginal':sum(0<a<255 for *_,a in im.get_flattened_data())})
 scale=src['scale'];native=im.resize((im.width//scale,im.height//scale),Image.Resampling.NEAREST)
 def normalized(i):return [v if v[3] else (0,0,0,0)for v in i.get_flattened_data()]
 diff=sum(a!=b for a,b in zip(normalized(im),normalized(native.resize(im.size,Image.Resampling.NEAREST))))
 assert diff==0;src.update({'exactRecoveryDifferentPixels':diff,'nativeWH':native.size,'partialAlphaNative':sum(0<a<255 for *_,a in native.get_flattened_data())});imgs[author]=native
# Reviewed rectangles refer to actual source 1x, not inferred global RGB labels.
# For human-made icons each region excludes uncertain contour/face/handle/accessory pixels.
# Wonki retains only clear fully opaque eroded internal stone, and remains quarantine.
specs=[
 ('crumpaloo','wizard-hat','cloth',(226,51,243,68),[(1,2),(15,2),(15,15),(1,15)],[(182,138,209),(224,192,230),(105,77,163)],'Purple pointed wizard hat cloth body; white trim and black outline remain unknown.'),
 ('crumpaloo','metal-ingot','metal',(105,103,122,120),[(1,7),(14,7),(14,12),(1,12)],[(101,114,103),(132,166,149),(255,255,255),(80,87,79)],'Rectangular metal inventory bar, opaque central faces only.'),
 ('crumpaloo','helmet-shell','metal',(192,0,209,17),[(3,3),(13,3),(13,13),(3,13)],[(80,87,79),(132,166,149),(101,114,103),(255,255,255),(157,200,187)],'Hard knight helmet shell; black outline and dark face aperture unknown.'),
 ('newc42','short-sword-blade','metal',(16,0,32,16),[(8,6),(10,8),(8,11),(5,11),(5,9)],[(195,167,156),(156,128,126),(93,69,80)],'Only visible blade, not guard or grip/hilt.'),
 ('newc42','axe-blade','metal',(128,0,144,16),[(6,0),(11,1),(9,4),(10,6),(5,6),(3,5),(3,3)],[(195,167,156),(156,128,126),(93,69,80)],'Left cutting head only; handle and other overlapping shape unknown.'),
 ('wonki','round-rock','stone',(0,0,32,32),[(6,10),(26,10),(26,23),(22,27),(10,27),(5,22)],None,'Central exposed round rock material; external noise, highlight, vegetation and partially transparent pixels unknown.'),
 ('wonki','fractured-rock','stone',(32,32,64,64),[(6,7),(23,7),(26,13),(25,24),(20,27),(9,25),(5,19)],None,'Central fractured rock native core, perimeter unknown.'),
 ('wonki','flat-rock','stone',(128,64,160,96),[(7,5),(24,6),(28,15),(25,22),(17,25),(5,19)],None,'Flat rock planar central faceted material, perimeter unknown.'),
 ('wonki','small-rock','stone',(160,64,192,96),[(7,10),(24,10),(25,18),(20,23),(12,23),(6,18)],None,'Small separate stone core, perimeter unknown.'),
]
# Explicit palette classes only within manually selected local region; not a segmenter.
mask_colors={'metal':(180,190,215),'cloth':(160,90,210),'stone':(90,145,190)}
examples=[]
old_manifest=d.parent/'material-learning-quality-pro'/'manifest.json'
old=json.loads(old_manifest.read_text());assert not set(data)&set(old['domains'])
previous_raw={e['rgbaSha256'] for e in old['examples']}
for author,name,mat,box,poly,colors,note in specs:
 im=imgs[author].crop(box);reg=Image.new('1',im.size);ImageDraw.Draw(reg).polygon(poly,fill=1);mask=Image.new('RGBA',im.size,(0,0,0,0));n=0
 for y in range(im.height):
  for x in range(im.width):
   *rgb,a=im.getpixel((x,y))
   if not reg.getpixel((x,y))or a!=255:continue
   if colors is not None and tuple(rgb)not in colors:continue
   if author=='wonki':
    # Erosion only as conservative inclusion, not editing source. Exclude near-white highlight and colored fringe.
    if not (0<x<im.width-1 and 0<y<im.height-1):continue
    if not all(im.getpixel((x+dx,y+dy))[3]==255 for dx,dy in [(1,0),(-1,0),(0,1),(0,-1)]):continue
    if max(rgb)-min(rgb)>100 or (min(rgb)>190):continue
   mask.putpixel((x,y),(*mask_colors[mat],255));n+=1
 assert n>0
 opaque=sum(a==255 for *_,a in im.get_flattened_data());partial=sum(0<a<255 for *_,a in im.get_flattened_data());assert n<=opaque
 i=f'{author}-{name}';p=d/'examples'/f'{i}.png';q=d/'masks'/f'{i}.png';im.save(p);mask.save(q)
 assert sha(im.tobytes()) not in previous_raw
 item={'id':i,'authorDomain':author,'family':author+'/'+('rock-original-sheet-family' if author=='wonki' else name),'source':data[author]['file'],'sourceBoxXYXY':box,'material':mat,'nativeWidth':im.width,'nativeHeight':im.height,'labeledOpaque':n,'unknownOpaque':opaque-n,'partialAlphaUnknown':partial,'unknownPolicy':'unlabeled and all partial alpha excluded, never counted as correctly labeled','maskMethod':'manual polygon and local reviewed colors' if colors else 'manual polygon with opaque interior and conservative fringe exclusion','reviewNote':note,'image':str(p.relative_to(d)),'mask':str(q.relative_to(d)),'pngSha256':file_sha(p),'rgbaSha256':sha(im.tobytes()),'maskSha256':file_sha(q),'split':'unassigned-quarantine' if author=='wonki' else 'train-candidate-only-unpromoted'}
 examples.append(item)
assert len({r['rgbaSha256']for r in examples})==len(examples)
board=Image.new('RGB',(9*128,2*160),'#bab8ab');draw=ImageDraw.Draw(board)
for i,r in enumerate(examples):
 x=i*128;im=Image.open(d/r['image']);mask=Image.open(d/r['mask']);scale=3 if im.width==32 else 5
 for k,q in enumerate([im,mask]):
  q=q.resize((q.width*scale,q.height*scale),Image.Resampling.NEAREST);board.paste(q,(x+5,k*160+32),q)
 draw.text((x+5,3),r['authorDomain']+' '+r['material'],fill='black');draw.text((x+5,17),str(r['labeledOpaque'])+' px',fill='black')
board.save(d/'review-4x-ish.png')
stats=defaultdict(Counter)
for r in examples:stats[r['authorDomain']][r['material']]+=r['labeledOpaque'];stats[r['authorDomain']]['unknownOpaque']+=r['unknownOpaque'];stats[r['authorDomain']]['partialAlphaUnknown']+=r['partialAlphaUnknown']
report={'policy':'New CC0 source intake, reviewed candidate native regions. No model fitting, reward, blind test promotion or production deployment. Previous 7 author domains excluded, exact RGBA duplicate check vs old 68 only; near-duplicate/independent second review remains pending. Wonki authored as CC0 no gen AI but partial alpha and edge artifacts quarantine. No ceramic label yet. No 8.5 art score implied.','retrievalDate':'2026-12-25','sources':data,'examples':examples,'materialPixelCountsByAuthor':{k:dict(v)for k,v in stats.items()},'trainingGate':'FAIL: no fresh independent validation/test authors, ceramic absent, stone quarantine, insufficient cross-author class balance; do not train or reward'}
(d/'manifest.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({'sources':{k:(v['originalWH'],v['nativeWH'],v['partialAlphaNative'])for k,v in data.items()},'samples':len(examples),'stats':{k:dict(v)for k,v in stats.items()},'manifestSHA':file_sha(d/'manifest.json')}))
