# Gecəlik variasiya – müstəqil layihələrin səhnə sınağı

Baza `870f8b68` (0.6.0-rc.1 qorunur). Bu source-only test sübutudur, yeni universal project merge API-si deyil. Mövcud `project.import_file`, `selectProjectAssets`, project export validatoru, `tileset.preview/save`, `terrain.path.save`, `building_constructor.placement`, `scene.stage.preview/save/export`, `quality.review_style_pack` çağırışları istifadə olunur.

## Müqavilə

- Hər ayrı layihə əvvəlcə rəsmi native import validasiyasından keçir. Yalnız explicit asset ID-ləri və mövcud sərt dependency closure seçilir. Eyni ID və fərqli məzmun rədd edilir; tam eyni ID bir dəfə saxlanır. Hər kadr və layın RGBA məlumatı, bütün asset metadatası (yeni project ID istisna), mənbə toxunulmazlığı yoxlanılır.
- Baza kimi əvvəlki Willow Market-in 32 tile/world, 1× piksel, 28 rəngli üslub profili saxlanır. Yeni rənglər audit üçün ölçülür; palitra yeni assetlərin bütün rənglərini birləşdirib süni 100% edilmir. Rəng və piksel miqyası deklarasiyası bədii qəbul demək deyil. Legacy `worldScale=1` materiallar yenidən yazılmır.
- Köhnə Willow Market və Pilot10 quiet materialları istifadə edilir; yeni səhnədə iki dəyişən deyil, eyni torpaq/işıqlandırma konteksti üzərində real struktur fərqi yoxlanılır.
- Original native binalar üçün `building_constructor.placement` dəyişilməz piksel hash-i, pivot və təsdiqlənmiş footprint-ləri saxlayır. Digər statik proplar üçün manual explicit anchor/footprint-dir. Native sərhəddən kənar görünən hissə rədd edilir. Mənbə PNG-lər dəyişmədən Godot/Phaser paket metadatası eyni və seçilmiş editable scene yenidən açılır.
- Scene/style-family project-level məlumatlarının universal merge-i bu pilotun scope-u deyil. Birgə cizgi yalnız təqdim olunan native assetlər üzərində vizual mühakiməyə kömək edir; avtomatik üslub qəbul edilmir.

## İcra

```sh
node --test tests/night-variation-integration.test.js
node sample/night-variation-integration/compose.mjs sample/night-variation-integration/baseline-layout.json output/variation-baseline
SPRITEFORGE_BROWSER_PATH=/path/to/chromium node sample/night-variation-integration/runtime.mjs output/variation-baseline
```

İlk izolə sınaq: dörd mövcud native mənbə layihəsi, 10 kompozit kadr və 44 lay-kadr dəqiq, 14 açılan kadr, 47 maska/256 kombinasiya/0 seam, iki müstəqil engine package metadata exact. İki focused test (münaqişəli ID və olmayan dependency rəddi daxil) keçdi. Bu ilkin, qəsdən iki obyektli placement fixture-dir; yekun gecə variasiyası səhnəsi deyil.

İlk real runtime: Godot 4.8, 2/2 prop anchor və reachable footprint, görünən RGBA və path overlay eyni; Godot import 7,164 tam şəffaf pikselin gizli RGB kanallarını dəyişdi (alpha 0; görünən rəng itkisi 0). Phaser 4.0, real Canvas 512×384, 2 prop, native tilemap + Arcade physics, klaviatura 119.17 px sağ hərəkət və ağacda collision, 0 səhifə xətası; 7 engine package faylı byte-exact. Əvvəlki system Chromium wrapper executable-i yox idi, ayrı headless Chromium ilə real sınaq edildi. Bu baseline runtime yeni variasiyaların yekun QA-sı deyil.
