"""Export editable native material-mask PNGs without replacing any source."""
import argparse, importlib.util, json, hashlib
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument("output",type=Path);args=p.parse_args()
here=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location("pilot",here/"external-data-pilot.py");pilot=importlib.util.module_from_spec(spec);spec.loader.exec_module(pilot)
manifest=pilot.readjson(pilot.ROOT/"manifest.json")
rows=pilot.src_rows(manifest)
args.output.mkdir(parents=True,exist_ok=False)
records=[]
for item,img,labels,_,_ in rows:
    mask=args.output/(item["id"]+".png")
    pilot.review_mask.export_mask(mask,labels)
    restored=pilot.review_mask.import_mask(mask,img)
    assert (restored==labels).all()
    records.append({"id":item["id"],"sourceSha256":item["sha256"],"maskFile":mask.name,"maskSha256":hashlib.sha256(mask.read_bytes()).hexdigest(),"counts":item["counts"],"unsupported":item["unsupported"],"unassessedOpaque":item["unassessedOpaque"],"status":"reviewable-annotation-not-model-prediction"})
(args.output/"catalog.json").write_text(json.dumps({"palette":{k:list(map(int,v)) for k,v in zip(pilot.review_mask.LABELS,pilot.review_mask.COLORS)},"unknownAlpha":0,"records":records},indent=2)+"\n")
print(len(records),"editable native masks; exact import/export round trip")
