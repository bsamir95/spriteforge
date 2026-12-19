"""Original game-pixel sample. Replay with Python 3 + Pillow. No remote inputs."""
from PIL import Image, ImageDraw
from pathlib import Path
import argparse, json, random

ROLES=[
 ('ink','27323a','24243c'),('deep','433c46','35304f'),('haze','456063','313550'),
 ('s0','8b6857','544962'),('s1','b78b65','77607b'),('s2','d3ad78','9b7e8f'),('s3','e9cc90','c6a497'),('s4','f5dea2','eed0a5'),
 ('b0','5e4a44','3c3654'),('b1','91634b','63465b'),('b2','b77f53','986465'),('b3','d4a168','c58a72'),
 ('t0','224b55','243b59'),('t1','2a7075','285570'),('t2','4c9490','397f89'),('t3','84bdad','68baba'),
 ('r0','72464e','5b4968'),('r1','a25f57','956683'),('r2','c17a63','c38392'),('r3','dc9a76','e2a399'),
 ('g0','394e44','333951'),('g1','576a4b','494d69'),('g2','768556','6a686e'),('g3','9aa16a','959079'),
 ('a0','453c40','302c48'),('a1','a57c49','9b5e56'),('a2','e7ad58','ffc678'),('a3','ffe09a','fff1b2'),
 ('p1','a78e69','62566d'),('p2','b89e73','726279'),('p3','c7ac7e','826e80'),
 ('w1','3f7b85','304165'),('w2','47848c','354970'),('w3','55949b','435a7a'),
 ]
N={k:i+1 for i,(k,*_) in enumerate(ROLES)}

class Sprite:
 def __init__(self,w,h):
  self.im=Image.new('P',(w,h));self.d=ImageDraw.Draw(self.im)
 def poly(self,k,*pts): self.d.polygon(pts,fill=N[k])
 def rect(self,k,*p): self.d.rectangle(p,fill=N[k])
 def line(self,k,*pts,w=1): self.d.line(pts,fill=N[k],width=w)
 def dot(self,k,x,y): self.im.putpixel((x,y),N[k])
 def ellipse(self,k,*p): self.d.ellipse(p,fill=N[k])
 def png(self,theme,f):
  q=self.im.copy();pal=[0,0,0]
  for _,d,n in ROLES:pal.extend(bytes.fromhex(d if theme=='day' else n))
  q.putpalette(pal+[0]*(768-len(pal)));q.info['transparency']=0
  q.save(f)

def shadow(s,x0,y0,x1,y1):
 s.ellipse('haze',x0,y0,x1,y1)

def arch(s,x,y,w,h,color='t1'):
 s.poly('ink',(x,y+4),(x+2,y+1),(x+5,y),(x+w-6,y),(x+w-3,y+1),(x+w-1,y+4),(x+w-1,y+h),(x,y+h))
 s.poly('deep',(x+1,y+5),(x+3,y+2),(x+w-4,y+2),(x+w-2,y+5),(x+w-2,y+h-1),(x+1,y+h-1))
 s.rect(color,x+3,y+6,x+w-4,y+h-1)
 s.line('t0',(x+4,y+6),(x+w-5,y+6))
 s.line('t2',(x+4,y+7),(x+4,y+h-2))
 for at in range(x+7,x+w-4,4):s.line('t0',(at,y+7),(at,y+h-1))
 s.line('ink',(x+3,y+h-3),(x+w-4,y+h-3))

def courses(s,x0,y0,x1,y1,seed=17):
 rng=random.Random(seed)
 for n,y in enumerate(range(y0,y1,5)):
  for x in range(x0+(n%2)*5,x1-5,12):
   shift=rng.choice([0,1,3]);u=x+shift
   if rng.randrange(5):
    s.line('s1',(u,y),(u+rng.randrange(2,6),y))
    s.dot('s3',u+1,y-1)
   if n%2==0:s.dot('s0',u,y+1)

