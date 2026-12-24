"""Read-only native map raster diagnostics, not atlas-mask or semantic QA.

Exact same-tile recurrence and near-copy texture patterns (centered RGB) are
separate. Edge candidates are suspicious *grid* jumps relative to neighboring
interior gradients. Intentional material boundaries/props may also score high.
No mutation, file access, or inference of materials.
"""
import numpy as np

MAX_SIDE = 512
MIN_TILE = 8
MAX_TILE = 128
OFFSETS = ((1, 0), (0, 1), (2, 0), (0, 2), (4, 0), (0, 4))
MAX_EDGE_EXAMPLES = 12


def _r(v):
    return round(float(v), 6)


def _pattern_report(rgba, tile, rows, cols):
    # Material/color gating is intentionally conservative: not semantic. A
    # low-contrast flat field cannot be meaningfully called a repeating pattern.
    cells = rgba.reshape(rows, tile, cols, tile, 4).transpose(0, 2, 1, 3, 4)
    opaque = np.all(cells[..., 3] == 255, axis=(2, 3))
    # Exclude boundary strips from pattern correlation so identical join pixels
    # alone do not masquerade as texture recurrence.
    rgb = cells[:, :, 1:-1, 1:-1, :3].astype(np.float32)
    means = rgb.mean(axis=(2, 3), keepdims=True)
    centered = (rgb - means).reshape(rows, cols, -1)
    norms = np.sqrt(np.sum(centered * centered, axis=-1))
    contrast = norms / np.sqrt(centered.shape[-1])
    informative = opaque & (contrast >= 2.0)
    mean_rgb = means[:, :, 0, 0, :]
    pairs = []
    for dx, dy in OFFSETS:
        if dx >= cols or dy >= rows:
            continue
        a = (slice(0, rows-dy), slice(0, cols-dx))
        b = (slice(dy, rows), slice(dx, cols))
        valid = opaque[a] & opaque[b]
        textured = informative[a] & informative[b]
        exact = np.all(cells[a] == cells[b], axis=(2, 3, 4)) & valid
        denom = norms[a] * norms[b]
        corr = np.divide(np.sum(centered[a]*centered[b], axis=-1), denom,
                         out=np.zeros_like(denom), where=denom > 0)
        similar_mean = np.sqrt(np.mean((mean_rgb[a] - mean_rgb[b])**2, axis=-1)) <= 20
        # Require similar contrast too: weak repeated gradients do not deserve
        # the same flag as high-contrast cloned motives.
        similar_contrast = np.minimum(contrast[a], contrast[b]) >= .67*np.maximum(contrast[a], contrast[b])
        near = textured & similar_contrast & similar_mean & (corr >= .92)
        eligible = int(textured.sum())
        nvalid = int(valid.sum())
        nexact = int(exact.sum())
        pairs.append({'offsetTiles': [dx, dy], 'opaquePairs': nvalid,
                      'informativePairs': eligible, 'exactPairs': nexact,
                      'exactFraction': _r(nexact/nvalid) if nvalid else None,
                      'informativeExactPairs': int((exact & textured).sum()),
                      'patternPairs': int(near.sum()),
                      'patternFraction': _r(near.sum()/eligible) if eligible else None,
                      'patternFractionOfOpaquePairs': _r(near.sum()/nvalid) if nvalid else None,
                      'nearNonExactPairs': int((near & ~exact).sum())})
    return {'opaqueCells': int(opaque.sum()),
            'informativeCells': int(informative.sum()),
            'lowContrastCells': int((opaque & ~informative).sum()),
            'offsets': pairs}


def _edge_report(rgba, tile, rows, cols):
    # Use RMS RGB difference between adjacent pixels. Alpha must be fully
    # opaque on all sampled positions; transparent sprite edges aren't terrain.
    rgb = rgba[..., :3].astype(np.float32)
    alpha = rgba[..., 3] == 255
    dx = np.sqrt(np.mean((rgb[:, 1:] - rgb[:, :-1])**2, axis=-1))
    dy = np.sqrt(np.mean((rgb[1:] - rgb[:-1])**2, axis=-1))
    vx = alpha[:, 1:] & alpha[:, :-1]
    vy = alpha[1:] & alpha[:-1]
    # For each join evaluate identical positions across the seam and at two
    # adjacent interior edges. Use a 75%-valid minimum rather than treating
    # transparent data as zero; cut ends/partial masks abstain.
    candidates = []
    checked = skipped = 0
    for axis, diff, valid, along_count, cross_count in (
            ('vertical', dx, vx, rows, cols),
            ('horizontal', dy.T, vy.T, cols, rows)):
        for cross in range(1, cross_count):
            seam = cross*tile-1
            for along in range(along_count):
                stripe = slice(along*tile, (along+1)*tile)
                ok = valid[stripe, seam-1] & valid[stripe, seam] & valid[stripe, seam+1]
                n = int(ok.sum())
                if n < (tile*3+3)//4:
                    skipped += 1
                    continue
                checked += 1
                edge = diff[stripe, seam][ok]
                neighbors = np.maximum(diff[stripe, seam-1][ok], diff[stripe, seam+1][ok])
                # Conservative: coherent excess over both adjacent lines at
                # >=60% of sampled positions, at least 12 RGB-value units jump.
                excessive = (edge >= 12.0) & (edge-neighbors >= 10.0) & (edge >= 1.6*neighbors)
                fraction = float(excessive.mean())
                if fraction < .6:
                    continue
                candidates.append({'axis': axis, 'cell': [cross, along] if axis == 'vertical' else [along, cross],
                                   'gridPixel': cross*tile, 'alongPixel': along*tile,
                                   'sampledPixels': n, 'excessFraction': _r(fraction),
                                   'meanJump': _r(edge.mean()),
                                   'localMeanJump': _r(neighbors.mean()),
                                   'meanExcess': _r((edge-neighbors).mean())})
    candidates.sort(key=lambda x: (-x['excessFraction'], -x['meanExcess'], x['axis'], x['gridPixel'], x['alongPixel']))
    return {'segmentsChecked': checked, 'segmentsSkipped': skipped,
            'candidateSegments': len(candidates), 'examples': candidates[:MAX_EDGE_EXAMPLES]}


def analyze_terrain(rgba, tile_size):
    """Return bounded native map diagnostics; inputs stay byte-identical.

    rgba: NumPy uint8 array with H×W×4 channels, max 512×512.
    tile_size: integer 8–128; complete aligned cells only, >=2 rows and columns.
    """
    if (type(tile_size) is not int or not MIN_TILE <= tile_size <= MAX_TILE
            or not isinstance(rgba, np.ndarray) or rgba.dtype != np.uint8
            or rgba.ndim != 3 or rgba.shape[-1] != 4):
        raise ValueError('terrain input')
    h, w = rgba.shape[:2]
    if (not 2*tile_size <= w <= MAX_SIDE or not 2*tile_size <= h <= MAX_SIDE
            or w % tile_size or h % tile_size):
        raise ValueError('terrain dimensions/alignment')
    cols, rows = w//tile_size, h//tile_size
    return {'width': w, 'height': h, 'tileSize': tile_size, 'cols': cols, 'rows': rows,
            'repetition': _pattern_report(rgba, tile_size, rows, cols),
            'gridEdgeCandidates': _edge_report(rgba, tile_size, rows, cols),
            'scope': 'opaque-aligned-raster; candidates-only; not semantic/atlas-seam validation'}
