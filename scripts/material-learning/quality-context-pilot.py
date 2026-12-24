"""Quality Pro: same source-disjoint data, local vs unlabeled shape context.
Only train/validation images are read before model/threshold selection.
Research-only; no runtime registration, no test-based tuning.
"""
import argparse,hashlib,importlib.util,json,os,sys
from pathlib import Path
os.environ['OPENBLAS_NUM_THREADS']='1';os.environ['OMP_NUM_THREADS']='1'
import cv2,numpy as np
HERE=Path(__file__).resolve().parent
def mod(name,file):
 spec=importlib.util.spec_from_file_location(name,HERE/file);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
v3=mod('v3_quality','train-v3.py')
external=mod('external_quality','external-data-pilot.py')
review=mod('review_quality','review-mask.py')
ROOT=Path('sample/material-learning-quality-pro')
MANIFEST_SHA='99af03153eff1efa29e12e147055c834fc74904d261e6a427b0da38525df5fb9'
sha=lambda b:hashlib.sha256(b).hexdigest()
TEST_EXAMPLE_DECODES=0
def read(p):return json.loads(p.read_text())
def source_image(p):
 im=cv2.imread(str(p),cv2.IMREAD_UNCHANGED)
 assert im is not None and im.dtype==np.uint8 and im.ndim==3 and im.shape[2]==4
 return cv2.cvtColor(im,cv2.COLOR_BGRA2RGBA)
def load_new(manifest,splits):
 global TEST_EXAMPLE_DECODES
 rows=[];seen=set()
 for item in manifest['examples']:
  if item['split'] not in splits:continue
  src=manifest['domains'][item['authorDomain']]
  assert src['split']==item['split'] and item['family'].startswith(item['authorDomain']+'/')
  p,mask=Path(item['image']),Path(item['reviewMask'])
  assert p.is_relative_to(ROOT/'examples') and mask.is_relative_to(ROOT/'review-masks')
  assert sha(p.read_bytes())==item['pngSha256'] and sha(mask.read_bytes())==item['maskSha256']
  if item['split']=='test':TEST_EXAMPLE_DECODES+=1
  rgba=source_image(p);lbl=review.import_mask(mask,rgba)
  assert sha(rgba.tobytes())==item['rgbaSha256'] and sha(lbl.tobytes())==item['labelsSha256']
  assert item['rgbaSha256'] not in seen;seen.add(item['rgbaSha256'])
  known=lbl<7
  meta={**item,'group':item['family'],'name':item['id'],'evidenceKind':'external-native-reviewed','domain':item['authorDomain']}
  rows.append((meta,rgba,lbl,v3.features(rgba),known))
 return rows
def original_train_validation(path):
 native=external.native_train_val(path)
 old=read(Path('sample/material-data-pro/manifest.json'))
 # Old DawnLike test is omitted entirely, even from image loading.
 old={**old,'examples':[r for r in old['examples'] if r['split']=='train']}
 crawl=external.src_rows(old)
 return native+crawl

