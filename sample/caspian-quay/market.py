"""One original Caspian fish-market scene. Source tiles and props stay separate."""
from pathlib import Path
import argparse, json, random
from draw import Sprite, N, ROLES, facade_layers, lantern, olive, stall, ceramics

def market_ground_palette():
    for role,day,dusk in [('quiet-grout','ae956e','6a5972'),('quiet-limestone','c1a67a','79677b')]:
        if role not in N:
            ROLES.append((role,day,dusk))
            N[role]=len(ROLES)

# Same established palette and upper-left light as the original quay.
def limestone(variant):
    market_ground_palette()
    s=Sprite(32,32); s.rect('p2',0,0,31,31)
    rng=random.Random(4409+83*variant)
    for row,y in enumerate((3,9,16,22,26)):
        x=3+((row*7+variant*3)%5)
        while x<27:
            w=min(rng.randrange(5,11),28-x)
            if w>=4:
                hy=y+rng.choice([0,0,1])
                if rng.random()>.24:
                    s.line('quiet-limestone',(x,hy),(x+w-2,hy))
                    s.line('quiet-grout',(x+1,hy+3),(x+w-2,hy+3))
                    if rng.random()>.28:s.line('quiet-grout',(x+w-2,hy+1),(x+w-2,hy+2))
            x+=w+1
    if variant in (2,5):
        x,y=(10,12) if variant==2 else (18,19)
        s.line('p1',(x,y),(x+2,y+2),(x+3,y+5),(x+7,y+6))
    return s

def basin():
    s=Sprite(32,32); s.rect('w1',0,0,31,31)
    # The open water is intentionally quiet. Its longer accents are scene props.
    s.line('w2',(8,16),(17,16)); s.line('w2',(21,25),(25,25))
    return s

def quay_edge(height,offset):
    s=Sprite(29,height)
    for y in range(height):
        gy=y+offset
        end=24+int(gy%42 in (14,15,16,17))+int(gy%31 in (10,11))
        s.line('w1',(20,y),(28,y))
        s.line('w2',(20,y),(end+1,y))
        s.line('t0',(17,y),(21 if gy%21<13 else 20,y))
        s.line('s0',(12,y),(18,y))
        s.line('s1',(9,y),(15 if gy%9 else 14,y))
        s.line('s3',(4,y),(11,y))
        s.dot('s4',5,y)
        if gy%12 in (4,5):
            s.line('s1',(6,y),(11,y))
            s.line('s0',(11,y),(15,y))
        if gy%19 in (3,4):s.line('w3',(22,y),(min(27,end+1),y))
        if gy%17==10:s.dot('p3',3,y)
    return s

def dock():
    s=Sprite(68,45)
    # Horizontal working pier: bottom side darker, far stiles share the same perspective.
    s.poly('t0',(3,28),(57,28),(66,34),(63,40),(12,40),(3,35))
    s.poly('ink',(0,16),(9,9),(58,9),(66,16),(66,32),(0,32))
    s.poly('b0',(1,25),(65,25),(65,31),(1,31))
    s.poly('b2',(1,17),(10,10),(58,10),(64,16),(64,24),(1,24))
    for x in range(6,62,7):
        s.line('b1',(x,23),(min(63,x+5),12))
        s.dot('b3',x+1,21)
    s.line('b3',(2,24),(63,24))
    for x,y in [(11,7),(51,7),(60,21),(41,23)]:
        s.rect('b0',x,y,x+3,y+11);s.line('b1',(x,y),(x,y+10));s.rect('s2',x,y-1,x+3,y+1)
        if y>15:s.line('w3',(x-4,y+12),(x+5,y+12))
    return s

def working_skiff():
    s=Sprite(67,44)
    for y,x,l in [(34,5,26),(37,12,38),(40,23,28),(42,34,19)]:
        s.line('w2',(x,y),(x+l,y));s.line('t0',(x+3,y-1),(x+l-1,y-1))
        if y in (37,42):s.line('w3',(x+5,y),(x+10,y))
    s.poly('ink',(7,27),(22,21),(53,21),(64,27),(59,33),(49,37),(20,36))
    s.poly('b0',(10,28),(21,26),(61,27),(57,32),(49,36),(22,35))
    s.poly('b2',(10,27),(23,22),(52,22),(61,26),(49,31),(22,32))
    s.poly('t0',(16,27),(25,23),(52,23),(57,26),(48,29),(23,30))
    for x in (24,37,47): s.line('b3',(x,24),(x+4,29),w=2)
    s.line('b1',(26,11),(27,26),w=2)
    s.poly('s3',(27,10),(48,12),(50,16),(31,17),(27,15))
    s.line('s0',(29,15),(46,15));s.line('s4',(29,11),(46,12))
    s.dot('s1',49,16)
    s.line('r2',(19,30),(47,30),(59,26))
    return s

def ribbons(seed):
    s=Sprite(100,144); rng=random.Random(seed)
    for y in range(4,140,6):
        for _ in range(rng.choice([0,1,1,1,2])):
            x=rng.randrange(7,80);w=rng.randrange(4,17)
            yy=y+rng.randrange(3)
            s.line('w2',(x,yy),(x+w,yy))
            if rng.randrange(4)==0:
                s.line('w3',(x+2,yy),(x+min(6,w-1),yy))
            if rng.randrange(3)==0:s.line('w2',(x+3,yy+2),(x+w+3,yy+2))
    return s

