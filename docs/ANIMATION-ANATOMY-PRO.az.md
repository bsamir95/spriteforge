# SpriteForge — skelet və native animasiya anatomiyası
**Mərhələ:** 0.7 istiqamətinin ilk texniki pilotu, 0.6 funksiyaları qorunur. Paket 0.5.0, versiya artımı deyil. Ayrı branch `work/animation-anatomy-pro`, baza `ef456a9`. Main, push və release yalnız ayrıca təsdiqlə.

## Nə dəyişdi?
- Mövcud istəyə bağlı `python_analysis.review` üçün `mode:"anatomy"`. Yeni məcburi Python asılılığı və ya əlavə MCP tool ID yoxdur. JavaScript mühərriki müəllifin rig-i, kadr pozası, lay maskası və draw order-i həll edir; Python/OpenCV native maska, komponentlər, məsafələr və nisbətləri ölçür.
- Sümük bağlanmış hissələr üçün real lay SHA256, source/placed/visible piksel sayı fərqləndirilir; örtülmüş, gizli və qarışıq opacity/blend sahibliyi məlum olmayan qatları itmiş hissə saymır. Skelet nöqtəsi, onun valideyninə məsafə, rest→posed nisbi uzunluq, hissənin oynaqdan uzaqlığı, qonşu bağlı hissələrin aralığı, elan edilmiş IK hədəf qalıq məsafəsi. IK hədəfi fiziki yer təması deyil.
- Skelet olmayan rəsmdə yalnız müəllifin seçdiyi qat-rol üzrə piksel yoxlaması. Toyuq, ceyran, gələcək ork/elf/div/cırtdan kimi bədənlər üçün insan adları/toxumaları məcburi deyil. Avtomatik növ tanıma, sümük generasiyası, 3D həcm və bədii bal yoxdur.
- Mövcud native klipin müəllif tərəfindən düzülmüş `order`-ı izlənilir. `options.clip:{tag,start,count}` ilə 8 kadradək playback occurrence, eyni kadrın təkrarı saxlanır. `frames:[0]` defaultı ilə clip seçimi; raw sequence ayrıca mövcuddur. UI digər review rejimlərində də actual clip order göstərir, natamam pəncərəni tam loop saymır, təkrarlanmış raw index-ləri həmin legacy rejimlərdə dürüst rədd edir.
- `mode:"motion"` üçün istəyə bağlı `phases` eyni faza cütünü yalnız tam loop-un müstəqil daxili keçidi ilə müqayisə edir; məlumat yoxdursa abstain. Bir müqayisə statistik zəmanət deyil. UI-da müəllif fazasını özü daxil edir; proqram fazanı avtomatik uydurmur.
- Əvvəlki Phaser runtime checker-də köhnə Phaser 3 additive timing düsturunun Phaser 4 absolute duration-a tətbiqi düzəldildi; istehsal exporter-i dəyişməyib.
- MCP lean text-də kadr/namizəd/ölçülməyən hissə xülasəsi; bütün ölçülər structuredContent-də saxlanır. Anatomy üçün ayrıca 256 KiB stdout, digər Python əməliyyatlarında 64 KiB; 5 saniyə, 6 MiB input, 512px, max8, 1MP və əlavə qat/sümük büdcələri qorunur. Məlumat yalnız lokal işlənir.

## Nümunələr
```json
{"assetId":"ce1e5896-612","options":{"mode":"anatomy","clip":{"tag":"idle","start":0,"count":5}}}
```
```json
{"assetId":"<animal-id>","options":{"mode":"anatomy","parts":[{"role":"gövdə","layerIds":["<layer-id>"]}],"clip":{"tag":"walk","start":0,"count":4}}}
```
```json
{"assetId":"ce1e5896-612","frames":[13,14,15,16,17,18,19,20],"options":{"mode":"motion","loop":true,"phases":["contact","compression","push-off","suspension","contact","compression","push-off","suspension"]}}
```
Bunlar həmin native arxiv üçün konkret seçimlərdir. Başqa layihədə ID və fazaları həqiqi layihə məlumatına uyğun seçin.

## Fərqli anatomiya profilləri
Advanced API-də optional `proportionProfile` və `proportions` (maksimum 16 müəllif qaydası) daxil edilir; hər iki bone cütü rest pose-da ölçülür. Heç bir insan/heyvan/fantaziya norması avtomatik məcbur edilmir. Məsələn, müəllif insan baş-gövdə, quş dırnaq-boyun, ceyran ön ayaq uzunluqları üçün müxtəlif aralıqlar təyin edə bilər. Nisbət sübutunda actual human 0.857143, toyuq 0.4, ceyran 1.488696; 3/3 uyğun elan edilmiş aralıq, 3/3 qəsdən uyğunsuz aralıq, 3/3 sıfır məxrəc unknown. Bu aralıqlar **sınaq kriteriyasıdır**, bədii və bioloji norma deyil. Sintetik thorax/fin/crest custom topology 5/4=1.25 eyni müqavilədən keçir. Profillər advanced SDK/CLI/MCP/REST vasitəsilə verilə bilir; ayrıca profile authoring wizard hələ yoxdur. `profile-replay.mjs`, `profile-proof.json`.

