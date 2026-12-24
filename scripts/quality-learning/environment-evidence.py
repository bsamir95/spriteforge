"""Reproducible environment candidate evidence. Only repository-authored assets.

This is technical candidate selection, not an artistic scorer or an auto-writer.
Use the real SDK fixture replay first for full mask/seam replay evidence.
"""
import argparse
import hashlib
import json
import sys
from pathlib import Path

import cv2
import numpy as np

ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'plugins/python-analysis'))
from terrain_qa import analyze_terrain

OUT=ROOT/'sample/quality-learning-pro/environment'
MATERIAL=ROOT/'sample/asset-production-pro/pilot11-quiet-materials'
NATURE=ROOT/'sample/nature-pro'
BUILD=ROOT/'sample/asset-production-pro/pilot21-town-buildings'
STYLE=ROOT/'sample/asset-production-pro/pilot20-style/style-profile.json'
REFERENCES=[
    {'url':'https://www.slynyrd.com/blog/2019/8/27/pixelblog-20-top-down-tiles','principle':'Conceal obvious repeats in quiet, consistent ground texture at gameplay scale.'},
    {'url':'https://www.slynyrd.com/blog/2023/3/26/pixelblog-43-top-down-tiles-part-2','principle':'Check the base texture on all four sides; use deliberate layer/edge variants.'},
    {'url':'https://www.slynyrd.com/blog/2018/2/15/pixelblog-2-texture','principle':'Treat texture as connected color clusters rather than adding orphan noise.'},
    {'url':'https://www.slynyrd.com/blog/2019/9/18/pixelblog-21-top-down-objects','principle':'Use believable silhouettes and separate shadows where useful for tile placement.'},
    {'url':'https://www.slynyrd.com/blog/2023/5/22/pixelblog-44-top-down-trees','principle':'Build distinctive visible branch/canopy clusters and deliberate ground contact.'},
    {'url':'https://www.slynyrd.com/blog/2018/3/14/pixelblog-3-graphical-projections-1','principle':'Maintain shared projection and lighting among objects.'},
    {'url':'https://lospec.com/pixel-art-tutorials/tags/clusters','principle':'Cluster-based pixel readability is a relevant practical study category; no borrowed image assets.'},
]
# Explicitly scoped to these calm base materials, not universal limits for all art.
CALM_LIMITS={'exactAdjacentFractionMax':.40,'nearPatternAdjacentFractionMax':.55,
             'highContrastNeighborFractionMax':.04,'orphanFractionMax':.015,
             'gridEdgeCandidatesMax':0,'variantInteriorDistinctPixelsMin':40}


def file_sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def rgba_sha(a):return hashlib.sha256(a.tobytes()).hexdigest()
def rel(p):return str(Path(p).resolve().relative_to(ROOT))
def proof_ref(path):return {'path':rel(path),'sha256':file_sha(path)}
def read_json(p):return json.loads(Path(p).read_text())
def write_json(p,v):Path(p).write_text(json.dumps(v,indent=2,ensure_ascii=False)+'\n')
def read_native(p):
    a=cv2.imread(str(p),cv2.IMREAD_UNCHANGED)
    if a is None or a.ndim!=3 or a.shape[2]!=4:raise ValueError(f'expected RGBA PNG: {p}')
    return cv2.cvtColor(a,cv2.COLOR_BGRA2RGBA)
def write_png(p,a):
    if not cv2.imwrite(str(p),cv2.cvtColor(a,cv2.COLOR_RGBA2BGRA)):raise RuntimeError('write failed')
def colors(a):
    return sorted('#'+''.join(f'{int(v):02x}' for v in c) for c in np.unique(a[a[...,3]>0,:3],axis=0))
def palette_ok(a,palette):return set(colors(a))<=set(c.lower() for c in palette)
def artifact(p):
    a=read_native(p)
    return {'path':rel(p),'pngSha256':file_sha(p),'rgbaSha256':rgba_sha(a),'width':a.shape[1],'height':a.shape[0]}
