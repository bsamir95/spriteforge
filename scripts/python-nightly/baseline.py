"""Measure the locked v2 native material corpus with the existing Python inspector."""
import argparse
import base64
import importlib.util
import json
from pathlib import Path
import numpy as np
import cv2

parser = argparse.ArgumentParser()
parser.add_argument("dataset", type=Path)
parser.add_argument("output", type=Path)
args = parser.parse_args()
cv2.setNumThreads(1)
worker_path = Path(__file__).resolve().parents[2] / "plugins/python-analysis/worker.py"
spec = importlib.util.spec_from_file_location("spriteforge_worker", worker_path)
worker = importlib.util.module_from_spec(spec)
spec.loader.exec_module(worker)
dataset = json.loads((args.dataset / "dataset.json").read_text())
records = []
for item in dataset["examples"]:
    source = json.loads((args.dataset / item["file"]).read_text())
    image = np.frombuffer(base64.b64decode(source["rgba"], validate=True), dtype=np.uint8).reshape(source["height"],source["width"],4)
    report, _ = worker.summarize(image, 128, np, cv2)
    records.append({"name":item["name"],"family":item["group"],"split":item["split"],"sourceProjectSha256":item["sourceProjectSha256"],"rgbaSha256":item["rgbaSha256"],"width":source["width"],"height":source["height"],**{k:report[k] for k in ("visible","opaque","partialAlpha","components8","holes4","perimeterEdges","bounds","baselineY","paletteColors")}})
assert len({r["rgbaSha256"] for r in records}) == len(records) >= 20
args.output.write_text(json.dumps({"source":"manifest-v2.json: exposed diagnostic corpus, not a new blind holdout","nativeAssetCount":len(records),"families":len({r["family"] for r in records}),"records":records},indent=2)+"\n")
print(f"{len(records)} native assets, {len({r['family'] for r in records})} families")
