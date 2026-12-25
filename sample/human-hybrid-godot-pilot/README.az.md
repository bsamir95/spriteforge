# Godot 4.8 redaktə olunan insan rig-i — məhdud FK pilotu

Məqsəd: mövcud PNG/metadata əsaslı Godot ixracını əvəz etmədən, daha sürətli skelet redaktəsi üçün doğrudan Godot `Skeleton2D`, `Bone2D`, ayrı `Sprite2D` layları və `AnimationPlayer` treklərinin texniki imkanını yoxlamaq. Yeni generator deyil. Yalnız mənbə arxivindən çıxarılmış hazır orijinal insanın sağ görünüşlü layları və müəllif kadrlarından istifadə olunub.

**Mənbə:** `SpriteForge-Editable-Action-Pack.zip` → `human-right/editable.spriteforge` → `77ebc419-f80` (Manual actions — Native herbalist right). Mənbə arxivinin və idxal olunmuş layihənin əvvəl/sonra bərabərliyi yoxlanıb.

## Redaktə

1. Pilot ZIP-i boş qovluğa açın; Godot 4.8-də `project.godot` açın (PNG teksturalarını Godot özü import edəcək).
2. `actor.tscn` səhnəsi — 16 həqiqi `Bone2D`, 26 ayrı `Sprite2D` və 6 animasiya. `Skeleton` altında sümük ağacı, hər hissədə layer ID/name/pivot metadata-sı var. `AnimationPlayer`-də klip seçib animasiya düymələrini redaktə etmək mümkündür.
3. `rig-manifest.json` orijinal native canvas/pivot/anchor, hər kadrın lokal və dünya sümük koordinatları, cels, görünürlük, z-order, müddət və hadisə metadata-sını saxlayır. Oyun event-lərinin icrası deyil, yalnız metadata. Godot səhnəsi neytral poza ilə açılır.
4. `verify.gd` yalnız QA üçündür, oyun runtime-ı deyil. Mövcud SpriteForge PNG+JSON paketi istifadəçinin əvvəlki əsas ixracıdır.

## Dəlil

| Klip | Fərqli kadr | Oynatma occurrence | Müddət | Loop |
|---|---:|---:|---:|---|
| Sakit | 5 | 5 | 1570 ms | bəli |
| Yerimə | 8 | 8 | 800 ms | bəli |
| Qaçış | 8 | 8 | 520 ms | bəli |
| Hücum | 3 | 4 | 460 ms | xeyr |
| Tullanma | 4 | 5 | 630 ms | xeyr |
| Ölüm | 3 | 3 | 860 ms | xeyr |
| **Cəmi** | **31** | **33** | | |

- Godot 4.8-stable (official), X11, Mesa llvmpipe OpenGL 4.5 Compatibility; həqiqi 32×32 şəffaf `SubViewport` framebuffer. `AnimationPlayer.advance()` ilə müəllif müddətlərinə əsasən hər occurrence ortasında real GPU/software OpenGL render ölçülüb. **33/33 RGBA byte-exact, 33 792 müqayisə edilmiş piksel, 0 fərq.** 3 dövrün əvvəlki kadrına qayıtma və 3 klipin son kadrda dayanması: 6/6 dəqiq. Təkrar hold kadrları ayrıca müddəti saxlayır, bir klipin 136 separat property track-i var.
- 528 sümük koordinatı ölçüldü: maksimum mövqe fərqi 0.0000026974 px, maksimal rotasiya fərqi 0.000000078591 rad. Native pivotlar, parent əlaqələri, 26 qat teksturaları, offset, görünürlük və z-order orijinalla exact. Ayrı cels (132 unikal PNG), tam kadr teksturasına çevrilməyib.
- Neytral kadrda həqiqi `Bone2D` qol rotasiyası +25° edildi, framebuffer 53 piksel fərqləndi, parent transform eyni qaldı, geri qaytaranda byte-exact.
- 6 orijinal klipdə effektiv z-order eyni idi. Ona görə əlavə, izolə edilmiş native layer-order testində ön qol və gövdə sırası dəyişdirildi: SpriteForge müqayisə rəsmi 16 piksel fərqli idi, Godot renderi onunla byte-exact oldu; əvvəlki sıra qaytarıldıqda exact.
- Müstəqil Python/Pillow bütün 31 native unikal Godot PNG faylını mənbə raw RGBA hash-ləri ilə yenidən müqayisə etdi, həmçinin 6 klip sonu/dövr PNG-sini və z-order diaqnostikasını yoxladı. Godot import zamanı şəffaf RGB border düzəlişi raw RGBA müqayisəsinə təsir edə bilər, buna görə QA mənbə PNG-ni importdan deyil, birbaşa diskdən oxuyur.
- Bu texniki pilotdur, əvvəlki insan artwork-ünün premium səviyyə qəbulunu bildirmir.

## Sərhədlər

Yalnız mövcud FK-only 6 klip, native tam RGBA 32×32, normal blend, 0/1 opacity, mesh/attachment olmayan sağ görünüş. `prepare.mjs` bu sərhədlərdən kənarı qəsdən rədd edir. Skelet hierarchy lokal FK ofset və bucaq dəyərləri ilə ixrac olunub; IK chain və real Godot IK modifier, mesh/weight, qismən alpha, multiply/add blend, güzgü, digər 10 klip, dünya təmas kilidi, hitbox və event runtime yoxdur. Universal exporter, avtomatik yeni animasiya və Godot-dan SpriteForge-a geri idxal deyil. Godot fırlanmalarında half-pixel hədləri və platforma GPU fərqləri digər artlar üçün ayrıca yoxlanmalıdır; bu pilot pixel parity-ni ümumiləşdirmir.

## Təkrarlama

Repo kökündən Node 24, Godot 4.8, müstəqil yoxlama üçün Python/Pillow (runtime asılılığı deyil). Əvvəlki editable action pack tələb olunur:

```sh
bash sample/human-hybrid-godot-pilot/run.sh ../SpriteForge-Editable-Action-Pack.zip output/human-rig-replay
```

Həqiqi framebuffer sınağına non-headless ekran lazımdır. Yalnız izolə edilmiş CI/container-də Xorg dummy + llvmpipe olduqda `SF_ISOLATED_XORG=1` seçilə bilər. Başqa kompüterdə öz Godot ekranından istifadə edin. Windows-da addımlar ayrı icra oluna bilər: `node …/prepare.mjs <zip> <out>`, Godot `--headless --editor --path <out> --import`, `--headless --path <out> --script build.gd`, daha sonra **headless olmadan** `--path <out> --rendering-method gl_compatibility --script verify.gd`. `python …/proof.py <out>` və `python …/package.py <out>` nəticə ZIP-i hazırlayır.

Repo-da yalnız source skriptlər, JSON hesabatı və bu izahat saxlanılır. Yaradılmış Godot səhnəsi, PNG-lər və ZIP ayrıca output; production tool və əsas export dəyişməyib.