def quay_house():
 s=Sprite(118,101);shadow(s,13,84,116,98)
 # Right face recedes up-screen; front is south-facing.
 s.poly('ink',(13,32),(30,17),(96,17),(107,26),(107,76),(91,92),(13,92))
 s.poly('s0',(90,32),(106,24),(106,75),(90,89))
 s.poly('s1',(91,43),(103,33),(103,74),(91,83))
 for y in range(41,75,6):s.line('s0',(92,y+7),(105,y-4))
 s.rect('s2',15,32,88,88)
 s.rect('s3',15,34,19,84)
 s.rect('s1',84,39,88,86);courses(s,20,43,83,83)
 # Walkable sandstone roof, rim and turquoise coping.
 s.poly('s0',(14,32),(30,14),(105,15),(89,33))
 s.poly('s2',(22,27),(33,16),(98,16),(87,28))
 s.line('s4',(34,16),(96,16));s.line('s1',(28,25),(89,25))
 for x in range(38,93,11):s.line('s1',(x,20),(x+7,20))
 s.poly('ink',(12,30),(29,13),(96,12),(108,20),(108,28),(90,38),(12,38))
 s.poly('t1',(15,29),(30,15),(96,15),(104,20),(89,31))
 s.poly('t2',(16,29),(29,16),(30,19),(20,29))
 s.poly('t0',(90,31),(106,22),(106,27),(90,36))
 for x in range(37,93,8):
  s.line('t0',(x,17),(x-10,27))
  s.line('t2',(x+1,17),(x-9,27))
 s.line('t2',(30,23),(95,23))
 s.line('t0',(27,24),(94,24))
 s.rect('t2',13,30,89,32);s.rect('t1',13,33,89,35);s.line('s0',(13,38),(89,38))
 for x in range(16,88,6):
  s.dot('t3',x,30);s.line('t0',(x,33),(x,35))
 # Three arch bays.
 for x,w,c in [(23,15,'t1'),(44,21,'b1'),(71,13,'t1')]:
  s.line('s3',(x-1,61),(x-1,77))
  arch(s,x,59,w,22,c)
 # Shop awning: dark valance, regularly stepped sag.
 s.poly('deep',(20,47),(84,47),(88,56),(17,56))
 for i in range(8):
  x=21+i*8;k='r2' if i%2==0 else 's4';z='r0' if i%2==0 else 's1'
  s.poly(k,(x,48),(x+6,48),(x+7,54),(x-1,54))
  s.rect(z,x-1,55,x+7,57);s.dot(k,x+2,57)
 s.line('s1',(17,58),(87,58));s.line('s0',(19,57),(19,80));s.line('s0',(85,57),(85,79))
 # Stoop & front details.
 s.rect('s0',36,85,70,93);s.rect('s3',38,84,67,86);s.rect('s2',36,88,70,90)
 s.line('s0',(40,89),(48,89));s.line('s1',(58,88),(67,88))
 s.dot('a2',62,73);s.rect('s1',92,68,97,73);s.line('deep',(94,69),(97,67))
 return s

def wind_tower():
 s=Sprite(64,103);shadow(s,6,87,63,101)
 s.poly('ink',(10,35),(24,20),(51,20),(55,27),(55,83),(43,96),(10,96))
 s.poly('s0',(43,36),(54,29),(54,82),(43,93))
 s.rect('s2',12,35,42,93);s.rect('s3',13,36,16,90);courses(s,18,47,40,86)
 s.poly('s3',(9,35),(23,22),(52,22),(41,35))
 s.rect('s1',9,35,43,39)
 for y in range(44,83,7):s.line('s1',(44,y+7),(52,y))
 for x in (15,23,31):
  s.rect('deep',x,43,x+4,57);s.line('s1',(x+4,44),(x+4,57));s.dot('s3',x,42)
 arch(s,22,70,13,22)
 s.rect('ink',8,23,44,32);s.rect('b1',9,26,43,31)
 for x in (11,23,40):s.rect('b0',x,15,x+2,28)
 s.poly('ink',(6,16),(25,6),(55,9),(45,21),(6,21))
 s.poly('t1',(8,15),(25,7),(54,10),(44,17))
 s.poly('t2',(12,14),(25,8),(50,10),(42,15))
 s.line('t3',(25,8),(43,9));s.rect('t0',8,17,44,20)
 s.line('s1',(12,94),(42,94))
 return s

def skiff():
 s=Sprite(76,47)
 s.poly('w3',(1,30),(24,27),(54,27),(73,34),(53,43),(14,40))
 s.poly('ink',(8,32),(28,22),(60,25),(69,31),(57,40),(22,41))
 s.poly('b0',(10,33),(30,23),(61,26),(67,31),(54,39),(24,39))
 s.poly('b2',(10,31),(31,22),(61,25),(67,29),(54,35),(24,36))
 s.poly('t0',(17,31),(31,25),(58,26),(60,29),(51,33),(25,34))
 for x in (25,35,48):
  s.line('b3',(x,29),(x+5,33),w=2)
 s.line('b1',(17,34),(30,38),(50,38),(62,33))
 s.line('b0',(36,5),(36,30),w=2);s.line('b3',(36,7),(36,28))
 s.poly('s4',(35,6),(13,25),(35,23));s.poly('s2',(33,10),(16,24),(33,23))
 s.poly('s3',(39,10),(57,24),(39,23))
 s.line('s0',(37,8),(60,27));s.line('b1',(57,39),(69,42),(73,40))
 s.line('w2',(1,37),(12,37));s.line('t3',(57,43),(68,43))
 return s

