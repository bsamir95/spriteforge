"""Two original, separately composed 1× studies; no external art or screen effects."""
import argparse, json
from pathlib import Path
from io import BytesIO
from zipfile import ZipFile
from PIL import Image, ImageDraw

def read_project(folder):
    with ZipFile(folder/'caspian-market-godot.zip') as f:
        data=json.loads(f.read('scene.json'))
        def image(name):
            return Image.open(BytesIO(f.read(name))).convert('RGBA')
        actor=data['player']
        return image('terrain.png'),[(p,image(p['image'])) for p in data['props']],image(actor['clips']['idle'][0]['image'])

def shift(p, art, x, y):
    return ({**p,'x':x,'y':y},art)

def render(terrain, props, actor, spawn):
    rows=[*props]
    for p,art in sorted(rows,key=lambda r:r[0]['y']):
        x,y=p['x']-art.width//2,p['y']-art.height
        terrain.alpha_composite(art,(x,y))
    terrain.alpha_composite(actor,(spawn[0]-actor.width//2,spawn[1]-29))
    return terrain

def banner():
    im=Image.new('RGBA',(82,56))
    d=ImageDraw.Draw(im)
    d.polygon([(5,32),(43,29),(80,45),(69,53),(20,52)],fill='#9c835e')
    for x in (8,70):
        d.rectangle((x,11,x+3,49),fill='#604945')
        d.line((x,14,x,45),fill='#a9764e')
        d.rectangle((x-1,47,x+5,51),fill='#63483d')
    d.polygon([(3,9),(12,3),(74,3),(80,9),(75,21),(3,21)],fill='#2d514d')
    d.polygon([(5,10),(13,4),(72,4),(77,10),(74,16),(5,16)],fill='#4c8e84')
    for x in (17,32,47,62):
        d.polygon([(x+2,5),(x+8,5),(x+5,16),(x-1,16)],fill='#8bb7a0')
        d.polygon([(x-1,16),(x+5,16),(x+5,21),(x+1,24),(x-2,20)],fill='#6b9685')
    d.rectangle((4,17,75,19),fill='#3c7369')
    d.polygon([(16,35),(28,31),(65,31),(69,37),(64,45),(16,45)],fill='#6b5045')
    d.polygon([(17,35),(29,32),(64,32),(67,36),(62,39),(17,39)],fill='#bb8e59')
    for x,y in ([(23,37),(32,36),(43,36),(55,35)]):
        d.polygon([(x,y),(x+4,y-2),(x+8,y),(x+4,y+1)],fill='#91b6a1')
        d.point((x+6,y),fill='#465d59')
    d.line((18,41,64,41),fill='#947459')
    return im

def landing_marks():
    im=Image.new('RGBA',(49,28));d=ImageDraw.Draw(im)
    d.polygon([(2,16),(17,8),(37,9),(48,17),(39,24),(9,22)],fill='#aa8e65')
    d.line((5,17,21,14,42,16),fill='#c5a978',width=2)
    for x,y,w in [(8,20,8),(18,12,12),(25,22,9),(34,14,6)]:
        d.line((x,y,x+w,y-1),fill='#baa071')
    return im

def dusk_lamps(terrain):
    # The ground-only lights stop at shore and never brighten occluding props.
    im=terrain.copy()
    px=im.load()
    for y in range(im.height):
        for x in range(im.width):
            if x>=272: continue
            intensity=0
            for lx,ly,sx,sy,power in [(82,110,55,27,.43),(226,155,62,38,.79),(143,210,36,21,.31)]:
                d=((x-lx)/sx)**2+((y-ly)/sy)**2
                intensity=max(intensity,power*max(0,1-d))
            q=intensity if intensity>.025 else 0
            if q:
                a=px[x,y]
                px[x,y]=(min(255,a[0]+round(114*q)),min(255,a[1]+round(66*q)),min(255,a[2]+round(12*q)),255)
    d=ImageDraw.Draw(im)
    # Broken, horizontal loom of light below the pier, never a solid column.
    for x,y,w,c in [(302,139,9,'#687371'),(307,143,19,'#7a7568'),(294,150,11,'#5b6571'),
                    (318,151,14,'#657472'),(305,163,9,'#435f70'),(326,172,11,'#465e75')]:
        d.line((x,y,x+w,y),fill=c)
    return im

def lantern_cord():
    im=Image.new('RGBA',(97,23));d=ImageDraw.Draw(im)
    d.line([(4,5),(23,9),(43,11),(63,11),(89,5)],fill='#44384a',width=2)
    for x,y in [(18,8),(41,11),(61,11),(80,8)]:
        d.line((x,y-1,x,y+2),fill='#604052')
        d.rectangle((x-2,y+2,x+2,y+6),fill='#7b4f4d')
        d.rectangle((x-1,y+3,x+1,y+5),fill='#ffd791')
        d.point((x,y+4),fill='#fff2b8')
    return im

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--day',type=Path,default=Path('output/caspian-market'))
    p.add_argument('--dusk',type=Path,default=Path('output/atlas-night/lighting-control'))
    p.add_argument('--out',type=Path,default=Path('output/atlas-night/studies'))
    args=p.parse_args(); args.out.mkdir(parents=True,exist_ok=True)
    for key,folder in [('day-arcade',args.day),('night-watch',args.dusk)]:
        ground, props, actor=read_project(folder)
        # Explicit sample fixture ids: positions are scene inputs rather than moved pixels.
        assert len(props)==25
        if key=='day-arcade':
            # A continuous approach up to the active market stall, not equally weighted isolated props.
            props[14]=({**props[14][0],'x':215,'y':185},banner())
            props[15]=shift(*props[15],243,191)
            props[16]=shift(*props[16],180,190)
            props[17]=shift(*props[17],198,198)
            props[20]=shift(*props[20],89,225)
            props.append(({'x':153,'y':163},landing_marks()))
            spawn=(158,147)
        else:
            # The daytime market is packing up: props cluster at the loading area and lights lead to the pier.
            for index,xy in [(8,(215,151)),(14,(210,164)),(15,(259,169)),(16,(224,172)),(17,(245,183)),
                             (20,(95,208)),(21,(119,214)),(24,(71,154))]:
                props[index]=shift(*props[index],*xy)
            ground=dusk_lamps(ground)
            props.append(({'x':211,'y':119},lantern_cord()))
            spawn=(186,164)
        frame=render(ground,props,actor,spawn)
        assert frame.size==(384,256)
        frame.save(args.out/(key+'.png'))
    a=Image.new('RGB',(776,256),'#1c2228')
    for i,key in enumerate(('day-arcade','night-watch')):
        a.paste(Image.open(args.out/(key+'.png')),(392*i,0))
    a.save(args.out/'studies-1x.png')

if __name__=='__main__':main()
