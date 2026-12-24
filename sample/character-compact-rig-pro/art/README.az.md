# 1×1 kompakt profili — orijinal native 16×16

Bu pilot 32×32 personajın kiçildilmiş şəkli deyil. Yeni 16×16 saç, baş, gövdə və ayaq klasterləri, müstəqil fiziki 16-joint skelet; 16 redaktə olunan semantik lay, anchor [8,13]. V6 kompakt mənbə qorunur. 1×1 ölçü detalların ciddi məhdudiyyətidir: tam yan baxışda burun və göz eyni native xana düşür, tək göz saxlanır; burun silueti ilə ifadə edilir. Diaqonal və profilin vizual fərqi 32px qədər güclü deyil.

- `node neutral-replay.mjs --three` ilkin 3 görünüş; `node neutral-replay.mjs` səkkiz native neytral görünüş; actual SpriteForge draw.stroke, compileRig və PNG preview.
- `node walk-replay.mjs` 32 Walk (4×140 ms) +8 Idle; 8 bağlı istiqamət. 512 actual native solved joint, hər lay və composite RGBA exact. Kadrlar arası pozalar təkrar istifadə olunan rig və native cel override-lardır; tam avtomatik 3D mesh deformasiya deyil.
- `node head-continuity-check.mjs` actual 64 isolated Head/Hair rigid native translation, 0 head cel overrides; 32 görünən göz pikseli exact. Fiziki marker vs native translation max .544px.
- 0 outside/cut piksel, hər composite 4-connected. Planted marker 38/48 actual görünən, 10 occluded/unknown; down/up onset .5px, near side 0; diagonal max .71px. Bunlar real pixel owner marker göstəricisi, bütöv ayaq barysentri və ya subframe contact deyil.
- `python presentation.py` exact 4×140ms decoded GIF, labelled 4× board. Nearest-neighbor təqdimat, art dəyişmir.
- Actual engine runtime ayrıca root QA; vizual oyun ekranı və bədii premium qəbul testləri bu art skriptindən çıxmır.
