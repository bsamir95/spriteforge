"""Validation-only hypothetical category declaration, no model or threshold fitting.
A human-selected allowed material list would be coarse input; here the ideal list
is simulated from the reviewed labels, not actual user clicks or blind inference.
"""
import argparse,importlib.util,json
from pathlib import Path
import numpy as np
HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('quality',HERE/'quality-context-pilot.py');q=importlib.util.module_from_spec(spec);spec.loader.exec_module(q)
v3=q.v3
def main():
 p=argparse.ArgumentParser();p.add_argument('native_dataset',type=Path);p.add_argument('research',type=Path);p.add_argument('out',type=Path);args=p.parse_args()
 manifest=q.read(q.ROOT/'manifest.json')
 selection=q.read(args.research/'selection-before-test.json');kind=selection['chosen'];model=q.read(args.research/(kind+'-weights.json'))
 # Only validation examples. No new test pixel files used.
 native=[r for r in q.external.native_train_val(args.native_dataset) if r[0]['split']=='validation']
 rows=q.convert(native+q.load_new(manifest,{'validation'}),kind)
 assert q.TEST_EXAMPLE_DECODES==0
 all_y=[];original=[];filtered=[];omitted=[];details=[]
 for item,im,lbl,f,known in rows:
  y=lbl[known];p=v3.probabilities(f[known],model)
  pred=v3.selective(p,model['threshold'],model['margin'])
  # Simulated ideal user declaration of material types only, no pixel positions
  # or mask shapes. Reject disallowed labels, never renormalize or recategorize.
  allowed=np.unique(y[y<6]);cand=pred.copy();cand[~np.isin(cand,allowed)]=6
  less=allowed[1:]  # negative experiment: incomplete user declaration.
  missing=pred.copy();missing[~np.isin(missing,less)]=6
  assert np.all((cand==6)|(cand==pred)) and np.all((missing==6)|(missing==pred))
  details.append({'name':item['name'],'domain':item.get('domain','native'),
    'simulatedAllowedMaterials':[v3.CLASSES[k] for k in allowed],
    'omittedMaterial':v3.CLASSES[allowed[0]] if len(allowed) else None,
    'baseline':v3.metrics(y,pred),'guidedCategoryFilter':v3.metrics(y,cand),
    'incompleteDeclaration':v3.metrics(y,missing)})
  all_y.append(y);original.append(pred);filtered.append(cand);omitted.append(missing)
 y=np.concatenate(all_y)
 report={'status':'validation-only-simulated-hints','policy':'Simulated ideal user list (known material classes present, no positions). Original confidence/margin frozen; only reject disallowed classifications. Not autonomous recognition, no new user study; no test pixels read, no model tuned.',
         'model':kind,'modelSha256':q.sha((args.research/(kind+'-weights.json')).read_bytes()),'threshold':model['threshold'],'margin':model['margin'],
         'testExampleRastersDecoded':q.TEST_EXAMPLE_DECODES,'baseline':v3.metrics(y,np.concatenate(original)),
         'categoryFilter':v3.metrics(y,np.concatenate(filtered)),'incompleteDeclaration':v3.metrics(y,np.concatenate(omitted)),'images':details}
 with args.out.open('x') as f:f.write(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
 print(json.dumps({k:report[k] for k in ('baseline','categoryFilter','incompleteDeclaration')},indent=2))
if __name__=='__main__':main()
