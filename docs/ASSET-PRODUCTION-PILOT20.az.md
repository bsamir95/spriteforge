# Pilot 20 — Vahid native oyun üslubu

## Problemin diaqnozu

İstifadəçi düzgün qeyd etdi: eyni piksel ölçüsü eyni bədii üslub demək deyil. Pilot19-un real 640×448 səhnəsində evlər aşağı kontrastlı/yumşaq, ağaclar və araba daha qalın, tünd konturlu idi; zəmin monoton görünürdü.

[Auditi və ölçüləri oxu](../sample/asset-production-pro/pilot20-style-audit/style-audit.az.md). Native faktiki ölçülər (L* sərhəd mediana): evlər 44.23/48.06, ağaclar 18.44, araba 23.67. Bu dəyərlər bədii bal deyil. Mövcud 40 rəngli generic style palitrası səhnədəki 119 görünən rənglə kəsişmirdi; metadata pixel1/32px/three-quarter idi. Problemdən çıxış: material üzrə hue/value rolunu uyğunlaşdırmaq, bütün pikselləri eyni rənglərə məcbur etmək yox.

## Üslub müqaviləsi

Native 32px tayl, görünən personaj 23×27, upper-left light, lower-right shadow, isti timber/plaster/terracotta, muted sage/moss, material üzrə selektiv 1px tünd rəngli kontur, böyük oxunaqlı piksel qrupları və yalnız lazım olan yerdə xırda detal. Evin fasadı daha sakit, bitkinin həcmi oxunaqlı, araba canlı amma lazımsız sərt kontur olmadan. 

[Stardew Valley rəsmi media](https://www.stardewvalley.net/media/) və [SLYNYRD stil](https://www.slynyrd.com/blog/2018/7/14/pixelblog-7-developing-style), [proyeksiya](https://www.slynyrd.com/blog/2018/3/14/pixelblog-3-graphical-projections-1) vizual istiqamət üçün istifadə olunub; heç bir referans pixeli kopyalanmayıb.

## Eyni səhnənin həqiqi A/B-si

[Native 1× A/B](../sample/asset-production-pro/pilot20-style/scene-ab-native.png) · [Yekun](../sample/asset-production-pro/pilot20-style/scene-native.png).

- İki ev artıq işləyən `building_constructor` vasitəsilə **eyni plan, measurement, siluet, pivot və canon collision** ilə daha isti material rənglərində yenidən yaradıldı. A/B/C müqayisəsində (original, warm, daha dərin tünd) warm orta seçildi. 9,780 və 5,136 rəng pikseli dəyişdi, alfa dəqiq eyni. Yeni canonical collision placement etibarlıdır; əl ilə repaint edilmiş köhnə stale canonical metadata istifadə edilmədi.
- Beş native ağac/juniper rəngləri rol əsaslı dəyişdirildi (outer outline hue-tint, daxili qaranlıq plane saxlanır). Həddən artıq yumşaq ilk variant rədd edildi, balanslı seçildi. Alpha, anchor, collision, orijinal PSD deyil native editable source/ZIP exact.
- Araba və yeşiklərdə seçilmiş material/edge tint ayrı editable layerdə; canvas, alpha, pivot, collision və altında saxlanılan original layerlər eyni. Bu rəng overlay-i gələcək kontur dəyişikliklərində ayrıca nəzərdən keçirilməlidir.
- Sakit dünya-yerləşən dekorativ ot əlavəsi: native `draw.pixel_runs` ilə 25,551 yeni piksel yalnız əvvəl şəffaf path overlay yerlərində. Original 15,792 qeyri-şəffaf path pikseli dəqiq qorunur. Alternativ daha güclü tünd/ləkə variantı rədd edildi. Bu **raster dekorativ overlay**-dir, native autotile qaydalarının dəyişməsi deyil.
- 9 fərqli asset, səhnədə 13 prop placement art dəyişdi; bütün scene 58,225 visible piksel (20.31%). Native 640×448, alpha eyni. 32 prop/26 collider, actor/terrain/map/atlas və 12 animation frame byte-exact. Qapılar/footprint/geometry eyni. 
- Yeni faktiki `style_profile`: yekun scene 151/151 görünən RGB, 8 material üçün dörd-tonlu ramp, native 1 pixel/32px tile/32 world scale, üççeyrək, upper-left və lower-right shadow. `locked:false` şüurludur (bütün layihənin assetləri/animasiya kadrları auditi deyil), dəqiq palitra profilidir, avtomatik mövcud artwork transferi deyil. Final copy-də bir reviewed apply, səhnə PNG dəyişməyib. [Portable profil](../sample/asset-production-pro/pilot20-style/style-profile.json).
- Əvvəlki səhnə mənbə faylı dəqiq qorunub, bütün dəyişikliklər müstəqil copy. 12MB raw portable limit səbəbindən əvvəlki unused path layer və bir unreferenced original Hawthorn art snapshot yalnız final copied project daxilində silindi; external Pilot19 source tamdır.

## Yoxlamalar və bədii qiymət

- Native final source SHA 6157ac938ce623f302a29af215a402d8a0f8b6d5011040a852f4f91aa89277a6; portable reopen eyni. Per-asset PNG, source/alpha/pivot/collider yoxlamaları və area-constrained diff. 
- Actual Godot 4.8 və Phaser: 280 native tile, 32 prop, fiziki 26 collision+4 world edge, hər iki binanın qapı threshold və açıq porch route, araba stop (310,340), 47+px canopy, native 4 animasiya kadrı. Phaser real 286720 ground/path pixels exact, 284319 full composition outside actor, 96 visible prop samples, building/cart whole-prop front-back Y-sort exact. [Runtime proof](../sample/asset-production-pro/pilot20-style/constructor-runtime-proof.json). Godot headless fizikası, Phaser real framebuffer; gameplay screenshot.
- Pilot19 production regression **542/542**. Pilot20 yalnız artwork/fixture/proof/docs dəyişir, core/public/API test kodunu dəyişdirmir; buna görə eyni geniş test paketinin re-run-u bu pilotda təkrarlanmayıb. Actual yeni scene və iki engine sınağı ayrıca edilib.
- Müstəqil art QA: **üslub uyğunluğu 7.2→7.8**, bütöv səhnə əvvəlki 7.8/10-da qalır. Ayrı QA 7.5→7.8 scoped müqayisə verdi. Əsas boşluq: səhnə hələ yaşanmış yer kimi yox, boş demo yard kimi görünür; böyük mənfi sahələr, sadə yol, məhdud terrain detalı. Premium/Stardew Valley parity iddiası yoxdur. Növbəti əsas iş bədii level composition, qruplaşdırılmış təbii terrain, path/threshold əlaqəsi və istifadə olunan yaşayış zonalarının real səhnədə yaradılmasıdır. Daha çox global rəng dəyişməsi və ya funksiya sayı deyil.

Repro: `node scripts/fixtures/asset-production/replay-pilot20-style-scene.js <Pilot19-source.spriteforge> <out> sample/asset-production-pro/pilot20-style/scene-replacements.json` (skriptin dəqiq CLI parametrlərinə bax), `CHROMIUM=/tmp/chromium node scripts/fixtures/asset-production/check-building-constructor-runtime.js <out>`. 
