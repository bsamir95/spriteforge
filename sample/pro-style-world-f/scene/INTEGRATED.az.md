# Misli Meşə — eyni native üslubda bütöv sınaq kəndi

Real 640×448 kənd səhnəsi. Profil üzrə üç tikili, dörd prop, iki ağac növünün üç breeze instansı, 28px dörd istiqamətli animasiyalı dəmirçi və statik səyyah. Eyni 42 rənglik locked profil, native pixelScale=1, 32px tile, material rolları və upper-left light / lower-right shadow. Bütün orijinal asset-lər saxlanılıb. Native yolun bir ayrıca kopyasında məhdud əl işi shoulder keçidi əlavə edildi (301 lay pikselli dəyişiklik, səhnədə 298); baza scene/path toxunulmayıb. Tikililər girişlərinə uyğun, cart/gate tövlə həyətində, lantern yol kənarında, rack yaxınlıqda, iki ağac növü kiçik asimmetrik qrupda. Oyunçu yolu boşdur; bu test kəndidir, premium tam oyun xəritəsi deyil.

- 41 qaynaq asset, 140 composite kadr, 1 731 izolə lay/kadr exact portable union; yalnız existing `selectProjectAssets` / `exportProjectFile` mexanizmi. Mənbələrin bütün opaque artwork-ları profildə. Səhnədə 3 684 composite RGB palette xaricidir: intentional şəffaf yer kölgəsinin terrain üzərində qarışması, mənbə rəngləri zorla dəyişdirilməyib.
- Actual scene export: 8 static prop occurrence, 24 breeze kadr occurrence, 36 character kadr occurrence iki ZIP-də exact. Tikili və ordinary prop collider-i source local rectangle union-a eynidir; odd dimensions üçün ≤4 even footprint bir piksel overlap ilə dəqiq örtür, rounding yoxdur. Animated ağacların source collision metadata-sı saxlanır, bu **decorative scene** variantında actor collision aktiv deyil (ağac breeze yalnız dekor).
- Payız və qış ağac vəziyyəti surətləri: 2 862 / 4 366 dəyişmiş səhnə pikselləri yalnız ağac envelope daxilində. Yer, ev və prop dəyişmir; bütün qış xəritəsi iddiası deyil.
- Həqiqi Godot4.8: 4 Walk dövrəsində bütün 8 frame, 3 breeze dövrəsində bütün 8 frame və wrap, 56 actual texture readback: görünən RGB 0 fərq, alpha 0 fərq; 12 335 gizli zero-alpha RGB Godot [Fix Alpha Border](https://docs.godotengine.org/en/4.8/tutorials/assets_pipeline/importing_images.html) təsiri ilə dəyişir. Real building/cart toqquşmasında Idle və y177.00046 / y312.00043.
- Həqiqi Phaser4 Chromium: Walk20 px/s 4 direction keyboard, 8/8 kadr hər direction, 3 breeze instance 8/8+wrap, 72 opaque tree framebuffer texeli exact, eyni fiziki toqquşmada Idle y177/y312, native canvas 640×448. Runtime proof-a aid `decorative-runtime-report.json`, `decorative-actual-native.png` saxlanılıb.

Repro (inteqrasiya olunmuş checkout-da bütün müəllif arxivləri hazır olmalıdır):

```sh
node scripts/pro-style-world-f/scene/integrate.mjs /tmp/misli-integrated
CHROMIUM=/tmp/chromium GODOT=godot node scripts/pro-style-world-f/scene/runtime.mjs /tmp/misli-integrated/village-integrated.spriteforge /tmp/misli-runtime
```

Birinci skript source asset arxivləri əsasında editable scene və native görünüşləri verir. İkinci skript actual exported game project-lərdə input, real physics, frame order və engine texture readback yoxlayır. ZIP-lər təkrar çıxarıla bilir; repository-də redundant böyük paketlər saxlanılmır. Bu mərhələdə universal calendar, AI generator, avtomatik keyfiyyət balı və ya dinamik işıq simulyasiyası iddia edilmir.
