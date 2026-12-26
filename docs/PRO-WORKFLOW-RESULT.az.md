# SpriteForge — peşəkar alətlərin müqayisəsi və praktik təkmilləşmə

**26 dekabr 2026.** Mərhələ A bazası `dfe8639f1366ee47d9667080403a45893dbef871`; inteqrasiya sınağı `7d824c0ea7dcc2224c1f36e9ca9bacee273cbde9`. Təkmilləşmələr ayrıca `work/pro-workflow-benchmark` budağındadır. Cari nəşr 0.6.0-rc.1 olduğu kimi qalır. Bu, peşəkar ödənişli redaktorları keçdiyimizi iddia edən hesabat deyil, konkret iş axını üzrə ölçülmüş irəliləyişdir.

## Nə edildi?

| İstiqamət | Əvvəl | Sonra, ölçülmüş dəlil |
|---|---|---|
| Xəritə variantı | Dəyişən tile canlı preview-də görünür, saxlanmış bağlı səhnə köhnə qalırdı. | 256×192 native səhnə, 209 RGBA piksel dəyişdi; seçilmiş hüceyrədən kənarda 0. İki bağlı səhnə və ixrac canlı görüntü ilə eyni. 27/27 fokus, müstəqil 3/3; approved/locked/stale guard və Undo/Redo. |
| Animasiya playback | 100ms-lik kadrlarda gecikən 300ms PNG səbəbindən çərçivə etiketi 2/3, görünən rəsm isə 1 idi. | Faktiki görünən kadrın vaxtı o göstərildikdə başlayır, hazır olmayan kadrda görüntü/etiket saxlanır. 84 müşahidə; loop, pingpong, held, once, pause/scrub, asset/solo/version dəyişikliyi, error və sürət. Hot-cache 1× ~104ms/2× ~56ms; 9/9 fokus və müstəqil Chromium. Sürət rəqəmləri bu fixture üçündür. |
| Seçim preview | Bütün kompozit ghost-da sürüşürdü; əməliyyat yalnız seçilmiş bir layın piksellərini köçürürdü. | Exact rolled-back core preview, tam RGBA staged vs commit, partial alpha, maska, üst qat örtməsi, right-copy, layer movement, stale/cancel/Undo. 12/12 fokus, real EN1440/AZ390, müstəqil təkrar. 300ms gecikdirilmiş preview pointer-up commit-i bloklamır. Böyük canvas/lay büdcəsində təhlükəsiz görünüş fallback; yeni MCP tool deyil. |
| Animasiya artwork reuse | Copy previous cel rəsmlə birlikdə əvvəlki cel-in mövqeyini/opasitesini köçürürdü (mövcud məqsədli davranış). | Seçilmiş qeyri-qonşu kadrlara yalnız raster artwork köçürülür; existing workflow.batch + timeline.cel, bir Undo, poza/açarlar/timing/events qorunur. 4/4 fokus, EN/AZ UI, 6 native reopen kadr, dəqiq Godot/Phaser atlas crop və metadata (runtime playback iddiası deyil). |
| Asset dəstinə ortaq palitra baxışı | 5 müxtəlif ölçülü asseti ayrı-ayrılıqda maksimum 16 rəngə salanda qrup union33 olurdu. | Orijinal union43 → birgə namizəd 16. 5 layered static, 32 lay, 36,088 canvas px, 13,974 visible px; unpinned qrupda 5,468 RGB dəyişiklik, OKLab×100 mean .977/P95 4.3523/max12.0275. 16/16 fokus (13 legacy +3 yeni), real EN/AZ UI, SDK/CLI/compact MCP. Orijinal ölçü, alpha, laylar və versiya dəyişmir. Read-only; heç bir qrup Save/auto tətbiq yoxdur. |

Group review maksimum 8 static standalone asset, active PNG əvvəl/sonra və companion metrikləri; mövcud solver alpha-weighted pixels istifadə edir, böyük evin təsiri daha yüksəkdir. Quru ağacın 846 görünən pikselinin hamısı dəyişir və bark/roof tonları azalır. Eyni palitra **premium art və ya ümumi üslub uyğunluğu demək deyil**. Ona görə avtomatik recolor edilmir. Native müqayisədə forma və piksel sıxlığı qorunur.

## Sınaq intizamı

