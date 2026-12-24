# Python Nightly Pro — 25 dekabr 2026

Baza: `work/material-learning-pro` (`ba534a6`), ayrıca `work/python-nightly-pro`. Əvvəlki release-integrity və optional Python branch-ləri dəyişdirilmir. Node.js/SQLite əsas mühərrikdir; Python yalnız istifadəçinin açdığı lokal analitik backend-dir. Burada yeni generator, generativ model, avtomatik şəkil düzəlişi və ya premium bədii keyfiyyət iddiası yoxdur.

## 10 tapşırığın nəticəsi

| № | Tapşırıq | Faktiki nəticə |
|---|---|---|
| 1 | Baza ölçümü | 32 native asset, 29 ailə, 45 183 görünən piksel; 8 real herbalist yeriş kadrı. 8 asset qismən alpha, 2 çox komponentli; bunlar avtomatik xəta deyil. |
| 2 | Material datası | V3: 28 təlim, 8 validasiya, 7 yeni holdout; 31 314 labelled train piksel, 2 274 out-of-scope train piksel. Taxta, daş, bitki, parça, metal, keramika. Qarışıq bölgələr naməlum. Üç native qəsdən sadə diaqnostik fixture ayrıca qeyd edilib. |
| 3 | Model təlimi | Held-out qəbul dəqiqliyi 76,02%, əhatə 38,91%; raw accuracy 58,39%, macro F1 49,11%. Hədəf 85%/40% və digər quality gate-lər keçməyib. **Research-only**; runtime qeydiyyatı yoxdur. Keramika üçün tarixi holdout ailəsi yoxdur, parça raw recall 0. |
| 4 | Ortaq grid | 7 real balıqçılıq animasiya kadrı + 1 sintetik seyrək kadr, seçilmiş 5× lattice: 8/8 native hash uyğunluğu, 2 korlanmış piksel namizədi; yanlış phase, crop xaricində görünən piksel və bərabər səsli bloklarda abstain. Avtomatik orijinal grid inference deyil. |
| 5 | Palitra | Təbii 14 A-B-A dəyişməsi var, 0 yüksək sərt namizəd; qəsdən palitradan kənar piksel 1/1 tapıldı. Mövcud JS shared palette həmin pikseli dəqiq bərpa edir. Python əlavə kontekst və koordinat verir, yeni destructive edit deyil. |
| 6 | Kontur | Native herbalistdə 0 sərt temporal namizəd; 3 qəsdən əlavə/silinmə/qismən alpha qüsuru 3/3, dəyişməyən qonşu ring sübutu. |
| 7 | Animasiya | Orchard 4 istiqamət ×8 walk: 0 temporal alpha namizədi, 0 loop outlier. Qəsdən 3px son kadr sürüşməsi flag oldu. Əvvəlki real Phaser ölçməsi ilə görünən boot kontaktı 0,4px, 2px injected shift → 2,4px; görünməyən kontakt abstain. 3 real idle kadrında 1px məqsədli mikrohərəkət namizəd ola bilər. |
| 8 | Reference Studio | Mövcud seeded segmentation 5 yeni mixed holdout-da 95,67% qəbul precision /84,62% coverage, eyni klikli nearest RGB 74,35%/89,81%. 5/120 unsupported false accepted, 190 unlabelled qəbul qiymətləndirilməyib. Native iron-kettle editable preview/apply, source eyni, 1 revision/Undo, portable reopen eyni. Tam avtomatik tanıma deyil. |
| 9 | Terrain | 4 orijinal 1024² map, hər biri dörd 512² crop. 1920 daxili segment/map, 0 sərt grid namizədi; x+1 exact təkrar 768/960 → 222/960 (80→23,125%). Controlled +12/+50 RGB xətti 16/16, +8 həddən aşağı 0; near-clone 0/12 exact vs 12/12 oxşar naxış. Cüzi rəng/piksel variasiyası həmişə həqiqi vizual variasiya deyil. |
| 10 | İnterfeys/SDK/CLI/REST/MCP | Yeni yalnız opt-in `python_analysis.review`: grid, palette, motion, terrain. 4 rejim ×4 surface + core, source hash/revision/blob/audit dəyişməyib. EN1440, AZ390 real Chromium, clean npm runtime install, Quick Start və engine ZIP. Tam reqressiya aşağıda qeyd olunur. |