def context_features(rgba):
 """All descriptors depend only on native RGBA, never material masks/clicks.
 Global shape/canvas cues, local component positions, color abundance, object Lab
 distribution, preserve native scale. Opaque atlas backgrounds remain opaque:
 this limitation is visible in source manifest; no ground truth background leak.
 """
 base=v3.features(rgba);h,w=rgba.shape[:2]
 opaque=rgba[...,3]>0;yy,xx=np.indices((h,w),dtype=np.float32)
 mask=opaque.astype(np.float32);N=max(int(opaque.sum()),1)
 y,x=np.where(opaque);x0,x1=(int(x.min()),int(x.max())) if x.size else (0,max(w-1,0));y0,y1=(int(y.min()),int(y.max())) if y.size else (0,max(h-1,0))
 bw,bh=x1-x0+1,y1-y0+1
 u=np.clip((xx-x0)/max(bw-1,1),0,1);v=np.clip((yy-y0)/max(bh-1,1),0,1)
 rgb=rgba[...,:3].astype(np.float32)/255
 lab=cv2.cvtColor(rgb,cv2.COLOR_RGB2LAB)/np.array([100,128,128],np.float32)
 mean=lab[opaque].mean(0) if x.size else np.zeros(3,np.float32)
 std=lab[opaque].std(0) if x.size else np.zeros(3,np.float32)
 packed=(rgba[...,0].astype(np.uint32)<<16)|(rgba[...,1].astype(np.uint32)<<8)|rgba[...,2].astype(np.uint32)
 colorFrequency=np.zeros((h,w),np.float32)
 palette,inv,count=np.unique(packed[opaque],return_inverse=True,return_counts=True)
 if x.size:colorFrequency[opaque]=count[inv]/N
 comps,ids,stats,centroids=cv2.connectedComponentsWithStats(opaque.astype(np.uint8),8)
 area=np.zeros((h,w),np.float32);cu=np.zeros_like(area);cv=np.zeros_like(area)
 if comps>1:
  ys,xs=np.where(opaque);k=ids[ys,xs]
  area[ys,xs]=stats[k,4]/N
  cu[ys,xs]=(xs-stats[k,0])/np.maximum(stats[k,2]-1,1)
  cv[ys,xs]=(ys-stats[k,1])/np.maximum(stats[k,3]-1,1)
 def constant(vv):return np.full((h,w),vv,np.float32)
 context=np.stack([u,v,np.sqrt((u-.5)**2+(v-.5)**2),
  np.broadcast_to(mask.mean(1)[:,None],(h,w)),np.broadcast_to(mask.mean(0)[None,:],(h,w)),
  constant(N/(bw*bh)),constant(np.clip(np.log(bw/bh),-3,3)/3),area,cu,cv,colorFrequency,constant(min(len(palette),128)/128),
  *[constant(j) for j in mean],*[constant(j) for j in std],*[lab[...,i]-mean[i] for i in range(3)]],axis=2)
 return np.concatenate([base,context],axis=2).astype(np.float32)
def convert(rows,kind):
 if kind=='local':return rows
 return [(r[0],r[1],r[2],context_features(r[1]),r[4]) for r in rows]
def assess_rows(rows,model,split):
 x,y,_=v3.stack(rows,split);prob=v3.probabilities(x,model)
 return {'raw':v3.metrics(y,prob.argmax(axis=1)),'accepted':v3.metrics(y,v3.selective(prob,model['threshold'],model['margin']))}
def holdout_slices(rows,model):
 domains={}
 for r in rows:
  domains.setdefault(r[0]['domain'],[]).append(r)
 slices={d:assess_rows(q,model,'test') for d,q in domains.items()}
 per=[]
 for item,rgba,lbl,f,known in rows:
  pro=v3.probabilities(f.reshape(-1,f.shape[-1]),model)
  pred=v3.selective(pro,model['threshold'],model['margin']).reshape(lbl.shape)
  unknown=(rgba[...,3]==255)&~known
  per.append({'id':item['id'],'domain':item['domain'],'family':item['family'],'metrics':v3.metrics(lbl[known],pred[known]),
              'unassessedOpaque':int(unknown.sum()),'unassessedAccepted':int(np.count_nonzero(unknown&(pred<6)))})
 return {'overall':assess_rows(rows,model,'test'),'bySource':slices,'perImage':per,
         'sourceBalancedAcceptedPrecision':float(np.mean([v['accepted']['acceptedAccuracy'] for v in slices.values()])),
         'sourceBalancedCoverage':float(np.mean([v['accepted']['coverage'] for v in slices.values()])),
         'sourceBalancedRawMacroF1':float(np.mean([v['raw']['macroF1'] for v in slices.values()]))}
def fit_candidate(training,kind,out):
 rows=convert(training,kind)
 x,y,g=v3.stack(rows,'train');vx,vy,_=v3.stack(rows,'validation')
 model,history=v3.train(x,y,g,vx,vy)
 (threshold,margin,val),cal=v3.calibrate(vy,v3.probabilities(vx,model))
 model.update(threshold=threshold,margin=margin,status='research-only',featureVersion=1 if kind=='local' else 2)
 # Selection uses equal weight for existing native validation and NEW artist
 # validation, not the larger native pixel count; no blind test involved.
 native=[r for r in rows if r[0]['split']=='validation' and r[0].get('domain') is None]
 wareya=[r for r in rows if r[0]['split']=='validation' and r[0].get('domain')=='wareya']
 domains={'native':assess_rows(native,model,'validation'),'wareya':assess_rows(wareya,model,'validation')}
 balanced=float(np.mean([d['raw']['macroF1']-.20*(d['raw']['unsupportedFalseAcceptance'] or 0) for d in domains.values()]))
 w=out/(kind+'-weights.json');w.write_text(json.dumps(model,separators=(',',':'))+'\n')
 report={'featureCount':int(x.shape[1]),'weightsSha256':sha(w.read_bytes()),'history':history,'epoch':model['epoch'],
         'threshold':threshold,'margin':margin,'calibrationPassed':cal,'validationCombined':val,
         'validationByDomain':domains,'validationSelectionScore':balanced}
 return model,report
