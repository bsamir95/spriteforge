# Reference Studio G — açıq siluetli görünən yastı səth

## Real boşluq və məhdudiyyət

Əvvəlki `reference_plane.preview/apply` düz, tam örtülü düzbucaqlı səthləri user-in verdiyi 3 integer target anchor ilə proyeksiya edirdi. Açıq arka, metal qəfəs, dekorativ transom və ya konstruksiya boşluqları olan yastı səthdə şəffaf piksel görən kimi dayandırırdı. Bu, doğru default təhlükəsizlik idi, lakin reviewed planarda həqiqi boşluqların saxlanması mümkün deyildi.

Mövcud tool-a optional **`preserveSilhouette:true`** əlavə edilir. Yeni generator, ayrıca MCP aləti və persistent schema/saxlama formatı dəyişikliyi yoxdur. Default opaque mode və fingerprint əvvəlki kimi qalır.

- User səthin **yastı, görünən və izolə** olduğunu ayrıca təsdiqləyir. Şəffaf boşluq həqiqətən sıfır RGBA olmalıdır; qismən alpha, başqa qat/örtülü kontent, gizli RGB, qorunan sahə və əlaqəsiz artwork üzərinə yazma rədd edilir.
- Sıxılma yoxdur: native width və height eyni qalır, horizontal shear mövcud hədd daxilindədir. Hər source texel yalnız bir dəfə target-ə gedir; görünən RGB, binary alpha və boşluq eyni qalır, yeni rəng/yeni texel uydurulmur.
- Əlavə mühafizə: foreground 8-connectivity və background 4-connectivity ilə source/target bağlı komponentlər və qapalı boşluqlar ayrılıqda label edilir. Texel bijection yalnız sayları deyil, hər komponent və boşluğun qarşılıqlı membership-ini də saxlamalıdır. Eyni native texellər kopyalana bilsə belə, iki ayrı komponent birləşirsə və ya boşluq açılırsa preview rədd edilir.
- Source güclü şəkildə qorunur; preview read-only, fingerprint + explicit approval + expectedVersion ilə bir editable duplicate saxlanır, bir Undo. Dəyişdirilmiş copy ordinary raster layer olaraq əl ilə çəkilə bilər. Pivot, anchor, collision source metadata olduğu kimi qalır və user-in ayrıca spatial review-u tələb olunur. Şəkildəki component anchor-lar avtomatik təxmin edilmir.
- Bu, tam obyekt perspektivi, gizli 3D həcm, materialın işıqlandırılmasının generasiyası və ya əyri səthin proyeksiyası deyil.

Actual fresh image reference nümunələri olan GPT spinning wheel və greenhouse bütöv prop kimi artıq üç-rüblük perspektiv, real qalınlıq/occlusion, əyri şüşə və dairəvi rim/hub göstərir. Onlara düz səth kimi avtomatik ikinci shear tətbiq etmək doğru deyil. Bu hallarda abstention; yalnız həqiqətən izolə edilmiş və əvvəlcədən reviewed yastı komponent native plane tool-la işlənə bilər.

## Sübut və test

Original native arched iron greenhouse transom (48×48 canvas, 26×28 explicit source rectangle) 5 rəng, 324 örtülü və 404 tam şəffaf texel, 1 bağlı siluet və 3 qapalı boşluq. Source rectangle-dən kənar ayrıca mövcud marker də dəyişmir.

`sample/pro-reference-intelligence-g/shape/native-before-after.png` əsl 1×; `native-before-after-4x.png` nearest-neighbor genişləndirmə. 728/728 exact source texel, 0 dropped, 0 new color, 0 siluet/boşluq topologiyası dəyişməsi. `editable-projection.spriteforge` original + reviewed copy native layihəsi, reopen exact; `proof.json` actual SDK nəticə. Görünən native kontur məhdud shear nəticəsidir, 3D yenidənqurma və premium art qiyməti deyil.

3 yeni test: SDK/CLI/HTTP/compact MCP pariteti, read-only review, explicit approval/version/fingerprint, source/metadata/Undo/reopen və real manual edit; compression, partial-alpha, source/destination occupancy/protection, topology merge rədd edilir. 12/12 əvvəlki plane/structure/transport testi dəyişmədən keçib.

Real Chromium EN 1440 və AZ390: default şəffaf sahəni rədd edir, checkbox ilə exact preview, nəticənin actual metrics göstərilməsi, consent invalidation, width compression rejection, save/Undo və no overflow/browser errors. Browser proof JSON və screenshot-lar sample qovluğundadır.

```sh
node sample/pro-reference-intelligence-g/shape/replay.mjs
node --test tests/reference-plane-silhouette.test.js
CHROMIUM=/path/to/chromium node scripts/check-reference-plane-silhouette-browser.js
```

Arc/metal forması və işıq rəngləri source-da əvvəlcədən mövcuddur; projection heç bir gizli piksel və ya yeni material uydurmur.