def olive():
 s=Sprite(56,67);shadow(s,7,55,54,65)
 s.poly('b0',(24,62),(22,48),(16,42),(18,36),(28,45),(36,37),(43,38),(33,49),(33,62),(28,65))
 s.poly('b2',(26,61),(25,48),(18,39),(22,39),(29,46),(37,39),(39,40),(31,48),(29,61))
 s.line('b3',(27,59),(27,50),(23,45))
 # Plumes initially painted as broad shared foliage masses, then small highlights.
 for x,y,w,h in [(19,9,28,20),(4,20,32,24),(23,21,29,24),(17,29,31,22),(7,32,24,15)]:
  s.ellipse('g0',x,y,x+w-1,y+h-1)
 for x,y,w,h in [(20,10,24,17),(5,20,30,20),(24,21,26,20),(17,29,29,17),(8,31,22,14)]:
  s.ellipse('g1',x,y,x+w-1,y+h-1)
 for x,y,w,h in [(20,11,19,11),(8,21,20,9),(24,20,17,10),(28,31,14,10),(11,32,15,8)]:
  s.ellipse('g2',x,y,x+w-1,y+h-1)
 for x,y,k in [(21,13,5),(27,12,4),(9,26,5),(15,23,4),(30,22,4),(35,28,4),(12,35,4),(30,34,3)]:
  s.line('g3',(x,y),(x+k,y-1)); s.dot('g3',x+1,y+1)
 for x,y in [(20,32),(37,35),(27,25),(15,39),(39,27),(25,44),(48,32)]:
  s.rect('g0',x,y,x+1,y+1);s.dot('r1',x,y)
 return s

def stall():
 s=Sprite(62,61);shadow(s,2,48,61,59)
 s.poly('b0',(7,18),(49,18),(55,48),(48,56),(8,56))
 for x,y in [(9,25),(48,24)]:
  s.rect('b0',x,y,x+2,53);s.line('b2',(x,y),(x,51))
 s.poly('b0',(7,38),(47,37),(55,43),(54,53),(12,54),(6,49))
 s.poly('b2',(8,39),(48,38),(54,43),(13,46))
 s.rect('b1',13,45,52,50);s.line('b3',(14,45),(49,45))
 for x in range(18,52,8):s.line('b0',(x,46),(x,50))
 s.poly('ink',(6,19),(13,11),(44,11),(53,20),(53,26),(6,26))
 s.poly('r2',(8,18),(14,13),(44,13),(51,19),(51,22),(8,22))
 for x in (12,24,36,48):s.line('s4',(x,19),(x-2,22),w=3)
 for x in (8,16,24,32,40,48):s.rect('r0',x,23,x+3,25)
 for x,y,key in [(15,39,'t2'),(26,40,'t3'),(39,40,'t2')]:
  s.poly(key,(x,y),(x+5,y-2),(x+9,y),(x+5,y+2),(x+1,y+1));s.dot('ink',x+7,y)
 s.line('s3',(39,41),(47,40))
 return s

def ceramics():
 s=Sprite(36,32);shadow(s,2,23,35,30)
 for x,y,k0,k1,k2 in [(12,4,'t0','t1','t2'),(3,13,'r0','r1','r3'),(22,13,'s0','s1','s3')]:
  s.poly('ink',(x+2,y+3),(x+3,y+1),(x+10,y+1),(x+11,y+4),(x+13,y+8),(x+13,y+13),(x+10,y+16),(x+3,y+16),(x,y+13),(x,y+8))
  s.poly(k0,(x+1,y+8),(x+4,y+4),(x+9,y+4),(x+12,y+8),(x+12,y+12),(x+9,y+15),(x+4,y+15),(x+1,y+12))
  s.poly(k1,(x+2,y+7),(x+4,y+5),(x+9,y+5),(x+11,y+8),(x+9,y+13),(x+4,y+14),(x+2,y+12))
  s.ellipse(k2,x+3,y+1,x+10,y+4);s.line('deep',(x+5,y+2),(x+8,y+2))
  s.line(k2,(x+3,y+9),(x+5,y+8),(x+8,y+9))
 return s

