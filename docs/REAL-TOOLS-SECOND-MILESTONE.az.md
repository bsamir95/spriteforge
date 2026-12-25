# SpriteForge — sistem etibarlılığı, ikinci mərhələ

25 dekabr 2026. Məqsəd: ayrı-ayrı təsvirlərə xırda kosmetik düzəlişlər etmək deyil, müxtəlif assetlərdə istifadə olunan mövcud alətlərin real zəifliklərini həll etmək. Baza 14 branch-lik yoxlanılmış ehtiyat, remote `09a62102941a10834bb70b5a5c8ee6440679ef78`. Heç bir main merge, push, release və versiya artımı edilməyib.

## Tamamlanan istiqamətlər

| İş | Ayrı branch / commit | Dəlil |
|---|---|---|
| Materiala bağlı toqquşma | `work/living-map-pro` / `14de8f94` | 19/19 fokus; EN1440/AZ390; Godot 4.8 və Phaser 4 actual hərəkət |
| Fərdi humanoid skelet rolları | `work/human-animation-next` / `2b68d69e` | 23/23 fokus; 350 native kadr, 792 IK hədəfi (64 nisbi); EN1440/AZ390 |
| Müstəqil Python data qəbulu | `work/quality-data-preflight-pro` / `a9a5ab24` | 7/7 Python; 93 native nümunə, 26 851 etiketli piksel; model buraxılmayıb |

### Xəritə
Mövcud 32px tileset xəritəsi üçün könüllü, açıq şəkildə seçilmiş keçilməz 0/1 sinfi, manual maneə və körpü keçid istisnası. PNG, effektiv collision mask, brush, spawn və engine export eyni mənbədən istifadə edir. Yanlış spawn-a səbəb olan map paint/fill atomik bloklanır; əvvəlki səhnələrdə əl ilə verilən collision davranışı dəyişməz. Godot CharacterBody2D körpünü hər iki istiqamətdə keçdi (120.60px), suya girmə dayandı; Phaser Arcade də hər iki istiqamətdə keçid və su maneəsini təsdiqlədi. Bu binary xana modelidir, avtomatik material tanınması, sahil-piksel collision, vahid Terrain World elevation/Scene Editor sistemi deyil. `docs/SCENE-TERRAIN-COLLISION.az.md` və `sample/scene-terrain-collision-pro`.

### Animasiya
Real sınaqda öncələr işləməyən `near-grip`/`near-plant` kimi chain adları artıq düzgün son sümüyə görə həll olunur. Fərqli id-lər üçün altı açıq rol: baş, çanaq, yaxın/uzaq əl və ayaq. Named pose yaddaşı da nisbət dəyişiklikləri ilə birlikdə yenilənir. Dörd istiqamətli 350 kadr/60 klip native arxivi 0.94×0.94 variantda 350/350 dəyişir, 350/350 yenidən açılan render exact, 0 boş kadr, IK maksimum hesabi qalıq 5.617e-15 px. 104 canonical/rename FK və 85 real right work alias render müqayisəsi exact; yeni 40×40 əl ilə authored fərqli rig də yoxlanıb. Bu humanoid nisbət alətidir, arbitrary anatomy recognition, heyvan skeleti və ya yeni premium artwork iddiası deyil. `docs/HUMANOID-BODY-ROLES.az.md` və `sample/human-body-roles/proof`.

### Python
Pixel-boy/Sparklin Labs (validation), Alex's Assets (test namizədi) — iki yeni CC0 müəllif, 16 native nümunə, 2 510 yeni konservativ etiketli piksel. 93 nümunə, 12 müəllif, 19 orijinal fayl, 26 851 reviewed opaque, 12 312 unknown. Etiketlər kurator annotasiyası, müəllif ground truth deyil. 37→31 hazırlıq maneəsi, zero exact-transform duplicate; valideyn/data qrupları ayrıdır. Validation stone/ceramic ikinci müəllif və train stone/ceramic balansı hələ çatışmır. Kuratorun gördüyü yeni test namizədi möhürlü blind acceptance sayılmır. `--require-ready` exit 3; fit və runtime deployment edilməyib. `docs/MATERIAL-INDEPENDENT-INTAKE.az.md`.

## Lokal inteqrasiya və sınaqlar
- Əvvəlki dörd P0 düzəlişi, xəritə və animation branches ayrıca saxlanaraq `work/combined-regression-dec25` `9350cce2` ağacı lokal yoxlanıldı: **992/992**, 0 fail/skip, 820496.73ms. Log commit `06c213fe`.
- Yeni üç mərhələ ayrı `work/combined-regression-next` `296b82ce` ağacında birləşdirildi. Konfliktlər yalnız sənəd ledger və reviewed optional schema normalizasiyasında həll olundu; hər iki schema qaydası saxlanıldı. Frozen full/compact registry exact qaldı.
- Birlikdə **29/29 fokus** 0 fail/skip; Python preflight **7/7** yenidən keçdi. Yekun tam Node suite: **999/999**, 0 fail, 0 skip, 0 cancelled, 624006.24ms. Linux Node 24.24.0, optional Python3.12 / NumPy2.5.5 / OpenCV5.1.0, Tileset route aktiv, concurrency=4. Eyni testlər ayrıca focus və full-də təkrarlandığından test sayları toplanmır.
- `npm pack --dry-run` sənəd son checkpoint-dən əvvəl 0.5.0, 6 092 720 packed / 10 261 813 unpacked bytes, 516 entry. Bütün 17 dəyişən `core/public/server` faylı daxil oldu, research material korpusu və preflight skripti daxil deyil. Bu yeni clean npm install/runtime və remote CI sübutu deyil.
- Loglar `sample/reliability-integration-dec25/`-dədir. Native UI/engine proof ayrı branch-larda saxlanılıb. Real istifadəçi acceptance, Windows/macOS və GitHub CI son namizəddə yoxlanmayıb. GitHub əvvəlki workflow OAuth scope çatışmazlığına görə deferred; istifadəçidən indi yenidən login istənməyib.

## Sonrakı real işlər
1. Terrain World graph/curved rivers/elevation və Scene Editor tilemap arasında dürüst native model adapter: yeni generator yox, mövcud işləri vahid edit/export iş axınında saxla. Binary collision opt-in artıq tamamlanıb, yenidən yazma.
2. Fərqli topologiyalı quadruped/avian və fantasy anatomiyaları: explicit role və layer binding, gözlə görünən frame, manual edit, actual runtime; humanoid nisbət alətindən universal nəticə çıxarma.
3. İcazəli, müstəqil, balanslı train/validation və ayrıca möhürlü test korpusu; yeni model yalnız coverage və independent quality qapıları keçəndə.
4. Reference Studio köməksiz real PNG iş axınını və yeni obyekt kateqoriyalarındakı konstruksiya alətlərini sınamaq; eyni ağac/evin sonsuz recolor-u yox.
5. GitHub/CI və clean platform package; yalnız təsdiqdən sonra main və release. 0.5.0 hələ provisional, 0.6/0.7 hazır elan edilmir.
