# Native görünüş reseptləri — V6

Bu nümunələr yeni anatomiya generatoru deyil. Təsdiqlənmiş V6 ilkin bədən profillərinin rig-lənmiş **editable** istiqamət dəstləri SpriteForge daxilində çoxaldılıb. İstifadəçi eyni bədən üzərində material/saç/geyim variantı əldə edir, V6 mənbə dəyişmir.

| Variant | Native canvas | Saç/başlıq | Geyim |
|---|---:|---|---|
| Bağban | 16×16 (1×1) | kiçik papaq | gödəkcə xətti |
| Satıcı | 16×16 (1×1) | yana daranmış saç | önlük |
| Səyyah | 16×32 (1×2) | tünd yana daranmış saç | gödəkcə |
| Bitkiçi | 16×32 (1×2) | qəhvəyi uzun saç | önlük |
| Dülgər | 32×32 (2×2, enli) | işçi papağı | jilet |
| Dulusçu | 32×32 (2×2, incə) | bağlı saç | önlük |

Hər sətirdə ön, arxa, sağ və sol görünüş var. `comparison-labelled.png` əvvəl/sonra müqayisəsidir (4× nearest-neighbor, yalnız nümayiş üçün); `source-vs-variants-1x.png` native ölçüdədir. Bütün orijinal PNG-lər aid variant qovluğundadır. Orada eyni zamanda `export.asset` JSON-u və ilkin mənbəni də ehtiva edən tam redaktə olunan `editable.spriteforge` layihə var.

## Resept müqaviləsi

- `recipes.mjs` daxilində hər variantın material palitrası, saç/başlıq və geyim tipi deklarativ qeyd olunur. `appearanceMappings(recipe)` eyni rolları tapır: `Torso`, `Hair`, `Head`, `Neck`, `Far/Near upper arm`, `Far/Near forearm`, `Far/Near hand`. Bunları olan assetin lay ID-lərinə görə `palette.map_layers`-ə göndər. Eyni rənglər bütün yönlərdə və bütün painted cels-də dəyişir.
- `details(recipe,profile,direction,sourceLayerMaps)` yalnız `Hair` və `Torso` rollarında piksel dəyişiklikləri qaytarır. Piksel koordinatları sıxlaşdırılmış indekslərdir (`y*width+x`); `draw.stroke` əmrləri ilə native grid-də işə düşür. Gövdənin mövcud alfa maskasını və konturunu qoruyur. Papaq 1px önə çıxa bilər; bağlı saçın qısa ucu arxada maksimum 1px boyun nahiyəsini örtür. Ayaq/gövdə ölçüsü, pivot, anchor və sümüklər dəyişmir.
- Palitra map-i animasiya ilə işləmək üçün hazırdır, lakin bu pilotda animasiya edilməyib. Həndəsi detallar yalnız neytral bind-space-də sınaqdan keçib. Pose ilə hərəkət edən bağlı raster laylar üçün ayrıca animasiya sınağı, əl ilə sıralanmış kadr cels-ləri üçün isə hər kadrda uyğun detalların replay-i və vizual QA lazımdır. Bu pilotda yeni skelet, UI və ya avtomatik geyim uyğunlaşdırma aləti əlavə edilməyib.
- Mənbəyə dəyişiklik etmək əvəzinə `character.duplicate_direction_set` ilə müstəqil yeni 4-yönlü dəst yarat.

## Real yoxlamalar

`node sample/character-profile-motion-pro/variants/replay.mjs` — SpriteForge Engine vasitəsilə dörd yönlü native variantlar, `render.preview`, `export.asset` və `project.export_file` istifadə olunur. `python sample/character-profile-motion-pro/variants/compare.py` yalnız təqdimat müqayisəsi düzəldir (Pillow tələb edir).

- 6 resept, 24 native PNG + JSON ixracı.
- 24/24 variant PNG-ləri iki müstəqil icrada eyni SHA-256 verdi.
- 6/6 editable layihə yenidən açıldı, 24/24 variant və 24/24 mənbə görünüşünün PNG hash-i uyğun gəldi.
- 24/24 istiqamətdə canvas, anchor, pivot, skeleton, pixelScale, tileSize, worldScale və perspektiv eyni qaldı.
- Ayaq layları pikselə qədər eyni, saçdan başqa bütün qatlarda alfa maskası eyni. Mənbə laylarının PNG hash-i və mənbə layihə faylları dəyişmədi.
- Bu texniki pilotun bədii qiymətləndirilməsi: ayrıca başlanğıc görünüş variasiyaları təxminən **7.2/10**. 16×16 ölçüdə geyim detalları məhduddur; premium personaj dizaynı, işıq istiqaməti və geyim deformasiyası hələ iddia edilmir. Əsas nailiyyət təsdiqlənmiş proporsiyaların qorunmasıdır, yeni anatomiyanın vizual təsdiqi deyil.

## Eyni reseptin real animasiyaya tətbiqi

`motion-replay.mjs` 16×32 Bitkiçi görünüşünü native motion layihəsinin 4 yönlü editable surətinə tətbiq edir. `herbalist-motion/` qovluğunda faktiki SpriteForge export-ları: `Idle` (2 kadr) + `Walk` (8 kadr), 4×10 kadr, 4 native Walk GIF (1× və 4×), Idle GIF (4×), istiqamət dəsti ZIP, editable layihə, 1×/4× native PNG lövhələri, 1×/3× əvvəl-sonra müqayisə. Bütün nəticələri `proof.json` sənədləşdirir.

Palitra remap-ın hər painted cel-ə eyni tətbiqi yoxlanıb. Hər pose-da Head/Hair/Torso originallarının dəqiq tam-piksel translation olması yoxlanılıb; bundan sonra neytral detallar laylara həmin fərqlə replay olunub. Dəqiq translation olmayan pose üçün skript dayanacaq və həndəsi replay iddia etməyəcək. Bu universal deformasiya, ağıllı geyim retargeting və ya parçanın dinamikası deyil.

40/40 native kadrda 16 layın (640 lay-kadr kombinasiyasının) gözlənən piksel xəritəsi eynidir. 40/40 PNG export, 40+40 variant/orijinal portable reopen hash-i eyni, mənbə faylı dəyişməyib. Sümüklər, canvas, anchor, pivot, klip, kadr müddəti, hadisələr və cel-in piksel olmayan pose/placement sahələri saxlanıb. Hazırkı hərəkətin forma/hərəkət keyfiyyəti motion agentinin ayrıca QA-sına aiddir.