def carpet():
 s=Sprite(47,32);shadow(s,1,24,44,31)
 s.poly('deep',(9,6),(44,10),(36,28),(2,24))
 s.poly('r0',(9,5),(43,9),(35,26),(2,22))
 s.poly('r2',(11,8),(39,11),(33,23),(6,20))
 s.poly('t0',(21,10),(30,15),(23,21),(14,16))
 s.poly('s3',(21,12),(27,15),(23,19),(17,16))
 s.dot('r1',21,15);s.dot('t2',22,16)
 for p in [(10,17),(32,14),(29,20),(13,10)]:s.dot('s4',*p)
 for i in range(9):
  x=4+4*i;y=22+i//2
  s.line('s3',(x,y),(x-1,y+1))
 return s

def lantern():
 s=Sprite(23,43);shadow(s,2,35,22,41)
 s.rect('ink',11,19,14,38);s.line('b2',(11,19),(11,36))
 s.rect('b0',8,36,16,39);s.line('b3',(9,36),(14,36))
 s.poly('deep',(7,18),(9,12),(15,12),(18,18),(16,22),(9,22))
 s.rect('a2',10,15,15,20);s.rect('a3',11,15,12,18);s.line('a1',(14,15),(14,20))
 s.poly('t0',(7,13),(10,9),(14,9),(18,13));s.line('t2',(10,10),(13,10))
 s.rect('deep',11,7,12,9)
 return s

def jetty():
 s=Sprite(77,46)
 s.poly('w3',(3,27),(58,20),(74,30),(58,41),(16,42))
 # Two square mooring posts recess up-screen along the far edge.
 for x,y in [(17,10),(49,10),(64,19)]:
  s.rect('b0',x,y,x+3,y+22);s.rect('b1',x,y+1,x+2,y+18);s.dot('b3',x+1,y)
 s.poly('ink',(3,20),(21,9),(55,9),(68,17),(68,28),(57,39),(3,39))
 s.poly('b0',(3,27),(17,19),(68,19),(66,28),(55,38),(3,38))
 s.poly('b2',(4,23),(21,11),(54,11),(66,18),(55,31),(4,31))
 s.poly('b3',(4,23),(19,12),(25,12),(10,23))
 for x in range(9,59,8):
  s.line('b0',(x,29),(min(64,x+12),17))
  s.dot('s1',x+2,28)
 s.line('b1',(5,33),(56,33),(65,24))
 for x,y in [(9,23),(57,21),(51,33)]:
  s.rect('b0',x,y,x+3,y+10);s.rect('b1',x,y-2,x+2,y+2);s.line('s2',(x,y-2),(x+2,y-2))
 s.line('s3',(57,23),(61,29),(64,32),(67,31))
 return s

def sea_wall():
 s=Sprite(77,27)
 s.poly('haze',(2,18),(52,14),(76,19),(70,25),(10,26))
 s.poly('deep',(4,7),(12,2),(72,2),(74,7),(74,18),(67,22),(4,22))
 s.poly('s1',(5,9),(69,9),(72,7),(72,17),(65,20),(5,20))
 s.poly('s3',(5,6),(12,3),(72,3),(69,8),(5,8))
 s.line('s4',(12,3),(70,3));s.line('s0',(5,14),(69,14))
 for x in (13,26,38,53,65):
  s.line('s0',(x,10),(x,13));s.dot('s2',x+2,11)
 for x in (18,32,45,58):
  s.line('s0',(x,16),(x,19));s.dot('s2',x+3,16)
 return s

