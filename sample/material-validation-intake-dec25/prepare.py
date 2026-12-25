"""Curator-only source-exact review masks for a new author validation cohort."""
import hashlib
import json
from pathlib import Path
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
PREFIX = HERE.relative_to(ROOT)
sha = lambda b: hashlib.sha256(b).hexdigest()
LABELS = ("wood", "stone", "vegetation", "cloth", "metal", "ceramic", "out-of-scope")
COLORS = ((184,122,66),(125,145,166),(75,184,89),(208,105,152),(97,178,216),(232,164,88),(91,94,105))
DOMAIN = 'pixel-boy-sparklin'
REPO = 'https://github.com/sparklinlabs/superpowers-asset-packs'
REV = 'e8674a03ab4456802f71f848c4df79eccca23f7a'
RAW = f'https://raw.githubusercontent.com/sparklinlabs/superpowers-asset-packs/{REV}/'
FILES = {
 'ninja-adventure_background-elements_tileset.png': 'ninja-adventure/background-elements/tileset.png',
 'jar.png':'ninja-adventure/items/jar.png',
 'gold-key.png':'ninja-adventure/items/gold-key.png',
 'gold-cup.png':'ninja-adventure/items/gold-cup.png',
}
# All colours below were checked against specific native crops; they are not
# global palette labels. Black outlines, uncertain surface highlights,
# neighbouring tiles, props, voids and snow remain unknown as appropriate.
T = 'ninja-adventure_background-elements_tileset.png'
SPECS = [
 ('rock-stack','rock-stack','stone',T,(193,163,31,29),[(189,121,89),(125,62,36),(210,179,125)],'Rock visible top and uneven vertical faces; outline unknown.'),
 ('masonry-wall','masonry-wall','stone',T,(306,63,44,30),[(189,121,89),(255,216,150),(210,179,125)],'Masonry face and capped blocks; outline/red edge unknown; adjacent individual wall variants grouped.'),
 ('blue-shirt','hanging-shirt','cloth',T,(127,70,14,18),[(67,177,222),(37,110,184)],'Blue dyed textile only; white upper edging and line support unknown.'),
 ('red-shirt','hanging-shirt','cloth',T,(143,70,18,18),[(219,48,36),(245,95,42)],'Red textile body; white support/outline excluded; same shirt-line family.'),
 ('terracotta-pot','terracotta-pot','ceramic',T,(128,290,16,13),[(193,73,43),(203,121,76),(98,38,23),(74,41,35),(217,155,109)],'Unambiguous orange clay vessel walls and lip; void/outline unknown.'),
 ('snow-terracotta-pot','terracotta-pot','ceramic',T,(160,321,16,13),[(193,73,43),(203,121,76),(98,38,23)],'Pot material only, snow and adjacent border unknown; grouped with similar pot.'),
 ('intact-jar','intact-jar','ceramic','jar.png',(0,0,16,16),[(192,58,36),(233,125,55),(104,31,20),(250,182,100)],'Intact earthenware vessel first frame, broken-frame shards not separate families.'),
 ('gold-key','key','metal','gold-key.png',None,[(230,119,50),(255,173,85),(196,64,36),(227,241,245)],'Key metal body and bright specular highlight; dark outline unknown.'),
 ('gold-cup','goblet','metal','gold-cup.png',None,[(255,173,85),(227,241,245),(230,119,50),(180,67,79)],'Gold metal cup body and highlight; transparent background/outline excluded.'),
]

def get_pixels(im):
    return im.get_flattened_data() if hasattr(im, 'get_flattened_data') else im.getdata()

def run():
    manifest = {'version':1,'policy':'New author-only validation intake, separate from exposed historical test. No fit. Curator review; not artist-quality score.', 'labels':list(LABELS),'domains':{DOMAIN:{'author':'Pixel-boy / Sparklin Labs','split':'validation','license':'CC0-1.0','licenseUrl':'https://creativecommons.org/publicdomain/zero/1.0/','pages':[REPO,REPO+'/blob/'+REV+'/ninja-adventure/README.md',REPO+'/blob/'+REV+'/LICENSE.txt']}},'files':{},'examples':[]}
    for name, path in FILES.items():
        source=(HERE/'originals'/name).read_bytes()
        manifest['files']['pixel-boy-'+name]={'source':DOMAIN,'path':str(PREFIX/'originals'/name),'downloadUrl':RAW+path,'sha256':sha(source),'retrieval':'Author repository pinned immutable commit; original image only; no audio or archive fetched.'}
    board=Image.new('RGB',(3*300,3*260),'#b9b7ae'); draw=ImageDraw.Draw(board)
    for i,(name,family,mat,file,crop,rgb,note) in enumerate(SPECS):
        ident='pixel-boy-'+name
        fkey='pixel-boy-'+file
        source=HERE/'originals'/file
        im=Image.open(source).convert('RGBA')
        if crop:
            x,y,w,h=crop; im=im.crop((x,y,x+w,y+h))
        vals=list(get_pixels(im))
        assert not any(0<p[3]<255 for p in vals), 'partial source alpha'
        idx=LABELS.index(mat)
        buf=bytes(idx if p[3]==255 and p[:3] in rgb else 255 for p in vals)
        mask=Image.new('RGBA',im.size)
        mask.putdata([(*COLORS[idx],255) if k==idx else (0,0,0,0) for k in buf])
        counts={key:buf.count(i) for i,key in enumerate(LABELS)}
        n=sum(counts.values())
        assert n>0
        p=HERE/'examples'/f'{ident}.png';q=HERE/'masks'/f'{ident}.png'; im.save(p);mask.save(q)
        manifest['examples'].append({'id':ident,'file':fkey,'member':None,'cropXYWH':crop,'family':DOMAIN+'/'+family,'authorDomain':DOMAIN,'split':'validation','sourceMemberSha256':manifest['files'][fkey]['sha256'],'image':str(p.relative_to(ROOT)),'reviewMask':str(q.relative_to(ROOT)),'pngSha256':sha(p.read_bytes()),'rgbaSha256':sha(im.tobytes()),'maskSha256':sha(q.read_bytes()),'labelsSha256':sha(buf),'counts':counts,'unassessedOpaque':sum(p[3]==255 for p in vals)-n,'width':im.width,'height':im.height,'reviewNote':note,'annotations':[{'material':mat,'method':'manually-reviewed-local-crop-and-exact-colors','colors':rgb}]})
        left=i%3*300+10;top=i//3*260+24;s=min(5,135//max(im.size));draw.text((left,top-18),name+f' / {n} {mat}',fill='black')
        for j,layer in enumerate([im,mask]):
            up=layer.resize((layer.width*s,layer.height*s),Image.Resampling.NEAREST)
            board.paste(up,(left+140*j,top),up)
    (HERE/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    board.save(HERE/'review.png')
    previous=json.loads((ROOT/'sample/material-candidate-intake-dec25/all-native-candidates.json').read_text())
    base=json.loads((ROOT/'sample/material-learning-quality-pro/manifest.json').read_text())
    for m in (previous,manifest):
        for section in ('domains','files'):
            assert not set(base[section]) & set(m[section]);base[section].update(m[section])
        base['examples'].extend(m['examples'])
    base['policy']='Coverage audit of exposed historical corpus + train intake + new validation author. Historical test not fresh. No model fit.'
    (HERE/'combined-manifest.json').write_text(json.dumps(base,indent=2)+'\n')

if __name__=='__main__':run()
