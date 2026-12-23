"""No SpriteForge algorithm imported. Synthetic two-color actual map only;
measure physical transitions, not arbitrary color borders of real artwork.
"""
from PIL import Image
from pathlib import Path
from collections import defaultdict
import json,sys,statistics
FG=(168,117,88); BG=(78,97,70)
def runlens(lines):
 vals=[]
 for _,indices in lines.items():
  prev=None;count=0
  for k in sorted(indices):
   if prev is not None and k!=prev+1: vals.append(count);count=0
   count+=1;prev=k
  if count:vals.append(count)
 return vals
def report(p):
 im=Image.open(p).convert('RGB');w,h=im.size
 rows=[list(im.crop((0,y,w,y+1)).getdata()) for y in range(h)]
 assert all(v==FG or v==BG for r in rows for v in r)
 xlines=defaultdict(list);ylines=defaultdict(list)
 for y in range(h):
  for x in range(w):
   if x+1<w and rows[y][x]!=rows[y][x+1]:xlines[x+1].append(y)
   if y+1<h and rows[y][x]!=rows[y+1][x]:ylines[y+1].append(x)
 lengths=runlens(xlines)+runlens(ylines)
 total=sum(lengths)
 return {'mapW':w,'mapH':h,'foregroundPixels':sum(v==FG for r in rows for v in r),'boundaryPixels':total,'runs':len(lengths),'maxAxisRun':max(lengths),'meanAxisRun':round(statistics.mean(lengths),2),'lengthInRuns12Pct':round(100*sum(v for v in lengths if v>=12)/total,2),'lengthInRuns8Pct':round(100*sum(v for v in lengths if v>=8)/total,2)}
if __name__=='__main__':
 for p in sys.argv[1:]: print(Path(p).name,json.dumps(report(p)))