def mooring():
    s=Sprite(43,38)
    points=((4,5),(11,15),(17,20),(25,23),(36,27))
    s.line('t0',*[(x,y+2) for x,y in points],w=2)
    s.line('b0',*points,w=2)
    s.line('s3',*points)
    return s

def entry_paving():
    s=Sprite(127,33)
    s.poly('p1',(11,4),(99,4),(123,19),(116,25),(16,28),(2,23))
    s.poly('s2',(12,4),(100,4),(121,19),(113,23),(14,26),(4,22))
    s.line('p2',(8,19),(36,18),(67,18),(104,17),(118,20))
    for row,y in enumerate((7,12,18,22)):
        for x in range(15+(row%2)*8,99 if row<2 else 111,14):
            s.line('p2',(x,y),(x,y+2))
            s.line('p3',(x+3,y),(x+8,y))
    s.line('s1',(15,25),(113,22))
    return s

def market_shade():
    s=Sprite(88,58)
    # One quiet working-stone patch joins table, nets and jars visually.
    s.poly('p1',(19,4),(75,4),(86,15),(83,45),(70,54),(13,53),(3,42),(3,19))
    s.poly('p2',(22,6),(74,6),(83,17),(81,44),(70,51),(13,51),(5,41),(5,21))
    s.line('p3',(15,49),(38,49),(58,50),(67,49))
    for x,y,w in [(11,28,7),(16,33,11),(65,35,10),(24,46,8),(57,40,12),(15,16,9),(66,23,12)]:
        s.line('p1',(x,y),(x+w,y))
        s.line('p3',(x+2,y-1),(x+w-1,y-1))
    return s

def crate_stack():
    s=Sprite(35,27);s.poly('p1',(0,19),(23,17),(34,22),(27,26),(7,25))
    for x,y in [(14,5),(1,12)]:
        s.poly('b0',(x,y+5),(x+7,y),(x+18,y),(x+20,y+4),(x+20,y+14),(x+13,y+17),(x,y+16))
        s.poly('b2',(x+1,y+6),(x+13,y+6),(x+13,y+15),(x+1,y+15))
        s.poly('b3',(x+1,y+5),(x+7,y+1),(x+18,y+1),(x+13,y+5))
        s.line('b1',(x+1,y+10),(x+12,y+10));s.line('b1',(x+1,y+13),(x+12,y+13))
        s.line('s1',(x+2,y+14),(x+11,y+7))
        s.line('b1',(x+15,y+7),(x+19,y+5))
    return s

def curb_planter():
    s=Sprite(62,69)
    s.poly('p1',(3,59),(16,54),(47,54),(61,61),(53,67),(9,67))
    s.poly('s0',(2,53),(15,47),(47,47),(57,54),(53,64),(6,64))
    s.poly('s2',(2,53),(15,47),(47,47),(57,54),(45,60),(9,60))
    s.poly('b1',(9,53),(17,49),(46,49),(51,53),(44,56),(14,56))
    s.line('s3',(9,60),(43,60));s.line('s1',(9,62),(49,62))
    # Preserve the authored tree, except its original ground shadow now sits in soil.
    o=olive().im.copy()
    for y in range(o.height):
        for x in range(o.width):
            if o.getpixel((x,y))==3:o.putpixel((x,y),0)
    s.im.paste(o,(2,-9),o.point(lambda n:255 if n else 0,mode='L'))
    return s

def fishing_gear():
    s=Sprite(39,25)
    s.ellipse('p1',3,17,38,24)
    s.ellipse('b0',2,11,21,20);s.ellipse('s2',3,9,21,18);s.ellipse('a1',5,10,19,17)
    s.ellipse('s3',7,11,17,15);s.ellipse('a1',10,12,14,14)
    s.line('s2',(17,16),(22,17),(25,15),(23,12),(30,10))
    s.poly('t0',(20,8),(37,6),(38,14),(28,21),(20,17))
    for x,y in [(23,10),(27,10),(31,9),(30,13),(33,13),(25,15),(29,17)]:s.dot('t2',x,y)
    s.line('t1',(21,9),(33,15),(36,11));s.line('s1',(22,16),(28,19),(37,14))
    return s

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output',type=Path)
    args=parser.parse_args(); f=args.output;f.mkdir(parents=True,exist_ok=True)
    recipes=json.loads(Path(__file__).with_name('facades.json').read_text())
    for slug,key in [('office','customs-house'),('shade-house','dye-shop')]:
        full,parts=facade_layers(recipes[key]);full.png('day',f/(slug+'.png'))
        for i,layer in enumerate(parts.values()): layer.png('day',f/f'{slug}-{i}.png')
    sprites={
      'shore-top':quay_edge(126,0),'shore-bottom':quay_edge(127,126),
      'dock':dock(),'skiff':working_skiff(),'ripples':ribbons(501),'ripples-low':ribbons(879),'planter':curb_planter(),
      'crates':crate_stack(),'gear':fishing_gear(),'fish-stall':stall(),'ceramics':ceramics(),'lantern':lantern(),
      'water':basin(),'mooring':mooring(),'entry-paving':entry_paving(),
      'market-stone':market_shade(),
    }
    for name,s in sprites.items():s.png('day',f/(name+'.png'))
    for i in range(7):limestone(i).png('day',f/f'paver-{i}.png')

if __name__=='__main__': main()