def source(p,rights):
    return {'path':rel(p),'sha256':file_sha(p),'license':'repository-original','rightsReviewed':True,'rightsEvidence':proof_ref(rights)}
def scalar(v):return round(float(v),6)


def texture_noise(a):
    """Every valid 4-connected opaque pair; >25 RGB Euclidean is high contrast."""
    rgb=a[...,:3].astype(np.int16)
    mask=a[...,3]==255
    high=total=0
    iso=np.ones(mask.shape,bool)
    for axis in (0,1):
        b=np.moveaxis(rgb,axis,0);v=np.moveaxis(mask,axis,0)
        ok=v[1:]&v[:-1]; delta=b[1:]-b[:-1]
        high+=int(((np.linalg.norm(delta,axis=-1)>25)&ok).sum());total+=int(ok.sum())
        same=np.all(b[1:]==b[:-1],axis=-1)&ok
        e=np.moveaxis(iso,axis,0); e[1:]&=~same; e[:-1]&=~same
    return {'highNeighbors':high,'opaqueNeighbors':total,
            'highContrastNeighborFraction':scalar(high/total) if total else None,
            'orphanPixels':int((iso&mask).sum()),'opaquePixels':int(mask.sum()),
            'orphanFraction':scalar((iso&mask).sum()/mask.sum()) if mask.any() else None}


def perturb_noise(a,palette):
    """Controlled negative only: material-family palette noise on interiors."""
    before=rgba_sha(a); b=a.copy()
    rng=np.random.default_rng(1148)
    mask=rng.random(a.shape[:2])<.30
    yy,xx=np.indices(a.shape[:2]);mask&=(yy%32>=2)&(yy%32<30)&(xx%32>=2)&(xx%32<30)
    palette=np.array([[int(c[i:i+2],16) for i in (1,3,5)] for c in palette],np.uint8)
    # Existing proof's stone and gravel palettes are each ordered five-member families.
    for start in (0,5):
        p=palette[start:start+5]
        material=np.zeros(mask.shape,bool)
        for c in p:material|=np.all(a[...,:3]==c,axis=-1)
        select=material&mask
        b[select,:3]=p[rng.choice([0,3,4],size=int(select.sum()))]
    band=(yy%32<2)|(yy%32>=30)|(xx%32<2)|(xx%32>=30)
    assert np.array_equal(a[band],b[band]) and rgba_sha(a)==before
    return b,int(np.any(a!=b,axis=-1).sum())


def aggregate_terrain(a,out,id):
    assert a.shape==(1024,1024,4)
    artifacts=[]; reports=[]
    for y in (0,512):
        for x in (0,512):
            crop=a[y:y+512,x:x+512]
            p=out/f'{id}-{x}-{y}.png'
            write_png(p,crop); artifacts.append(artifact(p)); reports.append(analyze_terrain(crop,32))
    adjacent=[]
    for offset in (0,1):
        rows=[q['repetition']['offsets'][offset] for q in reports]
        sums={key:sum(q[key] for q in rows) for key in
              ('opaquePairs','informativePairs','exactPairs','patternPairs','nearNonExactPairs')}
        sums.update(offsetTiles=rows[0]['offsetTiles'],
                    exactFraction=scalar(sums['exactPairs']/sums['opaquePairs']),
                    patternFraction=scalar(sums['patternPairs']/sums['informativePairs']) if sums['informativePairs'] else None)
        adjacent.append(sums)
    return artifacts,{'adjacent':adjacent,'gridSegmentsChecked':sum(q['gridEdgeCandidates']['segmentsChecked'] for q in reports),
                      'gridCandidates':sum(q['gridEdgeCandidates']['candidateSegments'] for q in reports),
                      'noise':texture_noise(a),'palette':colors(a),'quadrantBoundariesExcluded':True}