def facade_layers(spec):
 # One shared coordinate grid; every module below is an independent editable layer.
 kind=spec['roof']
 face=spec['face']
 wall=spec['wall']
 w=32+len(face)*20
 h=spec['height']
 xs=8; xe=w-16; yb=h-12; yt=yb-spec['floors']*23
 def blank(): return Sprite(w,h)
 layers={}
 s=blank()
 shadow(s,7,h-17,w-1,h-4)
 layers['Ground shadow']=s
 s=blank()
 dark,medium,light=('s0','s2','s3') if wall=='limestone' else ('r0','r2','r3')
 s.poly('ink',(xs-2,yt),(xs+13,yt-11),(w-3,yt-11),(w-3,yb-9),(xe+2,yb+1),(xs-2,yb+1))
 s.poly(dark,(xe,yt),(w-4,yt-9),(w-4,yb-9),(xe,yb))
 s.poly('s1' if wall=='limestone' else 'r1',(xe+1,yt+2),(w-5,yt-6),(w-5,yb-13),(xe+1,yb-4))
 s.rect(medium,xs,yt,xe-1,yb-1)
 s.rect(light,xs,yt,xs+2,yb-2)
 if wall=='limestone': courses(s,xs+4,yt+5,xe-2,yb-4,37)
 else:
  for tx,ty in [(12,9),(30,15),(43,23),(53,18),(17,26),(65,13)]:
   if xs+tx<xe-2 and yt+ty<yb-2:s.line('r1',(xs+tx,yt+ty),(xs+tx+2,yt+ty))
 for y in range(yt+4,yb-4,7):s.line(dark,(xe+2,y+2),(w-4,y-6))
 s.line(dark,(xs+1,yb-3),(xe-1,yb-3))
 layers['Wall shell']=s
 s=blank()
 if kind=='teal':
  s.poly('ink',(xs-4,yt-2),(xs+12,yt-16),(w-4,yt-16),(w-1,yt-10),(xe+2,yt+3),(xs-4,yt+3))
  s.poly('t1',(xs-2,yt-3),(xs+12,yt-14),(w-5,yt-14),(xe,yt-3))
  s.rect('t2',xs-3,yt-3,xe,yt-1)
  for tx in range(xs+12,xe,6):s.line('t0',(tx,yt-5),(tx+7,yt-12))
  s.line('t3',(xs+12,yt-14),(w-6,yt-14))
 elif kind=='steps':
  s.poly('ink',(xs-3,yt),(xs+9,yt-11),(w-4,yt-11),(xe+3,yt+1),(xs-3,yt+2))
  s.poly('s2',(xs-1,yt-2),(xs+10,yt-10),(w-6,yt-10),(xe,yt-2))
  s.rect('s1',xs-3,yt-4,xe+1,yt)
  for tx in range(xs-3,xe-3,9):
   s.rect('s3',tx,yt-7,tx+4,yt-4);s.line('s4',(tx,yt-7),(tx+3,yt-7))
 elif kind=='canvas':
  s.poly('ink',(xs-4,yt+3),(xs+9,yt-13),(w-7,yt-13),(xe+5,yt+3))
  for tx in range(xs-2,xe+4,7):
   k='s4' if (tx-xs+2)//7%2 else 'r2'
   s.poly(k,(tx,yt+2),(tx+8,yt-11),(min(w-5,tx+13),yt-11),(tx+5,yt+2))
  s.line('r0',(xs-3,yt+2),(xe+3,yt+2),w=2)
 layers['Roof and cornice']=s
 s=blank()
 for col,item in enumerate(face):
  x=xs+5+20*col
  if item=='arch':arch(s,x,yb-21,12,18)
  elif item=='door':
   arch(s,x,yb-24,13,22,'b1')
   s.dot('a2',x+9,yb-9)
   s.rect('s1',x-3,yb-2,x+15,yb+1);s.line('s3',(x-2,yb-2),(x+14,yb-2))
  elif item=='shutter':
   s.rect('s3',x-1,yb-21,x+13,yb-9);s.rect('deep',x,yb-20,x+12,yb-10)
   s.rect('t0',x+1,yb-19,x+11,yb-11);s.line('t2',(x+2,yb-18),(x+10,yb-18))
   s.line('b2',(x+6,yb-19),(x+6,yb-11))
  elif item=='open':
   s.rect('deep',x-2,yb-22,x+14,yb-4);s.rect('b1',x-1,yb-10,x+13,yb-6)
   s.line('b3',(x-1,yb-10),(x+13,yb-10));s.dot('t2',x+2,yb-11)
 if spec['floors']==2:
  for x in range(xs+8,xe-8,18):arch(s,x,yt+5,7,11,'t0')
 layers['Doors, windows and shelves']=s
 s=blank()
 if spec['awning']:
  x0=xs+1;x1=xe-1;y=yb-28
  s.poly('deep',(x0,y),(x1,y),(x1+2,y+8),(x0-2,y+8))
  for x in range(x0,x1,6):
   k='r2' if ((x-x0)//6)%2 else 's4'
   s.poly(k,(x,y+1),(min(x+4,x1),y+1),(min(x+6,x1+1),y+6),(x-1,y+6))
   s.dot('r0',x+1,y+7)
 elif kind!='canvas':
  s.rect('b0',xe-9,yb-27,xe-5,yb-23);s.dot('a2',xe-7,yb-25)
 layers['Awning and signs']=s
 combined=blank()
 for layer in layers.values():combined.im.paste(layer.im,(0,0),Image.frombytes('L',layer.im.size,bytes(255 if v else 0 for v in layer.im.tobytes())))
 return combined,layers

def check_facade_spec(row):
 required={'roof','wall','floors','height','face','awning'}
 if set(row)!=required or row['roof'] not in {'teal','steps','canvas'} or row['wall'] not in {'limestone','clay'} or type(row['floors'])!=int or row['floors'] not in (1,2) or type(row['height'])!=int or not 62<=row['height']<=112 or row['height']<33+23*row['floors'] or not isinstance(row['face'],list) or not 2<=len(row['face'])<=5 or any(v not in {'arch','door','shutter','open','blank'} for v in row['face']) or type(row['awning'])!=bool:
  raise ValueError('Invalid facade recipe: use the documented wall, roof, height and bay choices')

def terrain(mode,variant=0):
 s=Sprite(32,32);rng=random.Random(216 if mode=='sand' else 840)
 s.rect('p2' if mode=='sand' else 'w1',0,0,31,31)
 if mode=='sand':
  # Whole blocks of neighbouring pixels, rather than scattered speckle.
  rng.seed(70+variant*331)
  for y in range(4+variant%3,29,6):
   row=rng.choice([3,5,8,10])
   for x in range(row,28,7+variant%4):
    z=min(29-x,rng.randint(2,6));q=y+rng.choice([0,0,1])
    s.line('p3',(x,q),(x+z,q))
    if q<28 and (x+q+variant)%4:s.line('p1',(x+1,q+2),(x+z,q+2))
    if variant in (2,5) and x<20 and y<22:s.dot('p1',x+1,q+1)
  if variant in (3,6):
   x,y=(8,14) if variant==3 else (18,8)
   s.line('p1',(x,y),(x+3,y+2),(x+4,y+5),(x+8,y+5))
   s.line('p3',(x+5,y+6),(x+8,y+6))
  if variant==4:
   s.line('p1',(9,24),(14,25),(19,24));s.line('g2',(11,24),(12,23));s.dot('g1',15,24)
 else:
  for y in range(3,30,5):
   for x in range(3+(y//5)%2*4,26,11):
    z=rng.randrange(3,8)
    s.line('w2',(x,y),(min(29,x+z),y))
    if (x+y)%3==0:s.dot('w3',x+1,y)
 return s

assets={'quay-house':quay_house,'wind-tower':wind_tower,'sailboat':skiff,'olive':olive,'fish-stall':stall,
        'ceramics':ceramics,'rug':carpet,'lantern':lantern,'jetty':jetty,'sea-wall':sea_wall}
def main():
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('output',nargs='?',type=Path,default=Path('output/caspian-pixels'))
 parser.add_argument('--facades',type=Path,default=Path(__file__).with_name('facades.json'))
 args=parser.parse_args()
 recipes=json.loads(args.facades.read_text(encoding='utf8'))
 if not isinstance(recipes,dict) or not 1<=len(recipes)<=12:
  raise ValueError('Choose 1–12 facade recipes')
 for name,spec in recipes.items():
  if not name or not name.isascii() or len(name)>48 or any(c not in 'abcdefghijklmnopqrstuvwxyz0123456789-' for c in name):
   raise ValueError('Choose a lowercase filename-safe facade name')
  check_facade_spec(spec)
 for mood in ('day','dusk'):
  folder=args.output/mood;folder.mkdir(parents=True,exist_ok=True)
  for name,fn in assets.items():fn().png(mood,folder/(name+'.png'))
  for name in ('sand','water'):terrain(name).png(mood,folder/(name+'.png'))
  for i in range(1,7):terrain('sand',i).png(mood,folder/f'sand-{i}.png')
  moduleDir=folder/'facades';moduleDir.mkdir(exist_ok=True)
  for name,spec in recipes.items():
   full,layers=facade_layers(spec)
   full.png(mood,folder/(name+'.png'))
   for index,(label,image) in enumerate(layers.items()):
    image.png(mood,moduleDir/(name+'-'+str(index)+'.png'))
 (args.output/'palette.json').write_text(json.dumps({k:{'day':'#'+a,'dusk':'#'+b} for k,a,b in ROLES},indent=2)+'\n')

if __name__=='__main__':
 main()
