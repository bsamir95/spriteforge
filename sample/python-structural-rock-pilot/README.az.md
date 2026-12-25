# Qaya strukturunun yeni native variantı

Əvvəlki rəng/relief müdaxiləsi 63 pikseli dəyişmişdi, lakin kütlə yumru çınqıl kimi qalırdı. Bu mərhələ eyni orijinal 40×32 qaya üzərində mövcud SpriteForge native polygon və pixel-run alətləri ilə yeni **redaktə olunan kontur resepti** qurur. Yeni universal generator iddiası yoxdur.

İki bounded alternativ müqayisə edildi:
- V1: daha hamar wedge, 385 səhnə pikseli, 39 siluet fərqi.
- V2: uzun maili, qırılmış üst kontur + sağ çiyində görünən qırıq və ayrılan açıq üst/tünd sağ-aşağı səth. 402 scene pikseli yalnız rock footprint-də dəyişib, 38 siluet pikseli (+18/-20 alpha) məqsədli dəyişiklik. 9 mövcud source rəngi, original anchor/pivot/collision, kölgə, gizlədilən beş köhnə qat bərpa oluna bilir. Original source untouched, editable archive və scene SDK reopen exact.

Native A/B: `context-before-after-1x.png`, yaxın 4×: `context-before-after-4x.png`. V1 A/B ayrıca saxlanıb. Real prior scene raster SDK-da yenidən qurulub; digər bütün 384×320 scene pikselləri dəyişməyib. Godot/Phaser runtime replay yoxlanılmayıb.

Müstəqil bədii baxış, **əvvəlki 7,5→V2 7,8/10**, scoped native qaya. V2 saxlanılır, lakin premium 8,5 həddinə çatmır; reward yoxdur, default deyil. Üst parlaq diagonal xətt hələ bir qədər riyazi görünür, ön/yan səth tam fiziki üçüzlü deyil. Bu, əvvəlki lokal rəng dəyişikliklərindən daha məqsədli forma inkişafıdır; ümumi səhnəyə yeni bal verilməyib (əvvəlki 7,5).

Təkrar: `node --test tests/python-structural-rock-pilot.test.js` — 1/1 actual SDK replay, native/context PNG exact.