## İstifadə

`docs/PYTHON-ANALYSIS.az.md` quraşdırma qaydaları dəyişməyib. Python sönükdürsə 3 Python aləti və yeni UI görünmür. Mövcud Node.js Unzoom, palette refinement, quality audit, Reference Studio, terrain generator və bütün digər alətlər qorunur.

- UI: AI Control Center → Python analysis → Analysis mode. Yalnız seçilən rejimə aid parametrlər görünür; yerli nəticənin koordinat, say və ətraflı ölçüləri açılır. Palette-də istifadəçi RGB siyahısı, grid-də təsdiqlənmiş scale/phase, motion-da clip-in loop olub-olmamasını, terrain-də native tile size seçir.
- MCP compact lean: `system.search {"namespace":"python_analysis"}`; `system.invoke` ilə `python_analysis.review` çağır.
- CLI nümunəsi: `node cli.js python_analysis.review '{"assetId":"cottage","frames":[0],"options":{"mode":"motion","binaryAlpha":true}}'`.
- SDK: `studio().call('python_analysis.review',{assetId:'cottage',frames:[0],options:{mode:'grid',scale:2,phaseX:0,phaseY:0}})`.
- Palette seçimdə minimum 3 ordered frame və təkrarsız approved RGB üçlükləri; grid scale 2–16, phase scale-dan aşağı; motion optional explicit `pivots` və `contactTracks` API ilə verilir (UI yalnız əsas temporal/loop QA); terrain yalnız bir bütöv native raster, tile 8–128, hər tərəfə ən azı 2 cell. Atlas yox, xəritə rastrı analiz olunur.
- Max 512px, 8 frame, 1MP aggregate, 6MiB input, 64KiB stdout, 5s timeout. Worker sabit komanda və etibarlı sibling modullar, strict JSON schema, source SHA; heç bir network, shell, user path, provider açarı və ya model avtomatik çağırışı yoxdur. Bütün tapıntılar review evidence-dir, mənbə mutasiyası yoxdur. Grid/palette ordinals `analysis.sources` sırayla native frame index-ə bağlanır.

## Təkrar sınaqlar və sübut

```sh
node scripts/material-learning/extract.js output/material-learning/baseline scripts/material-learning/manifest-v2.json
python scripts/python-nightly/baseline.py output/material-learning/baseline sample/python-nightly-pro/baseline-assets.json
SPRITEFORGE_PYTHON_ANALYSIS=1 SPRITEFORGE_PYTHON_EXECUTABLE=/path/to/python node scripts/python-nightly/baseline-animation.js
SPRITEFORGE_TEST_PYTHON=/path/to/python node --test tests/python-grid-palette.test.js tests/python-motion-qa.test.js tests/python-terrain-qa.test.js tests/python-nightly-integration.test.js tests/optional-python-analysis.test.js tests/material-learning-v3.test.js
SPRITEFORGE_TEST_PYTHON=/path/to/python SPRITEFORGE_BROWSER_PATH=/path/to/chromium node scripts/check-python-analysis-browser.js
SPRITEFORGE_TEST_PYTHON=/path/to/python node scripts/check-runtime-package.js --install --browser
```

Native 1×/4× motion board, grid/palette board, EN/AZ browser görüntüləri `sample/python-nightly-pro/`, terrain crop test `sample/python-terrain-qa-pro/`; V3 holdout, guided kettle, weights, masks və benchmark `sample/material-learning-pro/research-v3/`. Material bölməsinin elmi məhdudiyyətləri [Material Learning Pro](MATERIAL-LEARNING-PRO.az.md) sənədində. Real ölçülər modelin bədii qiyməti deyil.

## Yenidən baxış: daha ehtiyatlı material yanaşması

