# Misli Meşə — hərəkətli ağaclarda sabit kök toqquşması

Əvvəlki decorative kənd arxivi və üç səhnəsi saxlanılıb, üçüncü tərəf asset-i və ya rəsm dəyişməyib. Mövcud yeni optional fixed-root mode (975b19f ilə eyni core; lokal sınaq c85a850, yalnız sənəd fərqi) üç yeni main/autumn/snow-tree səhnə surətində explicit işlədildi. Scene prop-un yalnız animation.collisionMode və dəqiq source root collision footprints metadata-sı əlavə olunur. Bütün dekorativ əvvəlki piksellər, terrain, evlər və animasiya kadrları eyni, yeni scene native PNG də eyni. 3 ağac instance: 1 elm 12×10, 2 pine 8×10, hamısında dx/dy 0. Mənbə root rectangle, integer anchor və bütün animasiya frame-lərdə ortaq kök mövcudluğu core tərəfindən yoxlanılır. Digər origin asset-lər və scene-lər dəyişmir. Portable reopen exact.

## Həqiqi mühərrik sınağı

- Godot 4.8 və Phaser 4 Chromium: native 640×448, actual smith Walk20 px/s dörd istiqamət, 8/8 native walk frame hər biri, üç breeze instansında hər 8 frame və loop wrap. Hərəkət olunan ağacda root collision işləyir və collider frame ilə sürüşmür.
- Real 5 toqquşma: ev, araba, elm və iki pine. Player Idle vəziyyətində aşağı sərhəddə müvafiq y=177,312,384,417,429; Godot fərqi <0.0005, Phaser exact. Xəritə kənarı/başqa hazır iş axınları yenidən işlənməyib.
- Godot 56 actual player/tree texture readback: 0 visible RGB fərqi, 0 alpha fərqi; 12 335 gizli şəffaf RGB import zamanı dəyişir ([Fix Alpha Border](https://docs.godotengine.org/en/4.8/tutorials/assets_pipeline/importing_images.html)). Phaser actual native tree framebuffer 72 opaque pixel exact. Hər iki engine export metadata və source PNG-ləri əvvəlki dekorativ səhnə ilə eynidir, yalnız explicit root məlumatları yeni.
- Native actual canvas screenshot: rooted-actual-native.png. rooted-gameplay-native.gif 20 real sampled frame, 2.08 s, 52 rəng, hər decoded RGB frame exact, səssiz, seamless loop iddiası yoxdur.

Repro:
```sh
node scripts/pro-style-world-f/scene/rooted.mjs sample/pro-style-world-f/scene/village-integrated.spriteforge /tmp/misli-rooted
SF_CAPTURE_GAMEPLAY=1 CHROMIUM=/tmp/chromium GODOT=godot node scripts/pro-style-world-f/scene/runtime.mjs /tmp/misli-rooted/village-rooted.spriteforge /tmp/misli-rooted-runtime 'Misli Meşə · village integrated · fixed-root'
python scripts/pro-style-world-f/scene/capture-gif.py /tmp/misli-rooted-runtime
```

Mövcud dekorative variantın bütün texniki və bədii sərhədləri qalır. Tree-state snapshots bütün xəritənin real mövsüm dəyişikliyi deyil. Bu, eyni native əl işi sprite-ın actual engine səhnəsində redaktə və hərəkət/toqquşma qabiliyyətinin yoxlanmasıdır, premium artwork və ya universal animasiya generatoru iddiası deyil.
