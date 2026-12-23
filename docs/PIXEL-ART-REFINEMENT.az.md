# Pixel Art Refinement Studio — mərhələ 1: Unzoom

Məqsəd: kənardan gələn dəqiq tamölçülü nearest-neighbor böyüdülmüş piksel-artın orijinal native torunu bərpa etmək, yeni bədii təsvir yaratmaq deyil.

## Hazır olan iş

Reference Studio → Recover native pixel grid. PNG və JPEG faylı analiz edilir. 2×–16× tamölçülü kvadrat tor namizədləri, hər oxda phase, crop, görünən piksel və rəng sayı göstərilir. Bir neçə dəqiq miqyas mümkündürsə seçimi istifadəçi etməlidir. Heç biri avtomatik seçilmir. Əsaslı şəbəkə dəlili yoxdursa (foto/JPEG sıxışdırması, qarışıq ölçü, səs-küy), əməliyyat imtina edir, orijinala toxunmur.

Dəqiq vahid rəngli RGBA blokları geri bərpa edilir. Yalnız şəffaf padding kəsilə bilər. Yarı-şəffaf vahid bloklar olduğu kimi saxlanılır. Bu hələ perceptual lossy unzoom, semantik rəsm və ya palitra kvantlaşdırması deyil. Preview və reviewed fingerprint dəqiq source + lattice + layihə revision-u bağlayır; stale preview qəbul olunmur. Nəticə ayrıca yeni editable asset-dir, bir Undo. Mənbə fayl dəyişmir, rəng snapping tətbiq edilmir.

## Həqiqətən sınaqdan keçdi

- 9/9 son Windows fokus test: 5 core, 3 public API/transport, 1 statik browser route.
- İki asimmetrik shape × NN2/3/4/5/8/12, şəffaf padding və off-grid phase, opaque crop rəddi, qarışıq grid/partial alpha, native JPEG və səs-küy; exact RGBA.
- SDK, CLI və compact/lean MCP eyni native PNG, bir image cavabı; review, stale/invalid seçim, Undo/Redo və portable reopen.
- Actual Edge desktop 1440 və Azərbaycan dilində 390. Mənbə və nəticə üçün ayrıca zoom, explicit radio seçimi, preview read-only, bir revision editable copy, Undo, etibarsız gradient abstain.
- Real SpriteForge Pilot18 araba: 307×245 input (4× nearest-neighbor və qeyri-bərabər şəffaf padding), native crop 72×51 qaytarıldı. 4×/2× harmonic namizədlər, 4× açıq seçildi. Əsl cropped native RGBA ilə tam eyni. Source 1× və result 4× ekranda eyni vizual piksel ölçüsüdür.

## Planın qalan mərhələləri

1. Grid recovery hazırdır (dəqiq, itkisiz subset). Approximate şəkillər üçün confidence, residual maskaları və əl ilə crop/phase review sonrakı iş.
2. Adaptiv rəng azaltma, perceptual distance və pin edilən accent rənglər; material rollarını və alpha-nı qoruma, bütün animasiya kadrları üçün vahid palitra. Dithering default söndürülür. Bütün kadrlar üçün total unique RGB ≤ N; project locked palette uyğunluğu, preview delta.
3. Qarışıq tor/mixel, alpha anti-alias, şübhəli opaque edge blend və 4/8-neighbor isolated pixel diaqnostikası. Heç bir piksel sırf statistik şübhəyə görə avtomatik silinməməlidir.
4. Reversible import/refinement, originalı qoruyan edited copy; sprite-sheet frame alignment, pivot, timing, collision metadata. Mənbə yoxlaması və bir Undo.
5. Real, əvvəl görülməmiş assetlər, actual native 1× vizual baxış, UI/MCP/SDK/CLI parity və performans ölçmələri. Texniki bərpa peşəkar keyfiyyətli art generasiya etməklə eyni şey deyil.
6. Optional generative provider ayrıca mərhələ; istifadəçi API açarı olmadan lokal deterministic alətləri işlədə bilməlidir. Mövcud ev generatorunu qorumaq, daha çox şablon ev çəkməmək.

Referans: https://www.pixellab.ai/docs/tools/unzoom-pixelart ; https://www.pixellab.ai/docs/options/color
