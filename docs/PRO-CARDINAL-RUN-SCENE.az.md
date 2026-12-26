# Dörd istiqamətli personajın səhnədə qaçışı

Mərhələ D, baza `405f7c3`. Əvvəlki seçim yalnız səkkiz istiqamət üçün Run-a icazə verirdi; buna görə yeni 28 px compact və başqa həqiqi dörd istiqamətli master-lər qaça bilmirdi. Yeni generator, MCP aləti, schema, standart sürət və diaqonal sprite yaratmadan mövcud iş axını genişləndirildi.

- `runSpeed` yenə yalnız explicit seçimdir; `walkSpeed` tələb edilir, qaçış daha sürətli və maksimum 512 px/s.
- Yalnız dörd fərqli, tam bağlı native görünüş və ya əvvəlki səkkiz görünüş. Bütün üzvlərdə eyni native ölçü və tam piksel dayaq nöqtəsi, ən azı iki həqiqi Run kadrı, unikal loop klip, düzgün direction və order tələb olunur. Tək görünüş, natamam 8→4 keçid, saxta diaqonal qəbul edilmir.
- UI yalnız uyğun Run klipləri olan oyunçuya idarəetmə göstərir; əvvəlki saxlanmış nasaz konfiqurasiya silinə bilsin deyə idarəetmə görünür. Shift ilə hərəkət, buraxıldıqda Idle/Walk; maneəyə sıxışanda Idle. Səkkiz istiqamətli carry/field şərtləri dəyişməyib.
- Dörd istiqamət üçün aşağı sürətdə də yalnız ölçülmüş həqiqi hərəkət animasiyanı işə salır. Səkkiz istiqamətli rejim və `runSpeed` verilməyən legacy renderer dəyişmir.

## Yoxlama

- `node --test tests/scene-run.test.js tests/scene-cardinal-run.test.js`: 3 əvvəlki və 1 yeni fokus test; real SDK, Godot/Phaser ZIP-də exact RGBA kadrları, 70/85/70 ms, event və təkrar sırası, read-only source, omitted Run ZIP əvvəl/sonra eyni, atomik reject və portable reopen.
- `CHROMIUM=/tmp/chromium node tests/fixtures/scene-cardinal-run-browser.mjs`: real EN1440/AZ390, idarəetmənin görünüşü, səhnəni saxla/aç, iki ZIP download, disable və uyğun olmayan seçim, source unchanged.
- Godot 4.8 real headless runtime: ilkin 70/85 ms fixture, physical Shift, 4 istiqamətdə 60 physics tick üzrə walk 6 px, Run 11.9 px (Shift keçidində bir walk tick); 3 frame index, loop, Idle, collision x=5.0006.
- Phaser real Chromium: ayrıca 210/255/210 ms kontrollu fixture (yüklü CPU-da sampling aliasing qarşısı; runtime deyil, yalnız ölçmə fixture vaxtları uzadılıb); dörd istiqamətdə faktiki walk 6, Run 12 px/s, bütün authored `0,1,2,0` ardıcıllığı, düyməni burax sonra Idle, maneə x=5 və Idle. Eyni fixture normal 70/85 ms arxiv/parity testini əvəz etmir.
- `CHROMIUM=/tmp/chromium node tests/fixtures/scene-cardinal-run-engine.mjs` hər iki mühərrik üzrə təkrarlana bilən testdir; diaqnostik olaraq `SF_RUN_COUNTS=4` və ya `8`, `SF_RUN_PHASER_ONLY=1` seçilə bilər. Mexaniki marker fixture bədii personaj keyfiyyətinin sübutu deyil.

Bu yalnız native authored Run-u scene playback-a çatdıran funksional uyğunluq düzəlişidir. Səkkiz istiqamət tələb edən carry/field, avtomatik diaqonallar və personajın anatomiyası ayrıca mövzudur.

## Əlavə faktiki legacy səkkiz istiqamət sübutu

Eyni səkkiz görünüşlü editable fixture əvvəlki `dfe8639` (405f7c3 ilə əlaqəli scene core fayllarında diff yoxdur) və yeni `8d3994d` checkout-da ixrac edildi. Bütün dörd tam ZIP **bayt səviyyəsində eyni** oldu:

| Hədəf | Run | SHA-256 |
|---|---|---|
| Godot | söndürülmüş | `4ee3ded952acbac37cc030896051b3e24e8062906e6bdfed26cb11c5c5e92c44` |
| Phaser | söndürülmüş | `c9f5357fa0b9736b00270a77c8512fb9366b81232ede0fde6d12e84bd9d16b8b` |
| Godot | aktiv | `4d2e1c575658f8f97db118c540822f4c3184e24be2d4511d8dc65a10b9c8cc83` |
| Phaser | aktiv | `177a56da97837eeaa6b494753b0c8e8eae2c7df27a85edf9bee92af6a9f76940` |

Həqiqi Godot 4.8 + Phaser Chromium legacy Run runtime sağ və aşağı-sağ istiqamətlərində əlavə keçdi. Phaser sağ Walk6/Run12, aşağı-sağ Walk(4.24264,2.12132)/Run(8.48528,4.24264), düzgün Y proyeksiya, authored frame order `0,1,2,0`, Shift və Idle/collision. Godot 60 physics tick-də analoji nəticə, Shift keçidində bir yeriş tick-i, x≈5.0006-da blok, Idle. Sınaq 8 istiqamətin hamısı üçün actual runtime iddiası deyil (8 istiqamətin klip və arxiv pariteti fokus testində yoxlanıb).

Mərhələ D-nin birləşmiş real 384×320 səhnə sübutu ayrıca `sample/pro-reference-environment-combined/runtime-REPORT.az.md` sənədində, təkrar icra skriptləri `scripts/pro-reference-environment-combined/` daxilində saxlanıb.
