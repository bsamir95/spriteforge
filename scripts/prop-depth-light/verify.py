"""Independent source-only QA for the native depth/light study.

This verifies pixel evidence; it does not assign artistic ratings or infer
height from color. No training, service, or runtime dependency.
"""
import json
import sys
from math import sqrt
from pathlib import Path
from PIL import Image

folder = Path(sys.argv[1] if len(sys.argv) > 1 else 'sample/pro-prop-depth-light')
manifest = json.loads((folder / 'manifest.json').read_text())
allowed = {tuple(bytes.fromhex(c[1:])) for c in manifest['palette']}
# Explicit artist-protected accents from recipes.mjs.
protected = {'stone-water-trough': (15, 19, 2, 1),
             'seedling-coldframe': (15, 27, 2, 1)}

def read(name):
    im = Image.open(folder / (name + '.png')).convert('RGBA')
    return im.size, list(im.get_flattened_data() if hasattr(im, 'get_flattened_data') else im.getdata())

def inspect(row):
    slug = row['slug']
    extent, base = read(slug + '-base')
    size, after = read(slug + '-reviewed')
    body_size, body = read(slug + '-body-only')
    g_size, heights = read(slug + '-height-guide')
    p_size, plane_ids = read(slug + '-plane-guide')
    m_size, change_mask = read(slug + '-relief-change-mask')
    n_size, normals = read(slug + '-normal-diagnostic')
    k_size, known = read(slug + '-normal-known-mask')
    assert extent == size == body_size == g_size == p_size == m_size == n_size == k_size
    w, h = extent
    assert extent == (row['width'], row['height'])
    changed = lighter = darker = visible = known_count = shade = 0
    shade_xy, body_xy = [], []
    for i, (a, b, o, height, plane, mask, normal, k) in enumerate(zip(base, after, body, heights, plane_ids, change_mask, normals, known)):
        assert a[3] == b[3]
        assert o[3] in (0, 255)
        if a[3]:
            assert a[:3] in allowed and b[:3] in allowed
        if o[3]:
            visible += 1
            body_xy.append((i % w, i // w))
            assert a[3] == 255 and a == o
        if a[3] and a[3] != 255:
            shade += 1
            shade_xy.append((i % w, i // w))
            assert not o[3], 'Partial alpha outside shadow'
        assert (a != b) == bool(mask[3]), 'Change mask mismatch'
        assert bool(height[3]) == bool(plane[3])
        if height[3]:
            assert height[3] == 255 and height[0] == height[1] == height[2]
            assert plane[3] == 255 and plane[0] == plane[1] == plane[2] and plane[0] > 0
        if mask[3]:
            changed += 1
            assert height[3] == plane[3] == 255 and o[3] == 255
            luma = lambda p: 2126*p[0] + 7152*p[1] + 722*p[2]
            if luma(b) > luma(a):
                lighter += 1
            else:
                assert luma(b) < luma(a)
                darker += 1
        assert normal[3] == o[3]
        if k[3]:
            known_count += 1
            assert plane[3] and normal[3]
            decoded = [v/127.5-1 for v in normal[:3]]
            assert abs(sqrt(sum(v*v for v in decoded))-1) < .015
            assert decoded[2] > 0
        elif normal[3]:
            assert normal[:3] == (128, 128, 255)
    assert changed == row['reliefMetrics']['changedPixels']
    assert lighter == row['reliefMetrics']['lightenedPixels']
    assert darker == row['reliefMetrics']['darkenedPixels']
    assert visible == row['bodyVisible'] == row['normalVisible']
    assert known_count == row['normalKnown'] < visible
    assert shade == row['shadowPartial']
    x, y, pw, ph = protected[slug]
    for py in range(y, y+ph):
        for px in range(x, x+pw):
            i = py*w+px
            assert base[i] == after[i] and change_mask[i][3] == 0
    assert max(x for x, _ in shade_xy) > max(x for x, _ in body_xy)
    assert max(y for _, y in shade_xy) > max(y for _, y in body_xy)
    return {'slug': slug, 'bodyVisible': visible, 'reliefChanged': changed,
            'lighter': lighter, 'darker': darker, 'protectedPixelsExact': pw*ph,
            'knownNormalPixels': known_count, 'flatUnknownNormalPixels': visible-known_count,
            'shadowOnlyPartialAlphaPixels': shade, 'southeastShadowExtent': True,
            'alphaExact': True, 'nativePaletteExact': True, 'changedMaskExact': True}

results = [inspect(row) for row in manifest['results']]
proof = {'scope': 'Independent Pillow QA of native authored visual results; no art acceptance or dynamic lighting claim', 'assets': results}
if (folder / 'context-proof.json').exists():
    scene = json.loads((folder / 'context-proof.json').read_text())
    size, a = read('context-base-native')
    size2, b = read('context-reviewed-native')
    assert size == size2 == (384, 320)
    expected = set()
    for item in scene['props']:
        extent, mask = read(item['slug'] + '-relief-change-mask')
        for i, p in enumerate(mask):
            if p[3]:
                x = item['x'] - item['anchor'][0] + i % extent[0]
                y = item['y'] - item['anchor'][1] + i // extent[0]
                expected.add(y*size[0]+x)
    actual = {i for i, (old, new) in enumerate(zip(a, b)) if old != new}
    assert actual == expected and len(actual) == scene['changedScenePixels']
    proof['context'] = {'changedPixels': len(actual), 'outsideExplicitMasks': 0, 'actualNativeSize': list(size)}
(folder / 'python-proof.json').write_text(json.dumps(proof, indent=2) + '\n')
print(json.dumps(proof, indent=2))
