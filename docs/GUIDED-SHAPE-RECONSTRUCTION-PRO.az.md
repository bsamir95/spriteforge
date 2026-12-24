# Guided Shape Reconstruction Pro

Baza ab33a61; yeni branch `work/guided-shape-reconstruction-pro`. Məqsəd yalnız rəngi dəyişmək deyil, itmiş kontur/siluet və mövcud planar hissələri dəlil əsasında bərpa və uyğunlaşdırmaqdır. No push/main/release.

## 1. İtmiş forma: dondurulmuş real nümunələr

40e2394, 6a38321. CC0 xarici daş tağ (32×32) və iki native, əvvəl müəllif tərəfindən çəkilmiş təkrarlanan detal (cüt pəncərə, qapı dirəyi), ayrıca asimmetrik nişan negative-control. [Source/permission və dəqiq metadata](../sample/guided-shape-reconstruction/README.az.md). Mənbələrin zədələri nəzarətli şəkildə əvvəlcədən yaradılıb; orijinal pixel truth müstəqil test üçün saxlanıb. Native donorun və boş hədəfin koordinatlarını insan/agent göstərib. Naməlum obyektin itmiş hissələrini generativ təxmin etmək iddiası yoxdur.

[Aseprite seçim/transform sənədi](https://aseprite.org/docs/transformations) adi redaktəyə istinad; [PatchMatch, Barnes və b., 2009](https://pixl.cs.princeton.edu/gfx/pubs/Barnes_2009_PAR/index.php) mövcud uyğun kontekstdən image patch correspondence prinsipinə istinaddır. Bu işdə onun randomized search alqoritmi deyil, daha sərt explicit native donor və exact context yoxlaması tətbiq edilir.

- Paired windows: 90 itmiş opaque piksel, +53 x tam uyğun donor, 324/324 exact opaque context, 6 rəng; nəticə 90/90 exact GT. Səhv mirror 312/324 context və 60/90 exact; yanlış +54 x 105 hədəfdən kənar dəyişiklik, 82 opaque overwrite, bir protected blank dəyişir. Köhnə reviewed workflow yenə token verirdi. Bu yalnız read-only yanlış-offset sınağıdır, source-a tətbiq edilməyib.
- Gate post: 45/45 exact GT, 95/95 context, 7 RGB; səhv mirror 59/95 və 9/45 korrekt.
- Asymmetric sign: səhv donor 2/26 context, məhz bir exact rəng; zorla köçürmə 6 itmiş alpha-nı doldurur, amma 0/6 exact RGB. Heç nəyi uydurmamaq üçün rədd.
- Actual CC0 arch: sağ sütun/ayaq konturunda 70 seçilmiş piksel yoxa çıxarılıb. Donor x1 y16 8×16 → dest x24 y16 (+23 x), 58 exact opaque context. Mövcud selection.transform copy ilə 70/70 exact RGBA, 0 outside, bir Undo, source/portable archive qorundu. Səhv +22 x preview 10 qorunan outside dəyişiklik, 11 alpha və 61 RGBA mismatch ilə review-token verirdi; bu sınaq saxlanılmayıb.

![Tağ: mənbə, kontrollu zədə, düzgün bərpa və rədd edilən yanlış offset](../sample/guided-shape-reconstruction/reviewed/arch-repair-board-4x.png)

Bədii qiymət: native arch əvvəlki siluetinə dəqiq qayıdır; orijinal bədii keyfiyyət dəyişmir. Təkrarlanmayan və ya material işığı fərqli hissələrdə avtomatik mirror tətbiq olunmur. Möhkəm texniki əsas olmadan bərpa edilməməsi düzgün nəticədir.

## 2. Təhlükəsiz production repair

İstifadəçi yoxlanılacaq donor rectangle, hədəf origin və hədəfdə tam binary boş damage selection seçir. `reference_repair.preview/apply`: translate/flipX/flipY, native integer, kəsilmə və interpolasiya yoxdur. Şəkildə görünən opaque donor və ya həqiqi boş context istifadə olunur. Eyni asset-də rect-lər üst-üstə düşmür. Qarşılıq gələn sağ qalan exact RGBA context match: ən azı 8 opaque match, 2 fərqli RGB, 20% dəstək. Hər hansı mismatch, unresolved donor, zəif evidence və locked palette uyğunsuzluğu abstain; qorunan, dolu, qismən alpha, görünməyən/örtülmüş/overlap və ya kətandan kənar giriş rədd. Target və donor mənbə dəyişmir; source/target fingerprint + project version, explicit review, ayrıca editable copy və bir Undo.

Bu, manual clone-dan fərqli olaraq **təhlükəsiz uyğunluq yoxlaması** verir; bütün itkin hissələrin hansı forma olması avtomatik tanınmır. Yalnız seçilmiş native pikselin keçərli homologu var.

Production actual arch: 70/70 exact, context 58/58 opaque and 8 colors, support45.31%; səhv origin 55 mismatch, flipX 53 mismatch, hər ikisində 0 changes. Mənbə, qalan 954 qorunan native koordinat, approval/version/fingerprint, preview read-only, one Undo, editable ZIP və portable reopen. Actual independent gate/window 45 +90 exact; SDK/CLI/REST/compact lean MCP eyni native PNG/fingerprint (3 image, no duplicate base64), invalid target/weak/mismatch/partial/locked palette/flipX/flipY. **6/6 focused test passed**; EN1440/AZ390 actual browser positive 90 pix and ground truth full RGBA exact, wrong mirror abstain, consent invalidation, source/profile/selection untouched, one Undo/no overflow. UI yalnız seçilmiş binary zədə sahəsinə işləyir; yeni canvas selection məntiqi yaradılmayıb.

![Actual browser review](../sample/guided-shape-reconstruction/reviewed/browser/repair-preview-1440.png)

## 3. Görünən müstəvi səth bucağı

`reference_plane.preview/apply`: explicit planar=true, native sourceRect tam opaque görünən sadə düzbucaqlı, 3 integer target edge anchor. Şaquli tərəf və orijinal hündürlük qorunur; en 80–100%, məhdud shear, inverse nearest native sampling. Digər qat, qoruma, clipping, bütöv source rəng itkisi və locked palette-dən kənar rənglər rədd edilir. Qalan source texel itkisi açıq metrikdir, yeni rəng yaradılmır. Explicit source rectangle selection-dan müstəqildir; mövcud selection dəyişmir. Məkan metadata-sı saxlanır, avtomatik dönmür; `metadataNeedsReview:true`. Bütöv obyekt və gizli tərəf yaranmır.

Actual native timber plaque: 24×18, 432 opaque source texel →396, 36 source texel discarded, 91.67% retained, 8/8 RGB, 0 hole, rare color texel loss 0. Native vertical frame və oblique grain açıq oxunur, əvvəlki rotate və axis resize ilə eyni deyil. 5/5 core +2/2 independent actual SDK/CLI/REST/compact lean MCP parity. Native PNG exact prototype. Actual EN1440/AZ390 browser sınağı dünən keçdi: invalid nonvertical input rejected, explicit consent, version, source/profile/pivot/anchor/collision unchanged, Undo, no overflow. UI report və ekranlar ayrıca sınaqda müşahidə edilmişdi; müvəqqəti fayllar resume zamanı əlçatan deyil.

![Düz lövhə: rigid rotate, resize və actual visible face transform](../sample/guided-shape-reconstruction/plane/comparison-ground-4x.png)

Əlavə native pəncərə holdout-da width16 slope4 414→368, width17 slope3 414→391, 7/7 RGB, 0 outside, 0 other changes, 1296 qorunan piksel. Ancaq dar muntin/şaquli çərçivə xətləri zəifləyir və yüngül variantda mərkəzi bar itir. Rəng sayı qorunsa da struktur detallarının qorunması kifayət deyil. Bu iki variant yalnız preview edilmişdir, premium nəticə olaraq qəbul olunmur. Növbəti əsas məsələ mühüm mənbə piksel zolaqlarını (muntin, ink, graining) explicit qoruyaraq compression.

![Pəncərə saxlanmış native preview variantları](../sample/guided-shape-reconstruction/reviewed/plane-holdout/window-projection-choices-4x.png)

## 4. Real mühərrik yoxlaması

Exact donor repaired gate 116×42, 45/45 selected missing, full original RGBA e59f341a… exact. Originating `Village fence native kit` scene, 384×288, 108 native terrain cells, 23 props, actual 32px actor, 10/10 style colors; yuxarıdakı proof JSON-da 7 əvvəlki prop index bir native gate ilə əvəzlənib, digər terrain/style/source dəyişməyib. Anchor [58,35], authored 96×4 footprint iki exact 48×4 footprint kimi export. Godot 4.8 actual native TileMapLayer, 19 reachable prop anchor + 4 boundary, Y-sort/movement; Phaser4 actual 1632/1632 opaque gate texel framebuffer, hər iki gate collision y167 exact, all local. Portable reopen and PNG byte equality. Plane ayrıca engine scene sınağı tamamlanmayıb (dünən limit), yalnız native tool/export/portable preview mövcuddur.

![Eyni native gate scene, damaged/restored](../sample/guided-shape-reconstruction/reviewed/scene/repair-scene-ab-native.png)

## 5. Regresiya və məhdudiyyətlər

Son normal əlaqəli suite 169/169, 0 fail/skip. Material kontrast və existing reference workflow qorunur; semantik bütün obyekt rekonstruksiyası və avtomatik perspective hələ həll edilməyib. Push yalnız ayrıca branch; main/release toxunulmur.

## 6. Struktur sütunlarının saxlanması (Dec24)

Əvvəlki hazır 7f520fd branch `work/reference-studio-pro-dec24` GitHub-a göndərilib və exact remote SHA təsdiqlənib (main ae2dcf0 unchanged). Yeni development branch `work/reference-plane-structure-preserve`.

Pəncərə holdout-da əvvəlki nearest projection 18→17 genişlikdə x32 source sütununu itirirdi. Bu sütun 15 glazed-row taxta muntin pikselini ehtiva edir; əvvəlki variantda iki şüşə sütunu bir böyük şüşə kimi görünürdü. Yeni optional `reference_plane.preview/apply` alətinin top-level `preserveColumns:[24,28,32,37,41]` parametri: istifadəçi explicit absolute source X seçir. DP monoton, unique source sütunları arasından target width qədər seçib legacy NN index-lərindən minimum kvadrat fərqlə bütün explicit sütunları saxlayır. Deterministic lexicographic lower tie. Pins absent → əvvəlki native PNG və fingerprint unchanged. Invalid/duplicate/descending/outside pins, width-dən artıq required rədd. Metadata source/target və guard-lar dəyişməyib, review/version/fingerprint/Undo. `structure` metadata actual preserved texel count, required/retained/dropped columns; user can see loss. Sütunlarla detail face geometry boyunca hərəkət edir, fixed protection mask deyil.

- Mild 18→17: x32 saxlanır, x33 dropped; 15/15 muntin, 115/115 pin texel, 391/414 native samples, 7/7 RGB.
- Strong 18→16: əvvəlki x28/x37 inner frame itkisi aradan qalxır; x29/x38 drop, 368/414 samples, 115/115 pins, 7/7 RGB. İki şüşə, horizontal sash və şaquli çərçivə oxunaqlıdır.
- Plaque daha əvvəl yaxşı idi; pins absent exact original.
- Native 1× / 4× visual A/B, independently exhaustive subset oracle, no new colors, no semantic feature detector. Bütün detallar avtomatik bərpa olunmur, horizontal foreshortening hələ bəzi nonpinned source column-ları atır.

![Pəncərə mild: original, legacy, structure preserved](../sample/guided-shape-reconstruction/structure/window-mild-ab-4x.png)
![Pəncərə strong: original, legacy, structure preserved](../sample/guided-shape-reconstruction/structure/window-strong-ab-4x.png)

Focused legacy+plane structure 10/10, independent production SDK/CLI/REST/compact lean MCP 2/2; old and new native exact RGBA oracle, 3 image no duplicated base64, invalid constraints/stale/guard refuse, one revision source unchanged, Undo/Redo/portable reopen. Tam repository regresiya bu kiçik opt-in əlavə üçün təkrar edilməyib.

Actual EN1440/AZ390 Chromium: current Reference Studio panel, click-toggle x32/native coordinate, green source-column guide, retained/dropped values shown, 23/23 selected texel, 391 projected, 7/7 RGB, zero holes. Old default exact, malformed pins reject, consent invalidated after changes, one Undo, source/profile/spatial metadata unchanged, no overflow. Existing projection UI used.

![Actual mobile review](../sample/guided-shape-reconstruction/structure/browser/structure-preview-390.png)