## Faktiki native insan replay (source untouched)
`sample/scene-native-cultivation-pro/evidence/scene-cultivation-combined.spriteforge` — 8 istiqamət, 64 klip, 420 frame occurrence; 6720 sümük ölçüsü, 5880 bağlı part ölçüsü, 985 müəllif IK target ölçüsü. Mənbə kompozit və bütün yoxlanmış isolated layer SHA256-lar eynidir, storage revision/blob/audit sayları və source arxiv byte-for-byte qorunur. 187 ilkin namizəd: 182 projected 2D bone-length, 5 empty-source (front Run 13/14/17/18 sıfır-index shin, right Chop 79 near-forearm). 1013 tam örtülü, 3013 qismən, 1849 visible, 5 empty-source; 0 bağlantı məsafəsi və 0 IK target residual namizədi. **187 təsdiqlənmiş vizual xəta deyil.** Müstəqil Run replay müqayisəsində 1024/1024 Python joint point əvvəlki native authored target ilə tam eynidir; 8 physical kadrda 112/112 3D rigid link uzunluğu dəyişməyib (maksimum 1.78e-15 xəta). Run-a aid 66 projected length namizədi buna görə 3D sümük uzanması deyil. Qalan 116 namizəd üçün ayrı action və kamera yoxlaması lazımdır; auto-suppression yoxdur. `projected-run-check.mjs`, `projected-run-proof.json`. Boş qatların kompozit ekranında ayaq/əl tam yox olmur, onları avtomatik "düzəltmək" olmaz.

Əvvəlki frontend Idle raw 0,1,2,3,4 verirdi, doğru authored sıra 0,9,10,11,12 (UI 1,10,11,12,13). Yeni UI bunu göstərir. Native Run 64 kadr (8 istiqamət) eyni RGBA; köhnə loop outlier 7/8, elan edilmiş fazalı müqayisə 0/8. Təzə nəzarət: 2px final sürüşmə 8/8 flag, 1px 3/8 flag; deməli hər xırda titəməni tapmır. Boş son kadr 1.0 transition flag; müqayisəsiz phase label nəticəsi unknown.

## Faktiki heyvan pilotu
Toyuq 36 kadr/12 klip, ceyran 40/8; toplam 76/20, 268 qrup-rol piksel ölçüsü müstəqil JS exact. Mövcud animasiya rig-bound deyil. Mövcud sağ görünüş native neytral kadrı ayrı editable diaqnostik nüsxəyə ayrıldı: 7/19 sümük, 4/7 bound lay, native kompozit eyni, portable reopen exact. Qoparma, silmə, örtülmə (kompozit eyni) nəzarətləri ilə fərq təsdiqləndi. Qrupda ayrı ayaq oynaqları və hərəkət fizikasını öyrənmir. Ətraflı `sample/animation-anatomy-pro/README.az.md`. Heyvanın görünüşünün premium olması barədə iddia yoxdur.

## Təkrar yoxlama
```sh
SPRITEFORGE_TEST_PYTHON=/path/to/python node --test tests/python-anatomy-qa.test.js tests/python-native-animal-anatomy.test.js tests/python-motion-phase.test.js tests/python-motion-qa.test.js
SPRITEFORGE_TEST_PYTHON=/path/to/python node scripts/animation-anatomy-pro/native-human-replay.mjs
SPRITEFORGE_TEST_PYTHON=/path/to/python SPRITEFORGE_BROWSER_PATH=/path/to/chromium node scripts/check-anatomy-browser.js
```
Actual Chromium EN1440/AZ390: Idle doğru order, partial loop false, Run declared-phase comparison, 8-frame skeletal review, chicken pixel-only scope, no version writes, no browser JS errors. Final clean package installed: 5 992 400 packed B, 9 974 291 unpacked B, 485 files; optional interpreter, existing CLI/SDK/compact lean MCP/HTTP, engine ZIP və actual Quick Start işləyir. Phaser4: 64 clips/420 frame occurrences, exact authored frame order/timing və runtime events. Sınaq sübutları `sample/animation-anatomy-pro/` və `output/animation-anatomy-pro/`; böyük yaradılmış fixture/PNG-lər runtime paketdə yoxdur.

## Növbəti mərhələlər
1. Mövcud deklarativ profil aralıqları üzərində rahat UI profil müəllifliyi və hər kamera bucağına uyğun intended foreshortening/occlusion metadata. Bütün humanoidlərə eyni ölçü standartı zorla verilmir.
2. Native heyvanın real per-frame skelet binding-i, quşun ayaq və qanad fazaları, ceyranın dörd ayaq gait/hoof contact və front/back forması. Hər istiqaməti ayrıca actual 1× yoxlama.
3. İnsan/elf, iri ork/div, cırtdan, fantaziya body-plan-lar üçün fərqli istinadlı skelet profilləri; tam avtomatik tanıma yalnız müstəqil benchmark ilə təsdiqlənərsə.
4. Real yer təması, istiqamətlərarası həcm, 1× bədən/əl/ayaq vizual qəbul, animasiyaların bir səhnədə birləşməsi. Python-u artistin yerinə qoymamaq.

## Yekun sabit reqressiya
`SPRITEFORGE_TEST_PYTHON` real NumPy/OpenCV, Chromium env və Tileset route aktiv olmaqla bütün `tests/*.test.js`: **954/954 keçdi, 0 fail, 0 cancelled, 0 skip** (945622.56 ms). Əvvəlki 950 test + dörd yeni test. Repo funksional kodu bu run-dan əvvəl f2d236a-da tamamlandı; f79b02f yalnız əlavə sübut skripti və hesabatdır. Fokus, clean npm install, 2 lokal, həqiqi Phaser4 playback və bütün əvvəlki alətlər qorundu. Remote CI yalnız təsdiqlənmiş push-dan sonra yoxlanacaq; Windows/macOS bu branch-da ayrıca yoxlanmayıb.