def bind_record(out,id,category,family,group,src,records,palette,checks,metrics,notes,role='train'):
    # No self-issued 8.5+ art score. An independent numerical review is still
    # required by the shared reward gate before learning from any candidate.
    evidence=out/f'{id}.json'
    write_json(evidence,{'candidateId':id,'artifactRgbaSha256s':[a['rgbaSha256'] for a in records],
                         'checks':checks,'metrics':metrics,'visualReviewNotes':notes})
    return {'id':id,'category':category,'familyId':family,'groupId':group,'producerId':'spriteforge-native-fixture',
            'role':role,'source':src,'artifacts':records,
            'contract':{'allowedPalette':[c.lower() for c in palette],'alpha':'binary'},
            'checks':{key:{'passed':v['passed'],'evidence':proof_ref(evidence)} for key,v in checks.items()}}


def terrain_records(out,replay):
    fresh=read_json(replay/'quiet-extension-proof.json')
    historical=read_json(MATERIAL/'quiet-extension-proof.json')
    palette=historical['palette']; result=[]; details={}
    for pair in ('stone-gravel','soil-sand'):
        val=next(x for x in fresh['maps'] if x['pair']==pair)
        old=next(x for x in historical['maps'] if x['pair']==pair)
        assert val==old
        # Current execution of existing SDK validates every native transition.
        proof=val['largeValidation']
        assert proof['combinations']==256 and proof['unique']==47 and proof['pairsChecked']==400 and proof['seams']==0
        assert val['exactSamePathAlpha']
        pairpalette=palette[:10] if pair=='stone-gravel' else palette[10:]
        for variant in ('primary','varied')+ (('noise-control',) if pair=='stone-gravel' else ()):
            clean='primary' if variant=='primary' else 'varied'
            name=f'{pair}-large-{clean}.png'; path=MATERIAL/name
            assert file_sha(path)==file_sha(replay/name)
            a=read_native(path); mutation=None
            if variant=='noise-control':a,mutation=perturb_noise(a,palette)
            id=f'env-{pair}-{variant}'
            crops,m=aggregate_terrain(a,out,id)
            m['mapCropEvidence']=crops
            if variant=='noise-control':
                records=crops # explicit rejected raster-control, not art
            else:
                # Candidate assets are actual source tiles; scene crops bind
                # evaluation context but are not offered as a new tile.
                records=[artifact(MATERIAL/f'quiet-{material}-{form}.png') for material in pair.split('-')
                         for form in (('a','b') if variant=='varied' else ('a',))]
            m.update(controlledChangedPixels=mutation,technicalThresholds=CALM_LIMITS,
                     paletteExact=palette_ok(a,pairpalette),sourceReplayPngExact=True,
                     transitionProof={'rawSourceSha256':file_sha(path),'validation':proof,'pathAlphaUnchanged':val['exactSamePathAlpha'],
                                      'scope':'actual source-only SDK replay; controlled corruption not a valid new atlas'})
            m['variantInteriorDifferences']={k:fresh['variantDifferences'][k]['differentPixels'] for k in pair.split('-')} if variant=='varied' else {}
            t=m['noise']; low_repetition=all(q['exactFraction']<=CALM_LIMITS['exactAdjacentFractionMax'] and
                       q['patternFraction'] is not None and q['patternFraction']<=CALM_LIMITS['nearPatternAdjacentFractionMax']
                       for q in m['adjacent'])
            calm=t['highContrastNeighborFraction']<=CALM_LIMITS['highContrastNeighborFractionMax'] and t['orphanFraction']<=CALM_LIMITS['orphanFractionMax']
            checks={'seamContinuity':{'passed':m['gridCandidates']==0 and proof['seams']==0, 'note':'Grid jumps on current raster plus 400 source atlas joins.'},
                    'transitionValidity':{'passed':variant!='noise-control', 'note':'Fresh source replay verified 256 masks / 47 unique; noise-control raster not an atlas.'},
                    'textureRepetition':{'passed':bool(low_repetition and calm and m['paletteExact']),'lowRepetitionPassed':bool(low_repetition),
                                         'calmTexturePassed':bool(calm),'palettePassed':m['paletteExact']}}
            # Reducing repetition alone must not reward random speckle.
            m['technicalAll']=all(q['passed'] for q in checks.values())
            details[id]=m
            notes=({'nativeReadability':'Grid rhythm visible, quiet base leaves room for props; primary-only pattern too uniform.',
                    'actual1x':'512×512 native crop reviewed; map topology unchanged.',
                    'verdict':'reject for this calm-style repeat target'} if variant=='primary' else
                   {'nativeReadability':'Calmer varied ground than repetitive primary; transition steps remain stylized; not commercial certification.',
                    'actual1x':'512×512 native crop reviewed; not an independent end-user/gameplay review.',
                    'verdict':'candidate only, needs independent review'} if variant=='varied' else
                   {'nativeReadability':'Artificial dense confetti control obliterates quiet material grouping despite palette lock.',
                    'actual1x':'Native control and unchanged candidate compared.',
                    'verdict':'reject'})
            result.append(bind_record(out,id,'terrain',pair,'env-calm-terrain',source(path,MATERIAL/'README.md'),
                                      records,pairpalette,checks,m,notes))
    return result,details


