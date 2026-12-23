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
