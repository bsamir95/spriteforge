from zipfile import ZipFile
from PIL import Image,ImageDraw
from pathlib import Path
import io,hashlib,json,sys
d=Path(__file__).resolve().parent;prefix=Path(sys.argv[1])if len(sys.argv)>1 else d
sha=lambda b:hashlib.sha256(b).hexdigest()
file='0x72_16x16DungeonTileset.v5.zip';p=d/'originals'/file;hash_=sha(p.read_bytes());assert hash_=='4749333cf50b35c025d889bc9ae63e61b101c5f1d226ce742bdc6106a01cf984'
z=ZipFile(p);labels=['wood','stone','vegetation','cloth','metal','ceramic','out-of-scope'];colors=[(184,122,66),(125,145,166),(75,184,89),(208,105,152),(97,178,216),(232,164,88),(91,94,105)];page='https://0x72.itch.io/16x16-dungeon-tileset'
m={'version':1,'policy':'Independent CC0 native source train-only candidate, not trained or promoted; exact ZIP member, unknown transparent masks, visually reviewed local regions.','labels':labels,'domains':{'0x72':{'author':'0x72 / Robert','split':'train','license':'CC0-1.0','licenseUrl':'https://creativecommons.org/publicdomain/zero/1.0/','pages':[page]}},'files':{file:{'source':'0x72','path':str(prefix/'originals'/file),'downloadUrl':page,'sha256':hash_,'retrieval':'Exact original listed ZIP downloaded through official free download UI; no transient signed URL retained.'}},'examples':[]}
specs=[
 ('column_wall.png','column-wall','stone',(3,11,12,35),[(82,58,66),(66,40,53),(75,50,61),(71,46,58)],'Carved column face only, not background/outline or shaft base.'),
 ('wall_gargoyle_blue_1.png','gargoyle-carving','stone',(3,0,12,12),[(82,58,66),(48,29,39),(66,40,53)],'Central carved architectural gargoyle stone body; water and dark holes excluded.'),
 ('wall_flag_red.png','flag-red','cloth',(4,2,11,12),[(135,64,64),(122,51,51),(86,37,47)],'Hanging red flag cloth only; rod and masonry not labeled.'),
 ('wall_gratings.png','wall-gratings','metal',(3,4,13,10),[(43,99,128),(34,63,77)],'Metal grating bars and frame, not surrounding masonry or dark gaps.')]
board=Image.new('RGB',(4*160,2*264),'#b9b7ae');d2=ImageDraw.Draw(board)
for i,(n,s,mat,rect,rgb,note)in enumerate(specs):
 member=next(x for x in z.namelist()if x.endswith('/items/'+n));raw=z.read(member);im=Image.open(io.BytesIO(raw)).convert('RGBA');assert not any(0<a<255 for *_,a in im.get_flattened_data())
 ident='0x72-'+s;idx=labels.index(mat);mask=Image.new('RGBA',im.size);buf=bytearray([255])*(im.width*im.height);x1,y1,x2,y2=rect
 for y in range(y1,y2+1):
  for x in range(x1,x2+1):
   r,g,b,a=im.getpixel((x,y))
   if a==255 and (r,g,b) in rgb:
    mask.putpixel((x,y),(*colors[idx],255));buf[y*im.width+x]=idx
 cnt={l:buf.count(k)for k,l in enumerate(labels)};nknown=cnt[mat];assert nknown>0
 image_path=d/'examples'/f'{ident}.png';mask_path=d/'masks'/f'{ident}-native-labels.png';im.save(image_path);mask.save(mask_path)
 opaque=sum(a==255 for *_,a in im.get_flattened_data())
 m['examples'].append({'file':file,'member':member,'cropXYWH':None,'id':ident,'family':'0x72/'+s,'annotations':[{'material':mat,'regions':None,'method':'manual-rectangle-plus-local-reviewed-colors'}],'reviewNote':note,'excludeRgb':[],'authorDomain':'0x72','split':'train','sourceMemberSha256':sha(raw),'image':str(prefix/'examples'/image_path.name),'reviewMask':str(prefix/'masks'/mask_path.name),'pngSha256':sha(image_path.read_bytes()),'rgbaSha256':sha(im.tobytes()),'maskSha256':sha(mask_path.read_bytes()),'labelsSha256':sha(buf),'counts':cnt,'unassessedOpaque':opaque-nknown,'width':im.width,'height':im.height})
 d2.text((i*160+4,4),f'{s}: {mat}',fill='black')
 for j,q in enumerate([im,mask]):
  q=q.resize((q.width*5,q.height*5),Image.Resampling.NEAREST);board.paste(q,(i*160+6,j*264+20),q)
board.save(d/'0x72-review.png');(d/'supplemental-native-manifest.json').write_text(json.dumps(m,indent=2)+'\n')
print([(e['id'],sum(e['counts'].values()),e['unassessedOpaque'])for e in m['examples']])