def sprite_metrics(a):
    opaque=a[...,3]>0
    ys,xs=np.nonzero(opaque)
    n,_,stats,_=cv2.connectedComponentsWithStats(opaque.astype(np.uint8),connectivity=8)
    area=int(opaque.sum())
    main=float(max(stats[1:,4])/area) if area else 0.
    bounds=[int(xs.min()),int(ys.min()),int(xs.max()),int(ys.max())] if area else None
    return {'boundsInclusive':bounds,'visiblePixels':area,'paletteColors':len(colors(a)),
            'partialAlpha':int(((a[...,3]>0)&(a[...,3]<255)).sum()),
            'mainComponentFraction':scalar(main),'components8':n-1,'noise':texture_noise(a)}


def object_record(out,id,category,family,path,rights,palette,expected,pivot,context,observations,extra=None):
    a=read_native(path); m=sprite_metrics(a); px,py=pivot
    x0,y0,x1,y1=m['boundsInclusive']
    grounded=bool(x0<=px<=x1 and y0<=py<=y1 and y1-py<=12)
    checks={'silhouetteReadability':{'passed':bool(m['mainComponentFraction']>=.85),'note':'Shape connectedness is a narrow technical proxy only; human readability review still required.'},
            'scaleConsistency':{'passed':[a.shape[1],a.shape[0]]==expected,'note':'Author native dimensions, no image resize.'},
            'materialConsistency':{'passed':palette_ok(a,palette) and m['partialAlpha']==0,'note':'Palette lock and binary alpha only; not semantic material proof.'},
            'grounding':{'passed':grounded,'note':'Declared pivot lands within visible bounds and <=12px from bottom; this is not collision/runtime proof.'}}
    m.update(expectedNativeDimensions=expected,declaredGroundPivot=pivot,context=proof_ref(context),scope='technical proxies only; no artistic score')
    if extra:m.update(extra)
    return bind_record(out,id,category,family,'env-objects',source(path,rights),[artifact(path)],palette,
                       checks,m,observations)


