# Northwind: yeni qarlı ağac və evlər — 0.6 praktiki audit nümunəsi

Bu pilotun məqsədi yeni generator yazmaq deyil, mövcud SpriteForge native rəsm və redaktə alətləri ilə əvvəlki ev/ağac nümunələrindən fərqli, təkrar istifadə edilə bilən qış əşyaları hazırlamaqdır. Baza `182b972a`, ayrı `work/release-06-winter-props`. Mənbə şəkillər idxal edilməyib; AI ImageGen/SVG render və ya xarici şəkil pikselləri istifadə edilməyib.

## Orijinal nəticələr

| Asset | Native canvas | Redaktə olunan lay | Forma / material |
|---|---:|---:|---|
| Northwind old spreading spruce | 46×70 | 5 | Geniş alt budaqlı 3 qat köknar; istiqamətli qar |
| Silver ridge tall sparse pine | 34×80 | 4 | İncə, hündür gövdə; ayrı seyrək taclar |
| Drift wind-bent pine | 54×59 | 4 | Qıvrılmış gövdə, istiqamətli/asimmetrik iki tərəfli budaq |
| Snowglint young fir | 29×42 | 4 | Qısa, sıx və kiçik forma |
| Northwind ridge lodge | 112×104 | 6 | Uzun taxta ev, görünən sağ fasad, daş fundament, pəncərələr, dərin dam qarı, baca |
| Snowglint cedar woodshed | 76×77 | 5 | Açıq odun anbarı, az maili dam, fərqli siluet və material detallar |

32px məntiqi tile, native 1:1 pixel scale, 3/4 top-down forma. İşıq istiqaməti yuxarı-sol; qarda ağ tonları bir-birindən ayırmaq üçün muted mavi-yaşıl kölgələr və isti açıq işıq, ağaclarda tünd fir yaşıl və qəhvəyi gövdə, evdə isti taxta/metal/daş material rampaları. Qar bir düz ağ örtük deyil: ayrı native həcm layı, aşağı sallanan hissələr və kölgə, dam kənarında qısa buz çıxıntıları. Torpaq təması ayrıca laydır. Rənglər yalnız müəllifin öz palitrasından seçilib; eyni stildə bir səhnəyə uyğun olsa da, dörd ağacın silueti və iki evin strukturu eyni şablonun recolor-u deyil.

Baca ağız nöqtəsi lodge daxilində native **[85,10]**; evin dayaq ankuru **[54,92]**, ona görə səhnədə tüstünün başlanğıcı **[+31,-82]** offset. Tüstü və animasiya bu statik setdə yoxdur, həmin işi scene pilot ayrıca aparır.

## İstifadə və sübut

- [Slynyrd – Pixelblog 44, Top Down Trees](https://www.slynyrd.com/blog/2023/5/22/pixelblog-44-top-down-trees): fərqli conifer tac qatları, ayrı forma/işıq səthləri və yerə təmas kölgəsi.
- [Slynyrd – Pixelblog 3, Graphical Projection Part 1](https://www.slynyrd.com/blog/2018/3/14/pixelblog-3-graphical-projections-1) və [Pixelblog 4, Graphical Projection Part 2](https://www.slynyrd.com/blog/2018/4/12/pixelblog-4-graphical-projection-part-2): vahid kamera, miqyas, çalar və binanın görünən fasad həndəsəsi.
- [Slynyrd – Pixelblog 5, Back to Basics](https://www.slynyrd.com/blog/2018/5/16/pixelblog-5-back-to-basics): piksellə dəqiq nəzarət və məqsədli rəng qrupları, səs-küy əvəzinə oxunan klasterlər.

Mətn prinsipləri istifadə edilib; istinadların assetləri yüklənməyib və kopyalanmayıb. 

`scripts/release-06-winter-props/build.mjs` mövcud JS SDK-nın `project.create`, `asset.create`, `layer.update/create`, `draw.stroke` (polygon, pencil, ellipse), `workflow.batch`, `asset.update`, `render.preview`, `editable_asset.export`, `project.export_file/import_file` alətlərini real native canvas üzərində çağırır. 6 blank asset, 314 native draw.stroke, 28 lay. Stil kilidi qəsdən bağlanmayıb: səhnə agentinin yeni qarlı material/character rənglərinə yer qalmalıdır. Script faktiki nəticənin hər rəngini elan edilmiş palitraya qarşı yoxlayır.

- 6/6 selected portable project reopen: native PNG byte exact.
- 28/28 izolə olunmuş lay native PNG hash exact.
- 6/6 individual editable asset export/restore: anchor, collision, lay adları, 28/28 isolated render tam eyni.
- Təzə SDK layihəsində ikinci müəllif resept replay: 6/6 PNG və 28/28 lay PNG byte exact; təzə ID-lər fərqlidir, archive hash eyni olmalıdır iddia olunmur.
- Müstəqil Pillow: 6/6 RGBA alfa 0/255, kənarda clipping yoxdur, kölgə xaric strukturların hər biri bir 8-neighbor bağlı komponent, baca nöqtəsi şəffaf deyil və tünd açılış rəngidir. Dörd ağac üçün 6 anchor-hizalanmış struktur-siluet IoU cütləri 0.1662–0.4393; bu, fərqli siluetin sübutudur, bədii bal deyil.

Sübutlar: `sample/release-06-winter-props` daxilində `manifest.json`, `northwind-props.spriteforge`, individual `.sfasset.zip`, 28 isolated PNG, `board-native.png`, `board-3x.png`, `sdk-log.json`, `editable-roundtrip.json`, `fresh-sdk-replay.json`, `python-native-qa.json`.

## Dürüst vizual qiymətləndirmə və alət zəifliyi

Native 1× və nearest 3× lövhə gözlə yoxlanılıb. Qar kütlələri, baca, isti pəncərə, ağacın kökü və müxtəlif tac siluetləri oxunur; lodge damı və yan fasadı eyni konstruksiya nisbətində görünür, woodshed həqiqətən açıq odun daxili olan fərqli tikilidir. Bununla belə, ağac budaqlarının bəzi horizontal qatları hələ stilizə edilmiş və bir qədər kəskin görünür; evin ağac taxtaları sadələşdirilmiş, odun parçaları kiçik miqyasda qruplaşmışdır. Premium səviyyə və ya user acceptance iddia edilmir. Praktiki səhnəyə yerləşdirmək üçün qaydalar agentə verilib; ayrıca engine scene yoxlamalarını həmin agent təqdim edir.

Mövcud native şəffaf canvas, editable layers, polygon/pencil, batch, anchor/collision metadata və portable export bu iş üçün tam yararlı oldu. Çətin hissə alətin texniki işləməsi deyil, əl ilə konstruksiya qərarlarıdır: asimmetrik budaq, qarın həqiqi yığımı, dam təmasları və baca nöqtəsi müəllif tərəfindən müəyyən edilməlidir. Bu işdə avtomatik qar yükü, botanika inference və fiziki snow/weather simulyasiyası yoxlanılmayıb və əlavə generator yaradılmayıb. No push/main/release.

Reproduksiya:
```sh
node scripts/release-06-winter-props/build.mjs /tmp/winter-props
node scripts/release-06-winter-props/check-editable.mjs /tmp/winter-props
python3 scripts/release-06-winter-props/qa.py /tmp/winter-props
```
