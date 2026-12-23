# SpriteForge — Modular Asset Construction / Building Constructor, Pilot13

## Məqsəd və baza auditi

İstifadəçinin 6 orijinal tikili pilotundan daha böyük məqsədi: hazır şablon generatoru deyil, rəssamın çəkdiyi təkrar istifadə edilə bilən modullardan redaktə olunan, oyun üçün hazır müxtəlif obyektlər quran ümumi native sistem. Əvvəlki `component_assembly.preview/apply` eyni ölçülü canvas-dan tək mənbə qatlarının kopyasına imkan verirdi. O, saxlanılır; yeni sistem əsaslı şəkildə müxtəlif ölçülü çoxsaylı mənbələr, təkrar komponent, struktur recipe, uyğun bağlantılar və ayrı output asset verir. Baza `d458a95`, ayrı `work/environment-production-pilot13`; əvvəlki branch-lar qorunub. Push/main/release yoxdur.

## Cari işlək imkanlar

- `modular_assembly.preview/apply`: 1–12 hissə, maksimum 24 müstəqil normal native raster qat, 256px canvas və mənbə limitləri. Hissələr aşağıdan yuxarı ardıcıllıqla, eyni mənbə təkrar edilə bilər. Fərqli ölçülü hissələr integer piksel koordinatında mənbə anchor vasitəsilə yerləşir; heç bir scaling, clipping, flatten, mənbə redaktəsi və ya implicit collision yoxdur. Çıxış ölçüsü, pivot və collision açıq təyin olunur.
- Deterministik read-only preview, project version + fingerprint nəzərdən keçirildikdən sonra bir Undo ilə yeni draft. Mənbənin sonrakı redaktəsi əvvəlki draftı səssiz dəyişmir. Eyni recipe yeni nüsxə yaradır; sərbəst placement və typed attachment arasında seçim.
- `modular_component.register`: mövcud native asset üçün ixtiyari kind/category və unikal adlı native socket (`point`, `accepts`). İki tərəf təsdiq etməlidir; child əvvəlki parent socket-ə piksel-dəqiq bağlanır, uyğun olmayan, qeydiyyatsız və xaricdə olan bağlantı rədd edilir; dövr yoxdur. Descriptor portable project və native editable `.sfasset.zip` ilə saxlanılır. Qeydiyyat artwork-u dəyişmir. Həndəsi səth uyğunluğu avtomatik infer edilmir: rəssam anchor və accepted kind-i açıq təyin edir.
- Manual UI: köhnə Component Assembly saxlanıb; Modular Construction panelində fərqli mənbə/qatlar, integer pivot/yer, order, native 1× preview, eyni project JSON recipe download/restore, başqa project və stale source rəddi. Komponent socket editorunda real native pixel click seçimi, qarşılıqlı uyğun socket filtri. Desktop və AZ390 Chromium actual proof, SDK/CLI/REST/compact MCP eyni nüvə.
- Project Style Profile: native pixelScale/worldScale/tileSize/perspektiv metadata müqayisəsi və locked palette raw/result validasiyası. Birləşmiş təqdimat kitinin müstəqil nüsxəsində 32px world grid və eyni perspektiv təsdiqlənib, artwork tam eyni qalıb. İşıq/kölgə və materiallar hazırda rəssamın modul piksel qatlarıdır, avtomatik material tanınması və ya relight deyil.
- Standalone editable asset və portable project; faktiki `export.asset` 1× PNG + JSON (pivot/collision) altı tikilidə sınanıb. JSON recipe mənbə ID-ləri olan eyni project üçündür; standalone modulu başqa project-ə restore edəndə ID mapping nəzərə alınmalıdır.

## Altı real nəticə

25 native building modulu (13 ilkin, 12 əlavə), 5 native hasar/nişan hissəsi. Altı tikili eyni generik alətlə orijinal piksel artwork-dan qurulub, heç bir üçüncü tərəf pikseli istifadə olunmayıb:

| Tikili | Native ölçü | Struktur |
|---|---|---|
| Kənd evi | 128×112 | plaster wall, gable roof, qapı, iki pəncərə, baca |
| Anbar | 128×112 | timber wall, fərqli gambrel roof, iri qapı |
| Dükan | 128×112 | eyni divar, hipped roof, vitrin, fərqli qapı/awning |
| Ferma evi | 168×120 | ilkin casa hissələri + aşağı və geniş annex |
| Tövlə | 160×112 | enli aşağı dam, təkrar post, üç açıq/hay bay |
| Su dəyirmanı | 168×112 | əvvəlki divar/dam, ayrıca native şaqqalı ox və yan static wheel |

Native preview və müstəqil source blit dəqiqliyi, standalone editable ZIP və portable reopen, bir apply revision, Undo/Redo, source PNG dəyişməzliyi. Altı artist-declared registration-point recipe əvvəlki 6 PNG ilə byte-exact. Birləşmiş kit 25 source kind qeydiyyatı, **6 real typed komponent** (wall, gable roof, door cottage/shop, paired windows, chimney) və real cottage 4 bağlantı; digər modullar üçün artist anchor/manual native yerləşdirmə var, typed uyğunluq avtomatik elan edilmir. Real UI-də cottage 6 part / 4 link, alternativ shop door archive-dən restore edilərək uyğun socket ilə dəyişdirildi; əvvəlki PNG qorundu. 3 müxtəlif hasar kompozisiyası (bağlı gate, açıq boşluq, L künc) də generik recipe ilə qurulub.

