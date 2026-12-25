"""Optional local, deterministic SpriteForge contour/animation analysis worker.
Reads one bounded JSON request on stdin; never opens a source image or URL.
"""
import base64
import hashlib
import json
import sys
from pathlib import Path

MAX_REQUEST = 6 * 1024 * 1024
MAX_PIXELS = 1024 * 1024
MAX_SIDE = 512
MAX_FRAMES = 8


def intersection_over_union(a, b, np):
    union = int(np.count_nonzero(a | b))
    return round(int(np.count_nonzero(a & b)) / union, 6) if union else None


def summarize(rgba, threshold, np, cv2):
    alpha = rgba[:, :, 3]
    mask = alpha >= threshold
    opaque = int(np.count_nonzero(alpha == 255))
    visible = int(np.count_nonzero(alpha))
    binary = np.ascontiguousarray(mask.astype(np.uint8))
    count, _, stats, centers = cv2.connectedComponentsWithStats(binary, connectivity=8)
    components = []
    # NumPy sorts the stats without creating a Python object per tiny speck.
    selected = np.lexsort((stats[1:,0],stats[1:,1],-stats[1:,4]))[:12] + 1
    for i in selected:
        x, y, w, h, area = map(int, stats[i])
        components.append({'bounds': [x, y, w, h], 'area': area,
                           'centroid': [round(float(v), 4) for v in centers[i]]})
    components.sort(key=lambda c: (-c['area'], c['bounds'][1], c['bounds'][0]))
    # Complement with 4-connectivity on a padded canvas: one outer region,
    # remaining regions are holes enclosed by the 8-connected silhouette.
    bg = np.ascontiguousarray(np.pad((~mask).astype(np.uint8), 1, constant_values=1))
    background_count, _ = cv2.connectedComponents(bg, connectivity=4)
    pad = np.pad(mask, 1, constant_values=False)
    perimeter = int(np.count_nonzero(pad[:, 1:] != pad[:, :-1]) + np.count_nonzero(pad[1:] != pad[:-1]))
    ys, xs = np.nonzero(mask)
    area = int(xs.size)
    bounds = [int(xs.min()), int(ys.min()), int(xs.max()-xs.min()+1), int(ys.max()-ys.min()+1)] if area else None
    centroid = [round(float(xs.mean()), 4), round(float(ys.mean()), 4)] if area else None
    # Exact color distribution; no semantic material identification is claimed.
    colors, frequencies = np.unique(rgba[:, :, :3][alpha > 0], axis=0, return_counts=True)
    order = np.argsort(-frequencies, kind='stable')[:16]
    palette = [{'color': '#'+''.join(f'{int(v):02x}' for v in colors[i]), 'pixels': int(frequencies[i])} for i in order]
    return {'visible': visible, 'opaque': opaque, 'partialAlpha': visible-opaque,
            'transparent': int(alpha.size-visible), 'silhouettePixels': area,
            'bounds': bounds, 'centroid': centroid, 'baselineY': int(ys.max()) if area else None,
            'components8': count-1, 'holes4': background_count-2, 'perimeterEdges': perimeter,
            'largestComponents': components[:12], 'leftRightSymmetryIoU': intersection_over_union(mask, np.fliplr(mask), np),
            'paletteColors': len(colors), 'dominantColors': palette}, mask