def object_records(out):
    d=read_json(NATURE/'nature-tree-rock-recipe.json')
    items=[]
    for name,slug,category,notes in (
       ('Meadow broadleaf','tree','vegetation',{'nativeReadability':'Canopy and trunk read clearly, contact shadow anchors the roots; repeated broad round crowns still geometric.', 'actual1x':'Native PNG and meadow context reviewed; no current mixed-town gameplay proof.', 'verdict':'candidate only'}),
       ('Meadow granite','rock','prop',{'nativeReadability':'Facets and ground contact legible; repeated similar light patches, modest naturalism.', 'actual1x':'Native PNG and neutral-meadow context reviewed.', 'verdict':'candidate only'})):
        q=d['assets'][name];path=NATURE/f'{slug}.png'
        assert file_sha(path)==q['pngSha256']
        pivot=[round(x*y) for x,y in zip(q['anchor'],(q['width'],q['height']))]
        items.append(object_record(out,f'env-native-{slug}',category,slug,path,NATURE/'README.md',d['palette'],
                    [q['width'],q['height']],pivot,NATURE/'nature-preview.png',notes,{'tileSize':d['tileSize'],'collision':q['collision'],'lighting':d['lighting']}))
    buildings=read_json(BUILD/'proof.json');palette=read_json(STYLE)['style']['palette']
    for q in buildings['records']:
        path=BUILD/(q['slug']+'.png');assert file_sha(path)==q['pngSha256']
        notes={'nativeReadability':'Legible roof/wall/entry; source family is still toy-like, user previously rejected generator-house art as premium.',
               'actual1x':'Native family board reviewed. No new exact gameplay scene for these three outputs in this task.',
               'verdict':'hold as generator examples; no golden/reward eligibility'}
        items.append(object_record(out,'env-building-'+q['slug'],'building','modular-town',path,
                        ROOT/'scripts/fixtures/asset-production/replay-pilot21-town-buildings.js',palette,
                        [q['width'],q['height']],q['pivot'],BUILD/'town-building-family-native.png',notes,
                        {'actorVisibleHeight':buildings['actorVisibleHeight'],'doorHeight':next(x['nativeHeight'] for x in q['openings'] if x['kind']=='door'),
                         'roomPlan':q['recipe']['plan'],'declaredPlacementVerified':q['canonicalPlacement'],'paletteProfile':proof_ref(STYLE)}))
    # structural family diversity measured natively, not just PNG-hash colors.
    assert len({json.dumps(q['metrics']['roomPlan'],sort_keys=True) for q in (read_json(out/(r['id']+'.json')) for r in items if r['category']=='building')})==3
    return items


def main():
    parser=argparse.ArgumentParser();parser.add_argument('--replay-dir',type=Path,required=True)
    parser.add_argument('--output',type=Path,default=OUT);args=parser.parse_args()
    out=args.output;out.mkdir(parents=True,exist_ok=True)
    terrain,details=terrain_records(out,args.replay_dir)
    objects=object_records(out)
    all_records=terrain+objects
    selected=[r['id'] for r in terrain if details[r['id']]['technicalAll']]
    assert set(selected)=={'env-stone-gravel-varied','env-soil-sand-varied'},selected
    noise=details['env-stone-gravel-noise-control']
    assert noise['paletteExact'] and all(q['exactFraction']==0 and q['patternFraction']==0 for q in noise['adjacent'])
    assert noise['gridCandidates']==0 and noise['noise']['highContrastNeighborFraction']>CALM_LIMITS['highContrastNeighborFractionMax']
    write_json(out/'candidates.json',{'schemaVersion':1,'groupLocks':{'env-calm-terrain':'train','env-objects':'train'},'candidates':all_records})
    write_json(out/'summary.json',{'references':REFERENCES,'thresholds':CALM_LIMITS,
               'technicalSelectedTerrain':selected,'goldenPromotion':False,
               'reviewStatus':'No numeric independent visual score supplied; all candidates remain quarantined.',
               'nativeMapReplay':'Fresh SDK fixture, four source maps byte exact, source atlas validation only.',
               'limits':['Only prior quiet material pairs; not universal thresholds.','Opaque map quadrants omit cross-quadrant pairs.',
                         'Object tests are narrow proxies; ground/scale context and artistic suitability require independent review.',
                         'Controlled negative is explicitly derived raster corruption, not a source asset.']})
    for r in terrain:
        m=details[r['id']]; print(r['id'],m['technicalAll'],m['adjacent'][0],m['noise'])
    print('Object technical candidates:',[(r['id'],all(v['passed'] for v in r['checks'].values())) for r in objects])
    print('Technical terrain selection:',selected,'; golden promotion: none')

if __name__=='__main__':main()
