# SpriteForge — dördüncü native pilot: forma ailələri və təkrarın azaldılması

Bu mərhələ yeni şəkil generatoru deyil. İstifadəçinin redaktə olunan orijinal rəsmləri əsasında forma ailəsini hazırlamaq, həmin ailənin variantlarını real səhnədə dəyişmək və eyni obyektin təkrar görünməsini azaltmaqdır.

## Orijinal yeni formalar

| Obyekt | Native ölçü | Müstəqil vizual qiymət |
|---|---:|---:|
| Küləkdən əyilmiş qızılağac | 64×80 | 7,5 |
| İki gövdəli qızılağac | 64×80 | 7,5 |
| Alçaq, qırılmış şist parçaları | 40×32 | 7,5 |
| Maili şist layı | 52×48 | 7,5 |

Dörd əsl fərqli siluet var. Əvvəlki ağac/qaya orijinalları saxlanılıb. Formanın pivot üzrə native maska fərqləri 641/639/1115/545 piksel mövqeyidir; heç biri orijinalın yalnız rəng dəyişməsi və ya güzgü nüsxəsi deyil. Bütün 7 prop eyni 28 rəngli palitra, 32px world tile, 1px grid, kamera və müəllifin qoyduğu ölçü diapazonlarında texniki yoxlamadan keçib. Ənənəvi 8,5 vizual hədəfi bu mərhələdə hələ keçilməyib. Qaya və ağac formalarında daha incə bədii material işlənməsi mümkündür.

## Reusable iş axınları

1. **Səhnə prop variasiyaları** — `scene.prop_variants.preview`: 2–8 açıq seçilmiş müəllif variantı olan ailələr üçün seed və yaxın məsafə parametri. Yerləşdirmə koordinatları dəyişmir. Hər üzvün ayrıca native anchor və collision müqaviləsi əvvəlcədən verilir; uyğun olmayan namizədlər tətbiq olunmur. Plan oxuma əməliyyatıdır; mövcud scene save qaydası ilə version-guarded bir revision, bir Undo. Scene Editor desktop və AZ390-də istifadəçi əvvəlcə hər variantın nümunəsini yerləşdirib ailəni seçə bilər. 
2. **Komponent yığılması** — `component_assembly.preview/apply`: 1–8 native raster qatı eyni ölçüdə başqa prop nüsxəsinə tam piksel sürüşməsi ilə, qaydaları qoruyaraq əlavə edir. Köhnə mənbə və hədəf saxlanılır. Yeni nüsxə ayrı redaktə olunan qatlar alır. Qat kənarına çıxan, perspektiv/miqyas uyğunsuz, palitra kilidinə zidd və qorunan pikselləri dəyişən əməliyyat rədd edilir. Yeni siluet üçün pivot/collision qəsdən avtomatik hesablanmır; istifadəçi yoxlamalıdır. Properties və qat menyusundan eyni ölçülü mənbə, görünən qat qrupu, piksel ofseti və yerləşdirmə sırası seçilir; real desktop və AZ390 önizləmə / saxla / Undo sınaqları keçdi.
3. **Siluet diaqnostikası** — mövcud `quality.review_prop_kit` optional `shapeReference` ilə native pivot üzrə opaque maska müqayisəsi aparır; eyni və güzgü silueti ayırır. Bədii qiyməti avtomatik təyin etmir.

## Səhnə A/B: eyni koordinat, eyni fon

512×384, 14 yerləşdirmə, 2 ailə və ev. Eyni başlanğıc səhnəsində radius 135px daxilində 9 eyni ailə üzvü cütü olub. Seed 137 ilə 9 prop dəyişdirildi, eyni yaxın üzv cütü 0 oldu. 39 namizəd yoxlanıldı. Hər iki ailədə bütün üç forma istifadə edildi. Bu konkret səhnə üçün ölçüdür, bütün xəritələrdə 0 zəmanəti deyil. Mənbə şəkillər, yerlər, fon və ev dəyişməyib; prop variantlarının native anchor və ayrıca collider-ləri istifadə olunub. Səhnədə odd ölçülü foot collider-in içindən 1px, mühərrik limiti səbəbi ilə evin 66px native collider-indən 2px dar mərkəzlənmiş sahə seçilib; original asset collision məlumatı dəyişməyib.

Müstəqil vizual baxış eyni sahədə qaya və ağacların təkrarının aydın azaldığını təsdiqlədi. Mövcud kvadrat yol və seyrək ot teksturası əvvəlki terrain-dir, bu işdə dəyişdirilməyib və səhnə tam bədii oyun xəritəsi kimi təqdim edilmir.

- Godot 4.8: 192 native TileMapLayer hüceyrəsi, 14 toqquşma sahəsi, oyunçu hərəkəti, Y-sort və tacın arxasından keçid;
- Phaser real Chromium: 14 prop, 56 görünən framebuffer pikseli SDK ilə dəqiq, klaviatura hərəkəti;
- Native forma ailəsi A/B: 6 ayrı editable arxiv, mənbə pikselləri dəyişməyib, bütün palitra və pivot/collision yoxlamaları keçib;
- Komponent A/B nümunələri: 3 tac qatı köçürüləndə 538, qaya qırığı əlavə ediləndə 97 piksel dəyişdi. Native PNG replay dəqiqdir. Bu iki nümunə **redaktə olunan eskiz/proof**, yekun təsdiq edilmiş bədii prop deyil.

## Təkrar icra

Repo kökündə:
```sh
node scripts/fixtures/asset-production/compare-authored-variants.js scripts/fixtures/asset-production/pilot4-variants.json output/pilot4
SPRITEFORGE_SCENE_RUNTIME_ONLY=1 node scripts/check-scene-godot.js output/pilot4/variant-after-godot.zip
node scripts/fixtures/asset-production/check-pilot-phaser.js output/pilot4 variant-after
node scripts/check-component-assembly-art.mjs sample/alder-family-pro/alder-family-variants.spriteforge sample/asset-production-pro/pilot4/slate-family-variants.spriteforge output/components
```

Native müqayisə və redaktə olunan səhnə: `sample/asset-production-pro/pilot4/`. Müstəqil art QA: `tests/fixtures/native-art-pilot4/README.az.md`. Bu mərhələdə heç bir release və main birləşdirməsi yoxdur.