Müstəqil vizual qiymət: ilkin 3 family **8.4/10** (8.1→8.4); əlavə 3 family **8.4/10** (8.2→8.4), hasar/nişan **8.2/10**. QA 1× və böyüdülmüş real görüntülərdə aparılıb. Sabit fasad/modul geometriyası, mill wheel statikdir; daxili tövlə gəzinti, dam açılması, dinamik işıq və su mexanikası yoxdur.

## Real village/engine

İlkin Hawthorn 704×448: 308 native TileMap hüceyrəsi, 31 prop, 28 authored footprint; Godot 4.8 actual TileMapLayer + ayrı path layer/Y-sort və blocker; Phaser 315392 real terrain/path framebuffer pikselləri, 93 görünən prop sample, actor fiziki stop. Vizual 7.9→8.2/10, əyri yollar/bağlı bağ girişindən sonra.

Altı tikili ilə final 864×512: **432 native tile, 27 prop, 33 prop footprint və 44 açıq bloklanmış su xanası**, 0 seam, portativ exact. 1:1 native Godot və Phaser export; əvvəlki mövcud natural water atlas slotlarını və sakit grass materialını yalnız bu test səhnəsində birləşdirdik; köhnə su renderer dəyişməyib. Artifact iki mərhələli metadata uyğunlaşdırmadan sonra PNG və iki engine ZIP byte-exact. Real Godot 4.8 sahə və native Y-sort yoxlaması, Phaser real 442368 framebuffer pikselləri, 81 görünən prop sample və actor y=158 fiziki stop. Su çarxı sahildə statik dekor; su animasiyası, native shoreline professional səviyyəsi və hydraulics iddiası yoxdur. Müstəqil scene grade **8.3/10**: altı tikili fərqlənir, vahid material/ölçü, amma makro pilləli sahil və ritmik grass təkrarı hələ görünür. Tiled burada real tətbiqdə oynadılmayıb.

Ayrı müstəqil QA: 13 module archive → 3 building, exact independent RGBA compositor, SDK/CLI/compact MCP parity, portable recipe replay; Godot 280 native tile / six prop footprints + blocked/boundary, actor movement; Phaser 286720 native framebuffer, 12 visible prop samples, front/behind traversal və Y-sort. Sonra 5 typed native cottage module / 4 links, incompatible/unregistered rejection, descriptor-bearing ZIP restore, one actual MCP PNG.

## Yol xəritəsinin növbəti addımları (hazır deyil)

1. Parametrik genişlik/uzunluq: hazır native span/cap/post modullarından bay sayına görə plan qurmaq, dam/divar uyğunluğunu ölçü sinfi ilə yoxlamaq, avtomatik stretch **etməmək**. Fərqli 168px/160px pilotlar native kompozisiyadır, limitsiz proportion generatoru deyil.
2. Daha geniş semantic socket qaydaları: base/upper edge, roof pitch/span, doorway/window fit, stair/foundation əlaqəsi; user custom component registration üçün əlavə QA. Kitin modulları arasında bütün typed cütlər avtomatik uyğun elan edilmir.
3. Material-aware alətlər: authored material ramp/role, yuxarı-sol işıq və kontakt kölgəsini reuse etmək, döşəmə/divar/dam və metal/taxta üçün fərqli pixel detail; avtomatik render hazır deyil. İstifadəçi manual draw/edit/import artıq mümkündür.
4. Növbəti domain: ağac gövdə/budaq/canopy, daş facades, mebel, arbitrary native props; eyni nüvə, domain qaydaları ayrı. Terrain/su/elevation işi səhnə keyfiyyətini artırmaq üçün ayrıca planlanır. Branch əvvəlki bəyənilmiş suya toxunmur. Böyük project ölçü həddi hələ 12MB decoded; 960×576 geniş 6-tikili fixture limitsiz sayılmadığından 864×512 native və focused project seçildi; data itirilmədi.

Referanslar: [Stardew Valley](https://www.stardewvalley.net/media/), [Fields of Mistria](https://www.fieldsofmistria.com/presskit), [Mana Seed Iconic Homestead](https://seliel-the-shaper.itch.io/iconic-homestead), [Kenmi village](https://kenmi-art.itch.io/cute-fantasy-rpg/devlog/1089694/cute-fantasy-update-12-village-overhaul), [Godot native tilemaps](https://docs.godotengine.org/en/stable/tutorials/2d/using_tilemaps.html). Art-direction prinsip kimi; heç bir xarici pixel import/copy deyil.

## Real təkrar sınaqlar

```sh
node scripts/fixtures/asset-production/modular-village-components.js output/building-modules
node scripts/fixtures/asset-production/modular-village-extensions.js sample/asset-production-pro/pilot13-buildings output/extended
node scripts/fixtures/asset-production/check-modular-village-sockets.js
node scripts/fixtures/asset-production/build-unified-modular-kit.js output/unified-kit
node scripts/fixtures/asset-production/replay-modular-village.js sample/asset-production-pro/pilot13-six-buildings-layout.json output/six-village
CHROMIUM=/path/to/chromium node scripts/fixtures/asset-production/check-hawthorn-village-runtime.js output/six-village
CHROMIUM=/path/to/chromium node scripts/check-modular-assembly-browser.js output/modular-ui
CHROMIUM=/path/to/chromium node scripts/check-modular-sockets-browser.js output/sockets-ui
```

Birləşdirilmiş bütün production kodunda **471/471** test keçdi, 0 fail/skip/timeout (233282 ms). Actual scene/engine/browser/archiv və source reuse sınaqları ayrıca keçdi. Layihə branch və tam ehtiyat nüsxəsi saxlanılır.