V3 holdout-a toxunmadan yalnız train/validation üzərində fərqli ailə əsaslı retrieval yoxlanıldı. İki müstəqil ailənin şahidliyi tələb edilir; keramika bir tarixi təlim ailəsinə görə qəbul edilmir. Validation 92,87% qəbul dəqiqliyi / 10,30% əhatə / 2,87% unsupported false qəbul. Eyni validation-da V3 MLP 84,28% / 36,80% / 34,02%. Əhatə qapısı keçilmədi. Yeddi test rastrı fiziki çıxarılanda nəticə bayt səviyyəsində eyni qaldı. Model tədqiqat olaraq saxlanılıb; yeni müstəqil material məlumatı gələnədək əlavə tuning əsassızdır.

## Açıq real risklər

- Auto material inference test gate-i keçməyib; model runtime-a qoşulmur. Yeni müstəqil keramika/parça/metal ailələri, user-aided doğru maskalar və başqa müəllif/üslubların holdout-u lazımdır.
- Grid namizədinin exact uyğunluğu harmonik ambiguity-ni (məs., 2× və 4× hər ikisi) təkbaşına həll etmir. Mask/phase insan və ya əvvəlki JS detector ilə yoxlanmalıdır.
- Kontakt landmark-ı insan/rig metadata-sı ilə nominasiya edilir; görünməyən ayaq üçün məcburi proqnoz yoxdur. Loop yalnız tam clip olaraq seçiləndə mənalıdır; sərt artistic cut qüsur deyil.
- Terrain diaqnostikası crop sərhədlərini keçmir, intent/semantic material sərhədini bilmir, bədii seam/yüksəklik qərarını əvəz etmir. Əvvəlki yaxşı su və terrain rəngi dəyişdirilməyib.
- Bu mərhələdə Linux native və Chromium yoxlanılıb. Windows/macOS Python, real Tiled, bağımsız istifadəçi first-use və GitHub CI ayrıca qalır. Main/push/release yoxdur.

## Yekun keyfiyyət və performans

- Tam `npm test` (real Python interpreter explicit aktiv): **813 test, 812 pass, 0 fail, 1 əvvəlki optional skip**, 183 149,85 ms. Sonradan əlavə edilən validation-only retrieval müqaviləsi 1/1 ayrıca keçdi. Skip edilmiş tileset surface route ayrıca `SPRITEFORGE_TILESET_ROUTE_CHECK=1` ilə 4/4 keçdi (hamısı eyni test run deyil).
- Actual clean installed npm tarball, SDK/CLI/compact MCP/HTTP, browser Quick Start, Godot/Phaser ZIP. Son pack budget (sənədlər əlavə olunandan sonra) 5 435 230 B compressed / 8 817 266 B unpacked, 447 file; research weights, project archives və testlər runtime-da yoxdur.
- Python aktiv halda mövcud native Godot 4.8 water motion, 6 frame/710 ms, 806 graph step, 123 blocked edge, 308 bridge route; mövcud Phaser real Chromium keyboard bridge round trip 308 və ramp/blocked edge keçdi. Real Tiled runtime yenidən yoxlanılmayıb.
- Linux Node v24.24.0/OpenCV ölçməsi (3 lokal çağırış, process startup və native render daxildir): 8×32px motion median 130,3ms /3334B, palette 150,7ms /3010B, single controlled grid 105,5ms /1470B, real 512px terrain 184,8ms /2168B. Bunlar lokal müşahidədir, zəmanət deyil. Compact MCP catalogue both enabled/disabled **19 alət, 52 034 byte**; optional 3 alətin namespace discovery 1872B. `scripts/python-nightly/benchmark-runtime.js`, `sample/python-nightly-pro/runtime-benchmark.json`.
- Visual review: native character board-da injected namizədlər dəqiq koordinatla görünür, mənbə pikselləri eynidir. Real terrain crop-da textural təkrar gözlə də görünür, 0 grid candidate premium terrain demək deyil. Kettle diaqnostik fixture yalnız maska/edit proof-dur, premium art deyil.
