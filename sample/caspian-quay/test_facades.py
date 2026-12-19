import json
from itertools import combinations
from pathlib import Path
import unittest
from draw import check_facade_spec, facade_layers, terrain

class CaspianQuayTest(unittest.TestCase):
 def test_create_variant_not_in_pilot(self):
  recipes=json.loads(Path(__file__).with_name('facades.json').read_text())
  spec=dict(recipes['rope-warehouse'],roof='teal',face=['door','shutter','arch','open','blank'],height=74)
  check_facade_spec(spec)
  made,layers=facade_layers(spec)
  self.assertEqual(made.im.size,(132,74))
  self.assertEqual(len(layers),5)
  self.assertTrue(all(x.im.size==made.im.size for x in layers.values()))
  withoutRoof=dict(spec,roof='steps')
  altered,other=facade_layers(withoutRoof)
  self.assertNotEqual(made.im.tobytes(),altered.im.tobytes())
  for name in set(layers)-{'Roof and cornice'}:
   self.assertEqual(layers[name].im.tobytes(),other[name].im.tobytes())
 def test_all_paver_variants_share_edges(self):
  tiles=[terrain('sand',i).im for i in range(7)]
  self.assertEqual(len({t.tobytes() for t in tiles}),7)
  for a,b in combinations(tiles,2):
   self.assertEqual(a.crop((0,0,32,1)).tobytes(),b.crop((0,31,32,32)).tobytes())
   self.assertEqual(a.crop((0,0,1,32)).tobytes(),b.crop((31,0,32,32)).tobytes())

if __name__=='__main__':
 unittest.main()
