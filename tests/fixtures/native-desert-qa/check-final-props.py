# Independent rectangle intersection validation over the frozen final scene.
# Run after the existing tests/fixtures/native-prop-brush-qa/check-plan.py.
import itertools, json, sys

proof = json.load(open(sys.argv[1]))
scene = proof['final']
width = len(proof['grid'][0]) * 32
height = len(proof['grid']) * 32
boxes = []
for idx, prop in enumerate(scene['props']):
    for rect in prop.get('collisionFootprints', []):
        l = prop['x'] + rect['dx'] - rect['width'] / 2
        t = prop['y'] + rect['dy'] - rect['height'] / 2
        box = (l, t, l + rect['width'], t + rect['height'])
        assert 0 <= box[0] < box[2] <= width and 0 <= box[1] < box[3] <= height
        boxes.append((idx, box))
for (i, a), (j, b) in itertools.combinations(boxes, 2):
    if i != j:
        assert not (a[0] < b[2] and a[2] > b[0] and a[1] < b[3] and a[3] > b[1]), (i, j)
assert len(scene['props']) == 15 and len(boxes) == 17
print('PASS: 15 props, 17 footprint rectangles, all inside map, zero inter-prop overlap')
