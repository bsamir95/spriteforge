"""Independent curator test candidate only; no fitting or model predictions."""
import hashlib
import json
import io
from zipfile import ZipFile
from pathlib import Path
from PIL import Image, ImageDraw

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
sha=lambda b:hashlib.sha256(b).hexdigest()
LABELS=('wood','stone','vegetation','cloth','metal','ceramic','out-of-scope')
COLORS=((184,122,66),(125,145,166),(75,184,89),(208,105,152),(97,178,216),(232,164,88),(91,94,105))
DOMAIN='alexs-assets'
PAGE='https://alexs-assets.itch.io/16x16-rpg-item-pack'
FILE='alex-rpg-item-pack.zip'
# Deliberate reviewer policy: visible metal object bodies and coloured ribbon
# ties only. Grey tablet, pointed hats, ambiguous gloves and other items are not
# labeled because the original artist provided no material metadata.
SPECS=[
 (25,'steel-shield','shield','metal',[(203,219,252),(155,173,183),(132,126,135),(255,255,255)],'Metal shield face, bevel and glints, not black outline.'),
 (44,'steel-helmet','helmet','metal',[(155,173,183),(132,126,135),(89,86,82),(105,106,106),(203,219,252)],'Helmet shell and distinct metal shading; black eye opening and outer contour unknown.'),
 (49,'steel-boot','armored-boot','metal',[(155,173,183),(203,219,252),(132,126,135),(89,86,82)],'Steel armor plates on boot; darkest sole/detail ambiguous.'),
 (57,'steel-cuirass','cuirass','metal',[(155,173,183),(203,219,252),(105,106,106),(132,126,135)],'Plate armor breastplate and shoulder plates; black boundary unknown.'),
 (69,'steel-key','key','metal',[(155,173,183),(203,219,252),(132,126,135)],'Metal key body; hole and contour unknown.'),
 (36,'blue-scroll-ribbon','scroll-ribbon','cloth',[(99,155,255),(91,110,225),(63,63,116)],'Ribbon tying parchment only; paper, outline and ends are unassessed.'),
 (37,'red-scroll-ribbon','scroll-ribbon','cloth',[(217,87,99),(172,50,50),(118,66,138)],'Ribbon tying parchment only; same family and shape variant as blue ribbon.'),
]

def pixels(im): return im.get_flattened_data() if hasattr(im,'get_flattened_data') else im.getdata()
def run():
 original=HERE/'originals'/FILE
 assert original.is_file()
 m={'version':1,'policy':'New independent author test candidate, not previously fit or scored by a model. Curator-visible only; not a sealed acceptance test. Historical test remains exposed. No deployment.', 'labels':list(LABELS),'domains':{DOMAIN:{'author':"Alex's Assets",'split':'test','license':'CC0-1.0','licenseUrl':'https://creativecommons.org/publicdomain/zero/1.0/','pages':[PAGE]}},'files':{FILE:{'source':DOMAIN,'path':str(original.relative_to(ROOT)),'downloadUrl':PAGE,'sha256':sha(original.read_bytes()),'retrieval':'Official free ZIP via public download control upload 1198878; no payment, no audio; no transient signed URL retained.'}},'examples':[]}
 board=Image.new('RGB',(4*240,2*170),'#b9b7ae');d=ImageDraw.Draw(board)
 with ZipFile(original) as z:
  assert all(p.endswith('.png') or p.endswith('/') for p in z.namelist())
  for i,(n,name,family,material,colors,note) in enumerate(SPECS):
   member=f'16x16 RPG Item Pack/Item__{n:02}.png';raw=z.read(member);im=Image.open(io.BytesIO(raw)).convert('RGBA')
   assert im.size==(16,16) and not any(0<p[3]<255 for p in pixels(im))
   ix=LABELS.index(material);vals=list(pixels(im));buf=bytes(ix if p[3]==255 and p[:3] in colors else 255 for p in vals)
   mask=Image.new('RGBA',im.size);mask.putdata([(*COLORS[ix],255) if a==ix else (0,0,0,0) for a in buf])
   ident=DOMAIN+'-'+name;counts={label:buf.count(j) for j,label in enumerate(LABELS)};known=sum(counts.values());assert known
   p=HERE/'examples'/f'{ident}.png';q=HERE/'masks'/f'{ident}.png';im.save(p);mask.save(q)
   m['examples'].append({'id':ident,'file':FILE,'member':member,'cropXYWH':None,'family':DOMAIN+'/'+family,'authorDomain':DOMAIN,'split':'test','sourceMemberSha256':sha(raw),'image':str(p.relative_to(ROOT)),'reviewMask':str(q.relative_to(ROOT)),'pngSha256':sha(p.read_bytes()),'rgbaSha256':sha(im.tobytes()),'maskSha256':sha(q.read_bytes()),'labelsSha256':sha(buf),'counts':counts,'unassessedOpaque':sum(x[3]==255 for x in vals)-known,'width':16,'height':16,'reviewNote':note,'annotations':[{'material':material,'method':'reviewed local exact RGB body','colors':colors}]})
   x=i%4*240+6;y=i//4*170+20;d.text((x,y-17),name+' / '+str(known),fill='black')
   for j,layer in enumerate([im,mask]):
    up=layer.resize((96,96),Image.Resampling.NEAREST);board.paste(up,(x+j*110,y),up)
 (HERE/'manifest.json').write_text(json.dumps(m,indent=2)+'\n');board.save(HERE/'review.png')
 base=json.loads((ROOT/'sample/material-validation-intake-dec25/combined-manifest.json').read_text())
 for section in ('domains','files'):
  assert not set(base[section])&set(m[section]);base[section].update(m[section])
 base['examples'].extend(m['examples']);base['policy']='Historical exposed corpus + prior train intake + independent validation and test candidates; coverage check only, not sealed acceptance; no fit.'
 (HERE/'combined-manifest.json').write_text(json.dumps(base,indent=2)+'\n')

if __name__=='__main__':run()
