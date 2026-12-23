# SpriteForge — ikinci native art pilotu

Əvvəlki `763cde5` tam nüsxəsindən bərpa edilmiş branch üzərində davam edildi. Yeni nümunələr əvvəlki ev/ağac/quyu reseptlərinin təkrarı deyil; bütün yeni rəsmlər SpriteForge alətləri ilə boş kətandan, eyni 28 rəngli palitrada, yuxarı-sol işıq və 32px dünya miqyasında çəkilib. Hazır kənar şəkil və şəkil generatoru istifadə edilməyib.

## Native orijinal nümunələr

| Obyekt | Ölçü | Redaktə olunan qat | Native əməliyyat | Müstəqil vizual əvvəl → sonra |
|---|---:|---:|---:|---:|
| Bazar köşkü | 88×80 | 7 | 220 | 8,1 → 8,1 |
| Bitkiçi dəzgahı | 72×64 | 9 | 143 | 7,8 → 8,1 |
| Daş tağ | 64×64 | 6 | 190 | 7,2 → 7,8 |

8,5 hədəfi keçilməyib. Köşkün parçalı kölgəsi və xırda məhsul qruplarında sıxlıq, tağın daş formalarında vahid qövs hissi, dəzgahda kontur qalınlığı hələ təkmilləşə bilər. Müstəqil QA zəif nöqtələri orta bal ilə gizlətməyib.

Üç ayrı editable arxiv və layihə tam açıldı, PNG piksel səviyyəsində dəyişmədi. Bazar çadırının ayrıca terracotta rəng variantı 286 `draw.pixel_runs` sətrində, bir reviziyada 679 piksel dəyişdirdi; orijinal, digər qatlar, alfa, pivot, collision, Undo/Redo və arxiv bərpası yoxlandı. Bu rəng variantıdır; yeni forma avtomatik yaradılması deyil.

## Ümumi istifadə edilə bilən alətlər

- `draw.material_courses`: seçilmiş rastr sahəsində verilən əsas rənglərə üfüqi/şaquli daş və taxta tikişi, qısa istiqamətli işıq. Palitra kilidi, kontur, şəffaflıq, seçilməmiş rənglər və qorunan piksellər saxlanır. SDK/CLI/REST/compact MCP eyni PNG verir. Properties → Pixel effects → Material tikişləri: seçilmiş rənglər, tikiş/işıq rəngi, interval, istiqamət, read-only önizləmə, review token ilə təsdiq və bir Undo. 1440px desktop və 390px Azərbaycan dili browser sınaqları keçdi. Real köşk və tağda A/B aparıldı; düz səthə başlanğıc detal verməkdə faydalıdır, əl ilə işlənmiş səthdən üstün deyil.
- Scene Editor üçün bir obyektdə 1–4 müstəqil anchor-nisbi toqquşma düzbucaqlısı. Köhnə tək düzbucaqlı dəyişməyib. Tağın iki sütunu bloklayır, ortadakı 16px keçid radiusu 5px test personajını buraxır. Godot və Phaser faktiki hərəkət sınağı keçdi.
- İstənilən 1–12 native arxiv və 1–32 yerləşdirməni manifestdən redaktə olunan səhnəyə yığan təkrar istifadə edilən sınaq skripti; əvvəlki səhnənin native PNG-si bayt səviyyəsində dəyişməyib.

## Səhnə və sınaqlar

`Willow Market`: 384×320, 8 unikal prop və 12 yerləşdirmə. Fon mövcud tileset-dən götürülüb; bu, yeni terrain keyfiyyəti iddiası deyil.

- Godot 4.8: 120 redaktə olunan TileMapLayer hüceyrəsi, 13 prop collision sahəsi, 4 dünya sərhədi, hərəkət, Y-sort və ağac tacının arxasından keçid.
- Phaser real Chromium: 12 prop, 48 faktiki framebuffer pikseli SDK önizləməsi ilə eyni, klaviatura hərəkəti, real tağ mərkəzindən keçid və hər iki sütunda dayanma.
- Tək collider istifadə edən köhnə anchor və əvvəlki standart səhnələrin PNG və Godot/Phaser ZIP-ləri 6/6 SHA yoxlamasında byte-exact.
- Browser tərəfdə Scene Editor-dan ayrı collider-lər yaratma, göstərmə, silmə və ixrac.

## Təkrar icra
Repo kökündə:
```sh
node scripts/fixtures/asset-production/assemble-pilot.js scripts/fixtures/asset-production/pilot2-inputs.json output/pilot2 --natural-backdrop --scene-config scripts/fixtures/asset-production/pilot2-layout.json
SPRITEFORGE_SCENE_RUNTIME_ONLY=1 node scripts/check-scene-godot.js output/pilot2/willow-market-godot.zip
node scripts/fixtures/asset-production/check-pilot-phaser.js output/pilot2 willow-market
```

Rəsm mərhələləri: `scripts/check-native-market-stall.js`, `scripts/asset-production/herbalist-workbench.mjs`, `scripts/draw-mossy-ruin.js`. QA müqayisəsi: `tests/fixtures/native-art-pilot2/README.az.md`. Redaktə olunan səhnə `sample/asset-production-pro/pilot2/willow-market.spriteforge`.

Növbəti dəyərli iş: bu alətlərin tamamilə fərqli formalara və materiallara tətbiqi (məsələn, ağacın yarpaq kütlələri və təbii qaya səthləri). Bu pilotda AI-nin ixtiyari yeni formanı avtomatik öyrənməsi və ya itch.io səviyyəsinə çatması sübut edilməyib.