def board(rows,model,path):
 cols=3;cw,ch=270,132
 top=np.full((70,cw*cols,3),[28,30,35],np.uint8)
 cv2.putText(top,'Frozen external author holdout | research-only',(10,20),cv2.FONT_HERSHEY_SIMPLEX,.58,(240,240,240),1,cv2.LINE_AA)
 cv2.putText(top,'Clodo and Pixelandbeans CC BY 4.0; NettySvit / stealthix CC0. Native crops + masks, no art reconstruction.',(10,37),cv2.FONT_HERSHEY_SIMPLEX,.38,(220,220,220),1,cv2.LINE_AA)
 for i,c in enumerate(v3.OUTPUTS):
  x=10+i*110;top[47:57,x:x+10]=v3.COLORS[i];cv2.putText(top,c,(x+15,57),cv2.FONT_HERSHEY_SIMPLEX,.36,(240,240,240),1)
 tiles=[top]
 for start in range(0,len(rows),cols):
  row=np.full((ch,cw*cols,3),[28,30,35],np.uint8)
  for j,(item,im,lbl,f,known) in enumerate(rows[start:start+cols]):
   pro=v3.probabilities(f.reshape(-1,f.shape[-1]),model)
   pred=v3.selective(pro,model['threshold'],model['margin']).reshape(lbl.shape).astype(np.uint8);pred[~known]=255
   a=im[...,3:]/255.;bg=np.full(im.shape[:2]+(3,),[28,30,35],np.uint8);orig=(im[...,:3]*a+bg*(1-a)).astype(np.uint8)
   x=j*cw+5;cv2.putText(row,item['id'][:32],(x,17),cv2.FONT_HERSHEY_SIMPLEX,.41,(240,240,240),1)
   for k,v in enumerate((orig,v3.view_labels(lbl),v3.view_labels(pred))):
    s=max(1,min(5,82//max(v.shape[:2])));vis=cv2.resize(v,None,fx=s,fy=s,interpolation=cv2.INTER_NEAREST);xx=x+k*88
    row[35:35+vis.shape[0],xx:xx+vis.shape[1]]=vis;cv2.putText(row,['Original','Reviewed','Prediction'][k],(xx,30),cv2.FONT_HERSHEY_SIMPLEX,.30,(235,235,235),1)
  tiles.append(row)
 assert cv2.imwrite(str(path),cv2.cvtColor(np.vstack(tiles),cv2.COLOR_RGB2BGR))
def main():
 p=argparse.ArgumentParser();p.add_argument('native_dataset',type=Path);p.add_argument('out',type=Path);args=p.parse_args();args.out.mkdir(parents=True,exist_ok=False)
 raw=(ROOT/'manifest.json').read_bytes();assert sha(raw)==MANIFEST_SHA;manifest=json.loads(raw)
 for f in manifest['files'].values():assert sha(Path(f['path']).read_bytes())==f['sha256']
 existing=original_train_validation(args.native_dataset);training=existing+load_new(manifest,{'train','validation'})
 oldv3=read(Path('sample/material-learning-pro/research-v3/weights.json'));previous=read(Path('sample/material-data-pro/research/weights.json'))
 models={};reports={}
 for kind in ('local','context'):models[kind],reports[kind]=fit_candidate(training,kind,args.out)
 # Frozen before accessing test image/label files; candidate ranking only
 # uses validation calibration status and domain-balanced raw F1/leakage score.
 chosen=max(reports,key=lambda k:(reports[k]['calibrationPassed'],reports[k]['validationSelectionScore']))
 assert TEST_EXAMPLE_DECODES==0
 selection={'chosen':chosen,'rule':'validation calibration status, then mean(native,wareya) raw macroF1 - .2 unsupported false acceptance',
            'models':{k:{x:r[x] for x in ['validationSelectionScore','calibrationPassed','threshold','margin','weightsSha256']} for k,r in reports.items()},
            'testExampleRastersDecodedBeforeSelection':TEST_EXAMPLE_DECODES,'originalSourceHashesVerifiedBeforeFit':True,'manifestSha256':MANIFEST_SHA}
 (args.out/'selection-before-test.json').write_text(json.dumps(selection,indent=2)+'\n')
 test=load_new(manifest,{'test'})
 assert TEST_EXAMPLE_DECODES==len(test)
 assert not set(r[0]['rgbaSha256'] for r in training)&set(r[0]['rgbaSha256'] for r in test)
 diagnostic=read(ROOT/'diagnostics/manifest.json')
 assert not set(r['rgbaSha256'] for r in diagnostic['examples'])&set(r[0]['rgbaSha256'] for r in training+test)
 comparisons={'oldV3':holdout_slices(test,oldv3),'previousExternalEnriched':holdout_slices(test,previous),
              'local':holdout_slices(test,models['local']),'context':holdout_slices(convert(test,'context'),models['context'])}
 accepted=comparisons[chosen]['overall']['accepted'];rawmetrics=comparisons[chosen]['overall']['raw'];gate=v3.GATE
 new_support={s:{c:len({r['family'] for r in manifest['examples'] if r['split']==s and r['counts'][c]}) for c in v3.CLASSES} for s in ('train','validation','test')}
 source_support={s:{c:len({r['authorDomain'] for r in manifest['examples'] if r['split']==s and r['counts'][c]}) for c in v3.CLASSES} for s in ('train','validation','test')}
 checks={'validationCalibrated':reports[chosen]['calibrationPassed'],'acceptedAccuracy':accepted['acceptedAccuracy']>=gate['acceptedAccuracy'],
         'coverage':accepted['coverage']>=gate['coverage'],'rawMacroF1':rawmetrics['macroF1']>=gate['macroF1'],
         'acceptedRecallPerClass':all(accepted['perClass'][c]['recall']>=gate['acceptedRecallPerClass'] for c in v3.CLASSES),
         'unsupportedFalseAcceptance':accepted['unsupportedFalseAcceptance']<=gate['unsupportedFalseAcceptanceMax'],
         'independentNewTestFamilies':all(v>=2 for v in new_support['test'].values()),
         'independentNewTestAuthors':all(v>=2 for v in source_support['test'].values())}
 report={'status':'research-only','manifestSha256':MANIFEST_SHA,'selection':selection,'gate':gate,'gateChecks':checks,
         'newFamilySupport':new_support,'newAuthorSupport':source_support,'candidates':reports,'comparisonsOnSameUntouchedTest':comparisons,
         'newExamples':{s:{'images':sum(r['split']==s for r in manifest['examples']),'families':len({r['family'] for r in manifest['examples'] if r['split']==s}),
             'materialPixels':sum(sum(r['counts'][c] for c in v3.CLASSES) for r in manifest['examples'] if r['split']==s),
             'unsupportedPixels':sum(r['counts']['out-of-scope'] for r in manifest['examples'] if r['split']==s),
             'unassessedOpaque':sum(r['unassessedOpaque'] for r in manifest['examples'] if r['split']==s)} for s in ('train','validation','test')}}
 (args.out/'evaluation.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
 board(convert(test,chosen),models[chosen],args.out/'holdout.png')
 print(json.dumps({'selection':selection,'gateChecks':checks,'newExamples':report['newExamples'],'newFamilySupport':new_support,
      'metrics':{k:{'rawAccuracy':v['overall']['raw']['rawMaterialAccuracy'],'rawF1':v['overall']['raw']['macroF1'],
         'precision':v['overall']['accepted']['acceptedAccuracy'],'coverage':v['overall']['accepted']['coverage'],
         'unsupportedFalseAcceptance':v['overall']['accepted']['unsupportedFalseAcceptance'],
         'sourceBalancedPrecision':v['sourceBalancedAcceptedPrecision'],'sourceBalancedCoverage':v['sourceBalancedCoverage']} for k,v in comparisons.items()}},indent=2))
if __name__=='__main__':main()
