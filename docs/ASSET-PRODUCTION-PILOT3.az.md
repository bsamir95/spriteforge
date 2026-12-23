# SpriteForge — üçüncü native art pilotu

**Məqsəd:** eyni oyun dünyasına uyğun orijinal təbiət obyektləri və onların materialını çəkən təkrar istifadə olunan alətlər. Mənbə 927dbd9 branch-in davamıdır. 28 ortaq rəng, yuxarı-sol işıq, üçdə-dörd kamera, 32px dünya tile-ı və 1px məntiqi piksel. Heç bir hazır görüntü kopyalanmayıb, şəkil generatoru istifadə edilməyib.

## Native ölçü və vizual qiymət

| Yeni obyekt | Kətan | Sadə səth | Yeni fırça | Əl ilə son |
|---|---:|---:|---:|---:|
| Budaqlanmış qızılağac | 64×80 | 6,0 | 6,6; volume70 **6,9** | 7,5 |
| Cırtdan ardıc | 40×40 | 5,7 | 6,3; volume70 6,3 | 7,2 |
| Laylı iti qaya | 56×52 | 6,6 | 7,2 | 7,8 |
| Aşınmış alçaq qumdaşı | 64×44 | 6,0 | 6,6 | 7,2 |

Bunlar müstəqil vizual qiymətlərdir, avtomatik xal deyil. 8,5 keçilməyib. Material alətləri səthi ilkin blokdan daha yaxşı edir; əl ilə çəkilmiş daha yönlü işıq, kontur və detal hələ üstün olduğu üçün son dörd obyekt manual variantla saxlanılıb. Qumdaşının isti tonu və bəzi ağac taclarının təkrarlanan forması hələ təbii görünüşü məhdudlaşdırır.

## Ümumi rəsm alətləri

- `draw.foliage_clusters`: seçilmiş palitra rənglərinə iri və kiçik yarpaq qrupları, ölçü/sıxlıq/seed/işıq. Seçimdən kənar, kontur, alfa və qorunan piksellər dəyişmir. Optional volume 0–100 (default 0) iri bağlı tac kütlələrini işığa görə ayrıca formalaşdırır. 70 dəyəri real alder sınağında daha yaxşı, ardıcda eyni qiymət alıb.
- `draw.stone_facets`: seçilmiş daş səthində az sayda bütöv bucaqlı işıq-kölgə müstəviləri, material rampası, miqyas, istiqamət, seed və məhdud çatlar. Kontur/şəffaflıq və təsdiq olunmuş maskalar dəyişmir. Daş geologiyasını avtomatik tanımır.
- `quality.review_prop_kit`: 1–12 statik prop üçün eyni dünya toru, piksel sıxlığı, perspektiv, istifadə olunan rənglər və istifadəçinin seçdiyi görünən ölçü diapazonları. Şəffaf yer kölgəsi bədən ölçüsü sayılmır. Texniki yoxlama art direktorun vizual qərarını əvəz etmir.

SDK, CLI, REST və compact MCP eyni piksel nəticələrini verir. Vizual redaktorda Properties → Pixel effects altında hər iki fırça üçün seçilmiş rənglər, işıq, miqyas, əvvəlcədən baxış, təsdiq və bir geri alma əməliyyatı.

## Ölçü və üslub sübutu

Alder Trail 448×352, 7 unikal obyekt, 13 yerləşdirmə. Faktiki opaque görünən ölçülər 32px tile vahidində (yuvarlaqlaşdırılıb): ev 2,531×2,563; əvvəlki ağac 1,844×2,219; kiçik qaya 1,063×0,844; alder 1,844×2,25; ardıc 1,094×1,063; laylı qaya 1,531×1,375; qumdaşı 1,75×1,063. 7/7 seçilmiş ölçü diapazonu və metadata uyğun, palitradan kənar qeyri-şəffaf piksel yoxdur. Şəkillər native ölçüdə yerləşib; 2× önizləmə yalnız nearest-neighbor böyütmədir.

Müstəqil baxışda evin qapısı, gövdə və qayalar bir-birinə nisbətən inandırıcı cozy stilizasiya göstərir; bütün materialların yuxarı-sol işığı və isti konturları ortaqdır. Təkrarlanan obyektlərin eyni silueti, qayanın nisbətən qalın konturu və köhnə torlu terrain fonu hələ premium səhnə təəssüratı vermir. Terrain alqoritmi bu işdə dəyişməyib.

- Godot 4.8: 154 native TileMapLayer hüceyrəsi; 13 toqquşma sahəsi, 4 dünya sərhədi; hərəkət, Y-sort və ağac tacının altında keçid.
- Phaser real Chromium: 13 yerləşdirmə, 52 faktiki framebuffer pikselinin SDK önizləməsi ilə eyniliyi, klaviatura hərəkəti.
- Dörd editable arxiv, native layihə, palitra, qatlar, pivot və collision müstəqil bərpa sınağından keçib.

## Təkrar icra
```sh
node scripts/fixtures/asset-production/assemble-pilot.js scripts/fixtures/asset-production/pilot3-inputs.json output/pilot3 --natural-backdrop --scene-config scripts/fixtures/asset-production/pilot3-layout.json
SPRITEFORGE_SCENE_RUNTIME_ONLY=1 node scripts/check-scene-godot.js output/pilot3/alder-trail-godot.zip
node scripts/fixtures/asset-production/check-pilot-phaser.js output/pilot3 alder-trail
```
Redaktə olunan səhnə və prop kit-in ölçü hesabatı `sample/asset-production-pro/pilot3/` daxilindədir.

Yaradıcı istinadlar: [SLYNYRD Top Down Trees](https://www.slynyrd.com/blog/2023/5/22/pixelblog-44-top-down-trees), [Texture](https://www.slynyrd.com/blog/2018/2/15/pixelblog-2-texture), [Rocks](https://www.slynyrd.com/blog/2019/1/22/pixelblog-13-rocks). Yalnız yarpaq qruplarının formalaşması, materialın fiziki fərqi və ölçülü piksel klasterləri barədə prinsiplər götürülüb.