def run():
    import numpy as np
    import cv2
    cv2.setNumThreads(1)
    payload = sys.stdin.buffer.read(MAX_REQUEST+1)
    if len(payload)>MAX_REQUEST:
        raise ValueError('request budget')
    request = json.loads(payload)
    if not isinstance(request, dict):
        raise ValueError('request')
    if request == {'command': 'health'}:
        return {'protocol': 1, 'backend': 'opencv', 'python': '.'.join(map(str, sys.version_info[:3])),
                'opencv': cv2.__version__, 'numpy': np.__version__}
    command = request.get('command')
    if command == 'anatomy':
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        from anatomy_qa import analyze
        return analyze(request)
    if command == 'review':
        if set(request) != {'command', 'width', 'height', 'frames', 'options'}:
            raise ValueError('request')
    elif command != 'inspect' or set(request) != {'command', 'width', 'height', 'threshold', 'frames'}:
        raise ValueError('request')
    w, h = request['width'], request['height']
    threshold = request.get('threshold', 128)
    frames = request['frames']
    if not all(type(v) is int for v in (w, h, threshold)) or not (1<=w<=MAX_SIDE and 1<=h<=MAX_SIDE and 1<=threshold<=255):
        raise ValueError('dimensions')
    if not isinstance(frames, list) or not 1<=len(frames)<=MAX_FRAMES or w*h*len(frames)>MAX_PIXELS:
        raise ValueError('frame budget')
    reports, comparisons, seen = [], [], set()
    images, identities = [], []
    first_mask, first_report = None, None
    for f in frames:
        if not isinstance(f, dict) or set(f) != {'index', 'rgba', 'sha256'} or type(f['index']) is not int or not 0<=f['index']<=239 or f['index'] in seen:
            raise ValueError('frame')
        seen.add(f['index'])
        raw = base64.b64decode(f['rgba'], validate=True)
        if len(raw)!=w*h*4 or hashlib.sha256(raw).hexdigest()!=f['sha256']:
            raise ValueError('pixel data')
        rgba=np.frombuffer(raw, dtype=np.uint8).reshape((h,w,4))
        if command == 'review':
            images.append(rgba)
            identities.append({'index': f['index'], 'rgbaSha256': f['sha256']})
            continue
        report, mask=summarize(rgba, threshold, np, cv2)
        report.update(index=f['index'], rgbaSha256=f['sha256'])
        reports.append(report)
        if first_mask is None:
            first_mask, first_report=mask, report
        else:
            c0,c1=first_report['centroid'],report['centroid']
            b0,b1=first_report['baselineY'],report['baselineY']
            comparisons.append({'from':first_report['index'],'to':report['index'],
                                'silhouetteIoU':intersection_over_union(first_mask,mask,np),
                                'changedSilhouettePixels':int(np.count_nonzero(first_mask^mask)),
                                'centroidDelta':[round(c1[i]-c0[i],4) for i in range(2)] if c0 and c1 else None,
                                'baselineDelta':b1-b0 if b0 is not None and b1 is not None else None})
    if command == 'review':
        options = request['options']
        if not isinstance(options, dict):
            raise ValueError('options')
        mode = options.get('mode')
        # Under isolated (-I) execution, explicitly add ONLY the trusted sibling
        # module directory. No user-supplied imports, paths, or code.
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        if mode == 'grid' and set(options) == {'mode','scale','phaseX','phaseY'}:
            from grid_palette import grid_sequence_report
            report=grid_sequence_report(images, options['scale'], options['phaseX'], options['phaseY'])
        elif mode == 'palette' and set(options) == {'mode','approvedPalette','loop'}:
            from grid_palette import palette_sequence_report
            report=palette_sequence_report(images, options['approvedPalette'], loop=options['loop'])
        elif mode == 'motion' and set(options) <= {'mode','loop','binaryAlpha','maxArtifactPixels','pivots','contactTracks','phases'}:
            from motion_qa import analyze_motion
            report=analyze_motion(images, [i['index'] for i in identities], {k:v for k,v in options.items() if k!='mode'})
        elif mode == 'terrain' and set(options) == {'mode','tileSize'} and len(images)==1:
            from terrain_qa import analyze_terrain
            report=analyze_terrain(images[0], options['tileSize'])
        else:
            raise ValueError('review mode')
        return {'protocol':1,'backend':'opencv','mode':mode,'width':w,'height':h,'sources':identities,'report':report}
    return {'protocol':1,'backend':'opencv','width':w,'height':h,'threshold':threshold,
            'frames':reports,'comparisons':comparisons}


if __name__ == '__main__':
    try:
        result=run()
        print(json.dumps(result, separators=(',', ':'), allow_nan=False))
    except ImportError:
        sys.exit(3)
    except (ValueError, TypeError, KeyError, OverflowError):
        sys.exit(4)
    except Exception:
        sys.exit(5)
