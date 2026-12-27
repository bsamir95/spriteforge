# Canlı sakit çay–göl sınağı

**Nəticə:** yeni alət yaratmadan Terrain World və mövcud water-motion alətində real funksional boşluq bağlandı. Bu, animasiya profili pilotudur; premium bədii keyfiyyət, fiziki maye simulyasiyası və ya animasiyalı tile atlas iddiası deyil.

## Səbəb və dəyişiklik

Yeni 384×320 dünya (36px proyeksiya payı, 384×356 native), təbii qıvrımlı yol, 16px dar çayın gölə qovuşması, körpü və statik kiçik qaya yüksəklik sahəsi. Köhnə rejimdə göldə 30 enli dalğa namizədi, yuxarı dar çayda isə dərin su pikselləri mövcud olduğu halda hərəkət yox idi. Səbəb global fallback: geniş dalğa istənilən yerdə tapılan kimi dar axın seçimi söndürülürdü.

Mövcud "Su animasiyası profili" seçiminə **Göl və dar çay axını** (opt-in, `mixed-flow-v1`) əlavə edildi. Köhnə 30 dalğanın koordinat və fazası olduğu kimi qalır. Enli dalğa yolundan ən azı iki piksel qoruyucu məsafədə, müəllifin 16–20px çay segmentlərində mövcud sparse short-flow algoritmi seçilir. Yalnız uyğun dərin su bazasındakı palitra rəngləri dəyişir; sahil, dərinlik zolaqları, körpü, qaya, yol və routing maskı toxunulmaz. Səthi yaratmaq üçün yeni generator yoxdur. Profil yoxdursa əvvəlki baytlar dəyişmir.

JSON: waterway recipe daxilində `motionProfile:"mixed-flow-v1"`; world recipe üçün `water.motionProfile`. UI-da draft Undo/Redo işləyir. Profil dəyişəndə statik PNG fingerprint eyni qalsa da, köhnə saxlanılmış scene açılmır; yeni world copy saxlanmalıdır. Mövcud SDK/CLI/REST/MCP alət adları dəyişməyib; yeni parametr paylaşılır.

## Əyani sübut

- `scene-native.png` faktiki Scene Stage 1× PNG. 10 native dekor yerləşdirməsi: söyüd, ağcaqayın, yay tacı, quru ağac və üç sahil dekor forması. Əvvəlki botany project-i və wetland editable asset arxivləri restore edilib; ağaclar 5 qatla olduğu kimi saxlanıb, heç bir xarici bitmap, AI imagegen və ya üçüncü tərəf kod istifadə edilməyib.
- `native-a-b.png` solda əvvəlki, sağda opt-in eyni kadr (1×). Bu dəyişiklik əsasən zaman üzrə görünür, tək kadrda dramatik vizual fərq gözlənməməlidir.
- `motion-mask-a-b.png` solda yalnız göl, sağda həm göl həm yuxarı çay. Ağ piksel animasiya üçün icazəli real maskdır, rəsm deyil.
- `proof.json`: 12 əlavə qısa pulse; hər kadrda 14–17 əlavə rəngli piksel, dekorun opaque hissəsində 0. Statik PNG və routing hash dəqiq eyni, 6 fazalı loop, selected project portable reopen dəqiq eyni.
- Saint11 Tiles / Water / Vegetation təlimatlarından götürülən ümumi prinsiplər: sabit tikiş və sahil, səthdə məhdud hərəkət, sakit tekstura. Heç bir tutorial pikseli kopyalanmayıb.

**Vizual qiymətləndirmə:** sahilin dayaz–dərin rəng keçidləri, gölün sərhədləri və əvvəlki su teksturası saxlanır. Göl kənarındakı dekorlar və ağac siluetləri boş sahəni bir qədər doldurur, qıvrımlı yol körpüyə bağlanır. Lakin bu səhnənin perspektiv, qaya fasadı, körpünün quru görünüşü, ağac/yer palitrası və kölgə əlaqəsi premium səviyyədə deyil. Ayrıca lead vizual baxışı: native səhnə 7,2/10 (qıvrım çay/göl/körpü oxunaqlıdır, yeni hərəkət sakitdir; yumru göl və paralel sahil zolaqları, qaya tək qalır, körpü yastıdır). 8,5 həddi keçilməyib, reward yoxdur. Graph scene bu gün statik non-colliding dekor və graph-step test markerini dəstəkləyir; ağac collider-i, canlı kəpənək/külək ilə world graph inteqrasiyası ayrıca məsələdir. Phaser statik, Godot animasiyalı çay ixracı; animasiyalı Phaser graph dəstəyi iddia edilmir.

## Reproduksiya və yoxlama

Repo kökündən:
```sh
node sample/living-creek-flow-pro/replay.mjs output/living-creek-proof
godot --headless --path output/living-creek-proof/godot -- --verify-motion
SPRITEFORGE_BROWSER_PATH=/your/chromium node sample/living-creek-flow-pro/browser-proof.mjs output/living-creek-proof
node --test tests/waterway-mixed-flow.test.js tests/waterway-narrow-motion.test.js tests/world-water-motion.test.js tests/scene-world-graph.test.js
```

15/15 hədəf reqressiya, 0 fail/skip, o cümlədən iki köhnə art revision və 24/48px frozen atlas hash-ləri, canonical world routing/motion/engine hash-ləri, SDK + real compact/lean MCP metadata və PNG parity. 4 yeni testdə əlavə mixed-recipe portable reopen; gölə uydurma flow verilməməsi, geniş-only çayda eyni atlas, istiqamət reversal, tam alpha/palette/mask qorunması. Native artifact JSON və replay saxlanılıb; tam paket/engine arxivləri replay ilə yaranır, Git-ə əlavə edilmir.

`godot-proof.txt` faktiki Godot 4.8: 6 frame loop 721ms (120ms nominal frame), 312 graph addımı, 62 qadağan olunmuş kənar, 192 bridge addımı, 4 bridge graph addımı, 1 blocked rail/water pixel. `browser-proof.json` real Chromium və Phaser statik overlay/bridge runtime eyni graph göstəriciləri; UI save/profile/Undo+Redo/motion play/re-save keçir. Tam regressiya və Windows/macOS bu ixtisaslaşmış pilotda icra edilməyib.