- Mövcud 374 default MCP tool (3 optional Python) və 19 compact startup tool saxlanır. Yeni MCP tool ID: **0**. Group preview mövcud alətə bir optional parametrdir, immutable tarixi schema oracle-dan əvvəl ayrıca exact əlavə yoxlanılır. Seçim preview dar editor-only REST route-dur; SQLite transaction rollback zamanı metadata/blobs/revision/audit artmır.
- Birləşdirmədə iki app.js dəyişikliyi toqquşdu; hər iki davranışın cancel/stop guard-ı qorunaraq həll edildi. Birləşdirilmiş playback 1×/2×/pingpong/held/once keçdi.
- İlk birləşdirilmiş selection testi stale canvas-ı oxudu; eyni production code-da expected asset/frame/visual-key və presented/ready stamp gözlənməsi ilə test düzəldildi. Müstəqil 6/6 təkrar, yekun EN1440/AZ390 və real timeline workbench keçdi. Native RGBA müqayisəsi zəiflədilmədi, prod kodu dəyişmədi. Əlavə legacy rig AZ ilk Undo read flake; eyni branch təkrar və birləşdirilmiş branch EN/AZ keçdi; bunu fiziki telefon testi kimi təqdim etmirik.
- Birləşdirilmiş frame artwork və tile variant 7/7; group + frozen schema + canvas core 9/9; real group və frame browser EN/AZ 2/2 hər biri.
- Təmiz curated source ZIP 15,797,381 B, 1879 files, SHA256 `2764a28d763bbde8a39d54c16bcf07bd5d2eb99bc41dbf00a2c43f5c5ac5a46a`; 17/17 source, exact repack, actual MCP scene export. Runtime tarball 7,002,179 B packed, 12,489,095 B unpacked, 574 files, clean npm install + SDK/CLI/MCP/HTTP/interactive Quick Start + Godot/Phaser package export. Paket yoxlaması test-only browser wait commitindən əvvəlki eyni production code üçündür.

## Araşdırma və developer ayrılığı

Araşdırma agentləri rəsmi peşəkar sənədlər üzrə uyğunluğu cari repo ilə müqayisə edib, real qüsurları əvvəlcə təkrarlayıb; ayrıca developer agentləri onları düzəldib, ayrıca visual/functional QA agenti nəticələri təkrar yoxlayıb. Üç real qüsur (xəritə cache, playback, selection preview) və iki praktik mövcud iş axını təkmilləşməsi (frame artwork reuse, group palette). Kod kopyalanmadı, yeni model və ya generator yaradılmadı.

Əsas referanslar: [Aseprite timeline](https://aseprite.org/docs/timeline/), [Aseprite animation](https://aseprite.org/docs/animation/), [Aseprite selection](https://www.aseprite.org/docs/move-selection/), [Spine keys](https://en.esotericsoftware.com/spine-keys), [PixelOver](https://docs.pixelover.io/manual/animation/), [Tiled terrain](https://docs.mapeditor.org/en/stable/manual/terrain/), [Pyxel Edit](https://pyxeledit.com/features.php), [Pro Motion NG](https://www.cosmigo.com/pixel_animation_software), [LDtk](https://ldtk.io/docs/general/auto-layers/), [Godot TileMaps](https://docs.godotengine.org/en/stable/tutorials/2d/using_tilemaps.html). Baxılan vendor funksiyaları sənədlə təsdiqlənib, ödənişli tətbiqlər içində hands-on sınaq iddiası yoxdur.

## Növbəti məntiqli prioritetlər

1. Fərqli ölçülü native obyektlərdən real istifadə, kətan və laylar arasında rəsm transferi; cross-asset clipboard yalnız mövcud üsullarla çox addımlı iş sübut olunarsa.
2. Xəritə müəllifliyi: mövcud mask retile məntiqi üzərində istifadəçinin çəkdiyi çoxxanalı terrain motifini təkrar istifadə etmək; sonra native animasiyalı tile-ların mühərriklərə düzgün ötürülməsi. Köhnə su/rampalar toxunulmaz.
3. Animasiya: yeni mürəkkəb heyvan/insan hərəkətini mövcud rig və manual frame editi ilə yoxlamaq, real anatomik vizual dəyər; yeni generator yox.
4. Real ilk-istifadəçi sınağı (10–15 dəqiqəlik tapşırıq), actual Windows/macOS/Edge, aktiv SQLite tarixçə şişməsinin təhlükəsiz prototipi. Bunlar hələ bağlanmayıb.
5. Bunlardan keçən nəticələri seçərək 0.6.x namizədi, sonra 1.0 üçün qəbul şərtləri. Funksiya sayına deyil, ölçülən vaxt, dəqiqlik, geri dönüş və game-ready keyfiyyətə üstünlük.

**Yekun tam reqressiya:** `7d824c0ea7dcc2224c1f36e9ca9bacee273cbde9` commitində `npm test` **1049/1049** (0 fail, 0 skip, 0 cancelled; 473739.509 ms). Python optional və Chromium/tileset route yoxlaması aktiv. Əvvəlki 1037 sınaq qorundu, 12 yeni focused sınaq əlavə edildi. Yekun kod və bütün həll edilmiş məsələlər ayrıca budaqlarda saxlanılır. Linux bulud mühitində yoxlanılıb; bu yeni commit üçün Windows/macOS CI iddiası yoxdur.
