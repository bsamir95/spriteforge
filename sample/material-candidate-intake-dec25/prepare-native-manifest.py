from pathlib import Path
from PIL import Image
import json,hashlib,sys
d=Path(__file__).resolve().parent
prefix=Path(sys.argv[1]) if len(sys.argv)>1 else d
src=json.loads((d/'manifest.json').read_text());labels=['wood','stone','vegetation','cloth','metal','ceramic','out-of-scope']
colors=[(184,122,66),(125,145,166),(75,184,89),(208,105,152),(97,178,216),(232,164,88),(91,94,105)]
sha=lambda b:hashlib.sha256(b).hexdigest()
result={'version':1,'policy':'CC0 candidate intake, train-only source assignment frozen prior to any fit. Unpromoted pending source-balanced acceptance and independent review; do not train when preflight fails. Wonki exact 4x inverse diagnostic excluded from native source-crop manifest.','labels':labels,'domains':{},'files':{},'examples':[]}
for key,s in src['sources'].items():
 if key=='wonki':continue
 result['domains'][key]={'author':s['author'],'split':'train','license':s['license'],'licenseUrl':s['licenseURL'],'pages':[s['page']]}
 result['files'][s['file']]={'source':key,'path':str(prefix/'originals'/s['file']),'downloadUrl':s['page'],'sha256':s['expectedSHA'],'retrieval':'Exact original listed PNG downloaded through official free download UI; no transient signed URL retained.'}
for e in src['examples']:
 if e['authorDomain']=='wonki':continue
 i=e['id'];label=labels.index(e['material']);im=Image.open(d/e['image']).convert('RGBA');source=Image.open(d/'originals'/e['source']).convert('RGBA')
 x,y,x2,y2=e['sourceBoxXYXY'];assert im.tobytes()==source.crop((x,y,x2,y2)).tobytes()
 oldmask=Image.open(d/e['mask']).convert('RGBA');mask=Image.new('RGBA',im.size);buf=bytearray([255])*(im.width*im.height)
 for v,p in enumerate(oldmask.get_flattened_data()):
  if p[3]:
   assert p[3]==255 and im.getpixel((v%im.width,v//im.width))[3]==255
   buf[v]=label;mask.putpixel((v%im.width,v//im.width),(*colors[label],255))
 path=d/'masks'/f'{i}-native-labels.png';mask.save(path)
 opaque=sum(p[3]==255 for p in im.get_flattened_data());n=buf.count(label);counts={k:buf.count(j)for j,k in enumerate(labels)}
 assert n==e['labeledOpaque'];assert opaque-n==e['unknownOpaque'];assert e['partialAlphaUnknown']==0
 result['examples'].append({'file':e['source'],'member':None,'cropXYWH':[x,y,x2-x,y2-y],'id':i,'family':e['family'],'annotations':[{'material':e['material'],'regions':None,'method':'manual-polygon-plus-local-reviewed-colors'}],'reviewNote':e['reviewNote'],'excludeRgb':[],'authorDomain':e['authorDomain'],'split':'train','sourceMemberSha256':src['sources'][e['authorDomain']]['expectedSHA'],'image':str(prefix/e['image']),'reviewMask':str(prefix/'masks'/path.name),'pngSha256':sha((d/e['image']).read_bytes()),'rgbaSha256':sha(im.tobytes()),'maskSha256':sha(path.read_bytes()),'labelsSha256':sha(buf),'counts':counts,'unassessedOpaque':opaque-n,'width':im.width,'height':im.height})
(d/'native-manifest.json').write_text(json.dumps(result,indent=2)+'\n')
print('native verified examples',len(result['examples']),'labels',sum(sum(e['counts'].values())for e in result['examples']))
