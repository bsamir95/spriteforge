# Nazik struktur sütunlarının saxlanması

Native paired windows (source `sample/asset-production-pro/pilot13-buildings/windows-paired.png`, SHA256 0145c8c9e02d3e0cbe23dfa6ac57a109a9dc06f12136603887b32b87a7c55a61), source rectangle [24,62,18,23]. Absolute user-reviewed X columns [24,28,32,37,41] outer/inner framing and central muntin. No semantic model.

Mild width17 target [[24,65],[41,62],[24,88]]: default discards x32 entirely; pinned candidate keeps x32, drops x33, still 391 pixels, exact 7 RGB. In glazed region, wood muntin pixels 0/15→15/15; source full column 0/23→23/23. Strong width16 target [[24,65],[40,61],[24,88]] default drops x28 and x37 (inner frame); pins keep both, drop x29/x38. 368/414 pixels and 7 RGB. Native 1×/4× view confirms clearer actual framing. Both are still explicit planar views; no hidden faces created.

Plaque no-pins old candidate exact unchanged, no feature needed. Prototype oracle results frozen before production test. Actual SDK tests verify same retained pixel identities and original source.
