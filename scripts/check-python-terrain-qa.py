"""Actual existing SpriteForge native map proof, no renderer or source modification."""
import argparse
import hashlib
import json
import sys
import time
import unittest
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'plugins/python-analysis'))
from terrain_qa import analyze_terrain, MAX_EDGE_EXAMPLES

SAMPLE = ROOT / 'sample/asset-production-pro/pilot11-quiet-materials'


def sha_file(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def read_native(path):
    raw = cv2.imread(str(path), cv2.IMREAD_UNCHANGED)
    if raw is None or raw.ndim != 3 or raw.shape[-1] != 4:
        raise RuntimeError(f'Native RGBA PNG expected: {path}')
    return cv2.cvtColor(raw, cv2.COLOR_BGRA2RGBA)


def bounded_report(rgba):
    before = hashlib.sha256(rgba.tobytes()).hexdigest()
    report = analyze_terrain(rgba, 32)
    assert hashlib.sha256(rgba.tobytes()).hexdigest() == before
    return report


def combined_crops(path):
    raster = read_native(path)
    assert raster.shape == (1024, 1024, 4)
    quadrants = []
    for y in (0, 512):
        for x in (0, 512):
            report = bounded_report(raster[y:y+512, x:x+512])
            quadrants.append({'origin': [x, y], **report})
    offsets = []
    for off in range(len(quadrants[0]['repetition']['offsets'])):
        values = [q['repetition']['offsets'][off] for q in quadrants]
        v = {'offsetTiles': values[0]['offsetTiles']}
        for key in ('opaquePairs', 'informativePairs', 'exactPairs', 'informativeExactPairs', 'patternPairs', 'nearNonExactPairs'):
            v[key] = sum(a[key] for a in values)
        v['exactFraction'] = round(v['exactPairs']/v['opaquePairs'], 6) if v['opaquePairs'] else None
        v['patternFraction'] = round(v['patternPairs']/v['informativePairs'], 6) if v['informativePairs'] else None
        v['patternFractionOfOpaquePairs'] = round(v['patternPairs']/v['opaquePairs'], 6) if v['opaquePairs'] else None
        offsets.append(v)
    return {'source': str(path.relative_to(ROOT)), 'sourceSha256': sha_file(path),
            'width': 1024, 'height': 1024, 'nativeTileSize': 32,
            'cropCoveragePixels': 1024**2,
            'cropBoundaryNote': 'pairs/segments crossing 512-pixel quadrant borders are not evaluated',
            'offsets': offsets,
            'edgeSegmentsChecked': sum(q['gridEdgeCandidates']['segmentsChecked'] for q in quadrants),
            'gridCandidates': sum(q['gridEdgeCandidates']['candidateSegments'] for q in quadrants),
            'quadrants': quadrants}


def controlled():
    path = SAMPLE/'soil-sand-large-varied.png'
    native = read_native(path)[:512, :512].copy()
    brighter = native.copy()
    brighter[:, 256:, :3] = np.clip(brighter[:, 256:, :3].astype(np.int16)+50, 0, 255)
    subtle = native.copy()
    subtle[:, 256:, :3] = np.clip(subtle[:, 256:, :3].astype(np.int16)+12, 0, 255)
    source_tile = SAMPLE/'quiet-soil-a.png'
    tile = read_native(source_tile)
    clone = np.tile(tile, (4, 4, 1))
    near = clone.copy()
    for y in range(4):
        for x in range(4):
            # Tiny unique one-channel change breaks exact hash, not motif identity.
            near[y*32+15, x*32+15, 0] = (int(near[y*32+15, x*32+15, 0])+1+y*4+x)%256
    return {'native': native, 'brightnessSplit': brighter,
            'subtleSplit': subtle, 'nearClone': near, 'exactClone': clone}, {
                'sources': [{'path': str(p.relative_to(ROOT)), 'sha256': sha_file(p)} for p in (path, source_tile)],
                'brightnessSplit': {'operation': 'clip(RGB+50) on x>=256', 'expectedBoundarySegments': 16},
                'subtleSplit': {'operation': 'clip(RGB+12) on x>=256', 'expectedBoundarySegments': 16},
                'nearClone': {'operation': 'repeat native tile then unique 1–16 red-channel increments at each center'}}


class TerrainTests(unittest.TestCase):
    def test_real_maps_and_controlled_false_negative(self):
        data, _ = controlled()
        original = bounded_report(data['native'])['gridEdgeCandidates']
        changed = bounded_report(data['brightnessSplit'])['gridEdgeCandidates']
        self.assertEqual(original['candidateSegments'], 0)
        self.assertEqual(changed['candidateSegments'], 16)
        self.assertEqual(changed['segmentsChecked'], 480)
        self.assertEqual(bounded_report(data['subtleSplit'])['gridEdgeCandidates']['candidateSegments'], 16)
        below=data['native'].copy()
        below[:,256:,:3]=np.clip(below[:,256:,:3].astype(np.int16)+8,0,255)
        self.assertEqual(bounded_report(below)['gridEdgeCandidates']['candidateSegments'],0)
        self.assertEqual(len(changed['examples']), MAX_EDGE_EXAMPLES)
        self.assertTrue(all(x['axis']=='vertical' and x['gridPixel']==256 for x in changed['examples']))
        # Transpose proves direction is not an x-only special case.
        rotated=bounded_report(data['brightnessSplit'].transpose(1,0,2))['gridEdgeCandidates']
        self.assertEqual(rotated['candidateSegments'], 16)
        self.assertTrue(all(x['axis']=='horizontal' and x['gridPixel']==256 for x in rotated['examples']))
        original=bounded_report(data['exactClone'])['repetition']['offsets'][0]
        changed=bounded_report(data['nearClone'])['repetition']['offsets'][0]
        self.assertEqual(original['exactPairs'], 12)
        self.assertEqual(changed['exactPairs'], 0)
        self.assertEqual(changed['nearNonExactPairs'], 12)
        self.assertEqual(changed['patternFraction'], 1)

    def test_real_maps_quality_comparison(self):
        for material in ('soil-sand', 'stone-gravel'):
            a = combined_crops(SAMPLE/f'{material}-large-primary.png')
            b = combined_crops(SAMPLE/f'{material}-large-varied.png')
            self.assertTrue(all(x['opaquePairs']>0 for x in a['offsets']))
            self.assertLess(b['offsets'][0]['exactFraction'], a['offsets'][0]['exactFraction'])
            self.assertLess(b['offsets'][0]['patternFraction'], a['offsets'][0]['patternFraction'])
            self.assertEqual(a['edgeSegmentsChecked'],1920)
            self.assertEqual(b['edgeSegmentsChecked'],1920)
            self.assertEqual(a['gridCandidates'],0)
            self.assertEqual(b['gridCandidates'],0)

    def test_flat_and_transparency_abstention(self):
        flat=np.full((64,64,4),255,np.uint8)
        result=bounded_report(flat)
        self.assertEqual(result['repetition']['informativeCells'],0)
        self.assertIsNone(result['repetition']['offsets'][0]['patternFraction'])
        self.assertEqual(result['repetition']['offsets'][0]['exactFraction'],1)
        flat[...,3]=0
        result=bounded_report(flat)
        self.assertIsNone(result['repetition']['offsets'][0]['exactFraction'])
        self.assertEqual(result['gridEdgeCandidates']['segmentsChecked'],0)
        self.assertEqual(result['gridEdgeCandidates']['segmentsSkipped'],4)
        self.assertEqual(result['gridEdgeCandidates']['candidateSegments'],0)

    def test_dimensions_and_repeatability(self):
        valid=np.zeros((32,64,4),np.uint8)
        for bad in (0,7,129,16.0,True, None):
            with self.assertRaises(ValueError):
                analyze_terrain(valid,bad)
        for bad in (valid[:,1:,:], valid[:15], valid[...,0], valid.astype(np.float32),
                    np.zeros((520,64,4),np.uint8)):
            with self.assertRaises(ValueError):
                analyze_terrain(bad,8)
        self.assertEqual(analyze_terrain(valid,16),analyze_terrain(valid.copy(),16))
        self.assertLess(len(json.dumps(analyze_terrain(np.full((512,512,4),255,np.uint8),8))),12000)


def evidence(output):
    output.mkdir(parents=True, exist_ok=True)
    data, info = controlled()
    reports = {name: bounded_report(a) for name,a in data.items()}
    images = {}
    for name,a in data.items():
        path=output/f'{name}.png'
        if not cv2.imwrite(str(path),cv2.cvtColor(a,cv2.COLOR_RGBA2BGRA)):
            raise RuntimeError('PNG write failed')
        images[name]=sha_file(path)
    maps=[]
    for material in ('soil-sand','stone-gravel'):
        for v in ('primary','varied'):
            maps.append(combined_crops(SAMPLE/f'{material}-large-{v}.png'))
    result={'schema':1,'method':'opaque aligned crops, no semantic inference',
            'realNativeMaps': maps, 'controlled': {'inputs': info, 'reports': reports, 'renderedPngSha256': images},
            'limits':['not atlas-mask validation', 'intentional grid-aligned transitions may be candidates',
                      'no candidates does not prove visual quality', 'no automatic modifications']}
    (output/'evaluation.json').write_text(json.dumps(result,indent=2)+'\n')
    for row in maps:
        print(Path(row['source']).name, row['offsets'][0], 'grid candidates',row['gridCandidates'])
    print('Controlled baseline/corruption edge candidates:',reports['native']['gridEdgeCandidates']['candidateSegments'], reports['brightnessSplit']['gridEdgeCandidates']['candidateSegments'])


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',type=Path)
    args=parser.parse_args()
    before=time.perf_counter()
    result=unittest.TextTestRunner(verbosity=2).run(unittest.defaultTestLoader.loadTestsFromTestCase(TerrainTests))
    print(f'Terrain diagnostics verification: {time.perf_counter()-before:.3f}s')
    if not result.wasSuccessful():
        sys.exit(1)
    if args.output:
        evidence(args.output)
