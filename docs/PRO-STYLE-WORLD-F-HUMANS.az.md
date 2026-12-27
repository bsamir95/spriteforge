# Misli Meşə — iki native personaj forması

Bu pilotda mövcud SpriteForge native pixel drawing, layer, skeleton, timeline, direction set və export alətləri istifadə olunub. Yeni generator deyil. Orijinal compact gardener master və locomotion project faylları dəyişməyib. 42 rəngli locked Misli Meşə style profile əvvəlcə review/apply əməliyyatı ilə fresh project-ə bağlanıb.

**İki forma:** geniş çiyinli, qısa saqqallı, açıq önqollu yetkin dəmirçi; daha dar çiyinli, başlıqlı və çiyin örtüklü səyyah. Baş, boyun, saç/saqqal/başlıq, döş və önlük, əl material klasterləri ayrıca native 32×32 cels-də çəkilib. Dəmirçi üçün əvvəlki compact gait-in artikulyasiya koordinatları, bükülən ayaq maskaları və arm phase geometriyası təkrar istifadə edilib, qəsdən yeni motion generator yazılmayıb. Dörd istiqamətdə 28 görünən px neutral form, anchor [16,29], tileSize32, pixelScale1, worldScale32; 17 bone və 16 ayrı layer.

- Dəmirçi: 4 istiqamət × 1 idle + 8 walk = 36 frame, 4×2 clip. 90/110ms ×4 dövr 800ms; nominal 20px/s.
- Səyyah: 4 istiqamət ×1 idle = 4 frame, statik turntable; walk yaradılmayıb.
- 40/40 native composite PNG, 640/640 isolated editable layer-frame hash, 40/40 SDK portable re-open preview exact. Native atlas crop frame qaydası exact; actual Godot/Phaser export paketləri 8 clip və 36 clip frame/timing exact. Linked direction IDs `sample/pro-style-world-f/humans/proof.json` içindədir.
- Native GIF 1×/4× encoded frame/duration nəticələri ayrıca Python/Pillow ilə actual PNG board-a qarşı sınaqdan keçirildi. 32/32 gediş frame, exact 4× nearest, sabit palitra/alpha və 8 idle native PNG exact.
- Authored isolated foot sole trajectory (nominal 20px/s): ön/yan maksimum 0.2px, arxa 0.8px; arxa 0.5px hədəfini keçmir. Bu, görünən occlusion və ya faktiki runtime dünya sürüşməsi deyil. Actual oyun-engine playback bu ayrıca pilotda icra edilməyib.

## Aşkarlanan real GIF export qüsuru

Native 1× GIF export cache-warm olduqda `gifenc` 1.x pooled RGBA Buffer-in `.byteOffset`/`.byteLength` sərhədlərini nəzərə almır, backing buffer-in əlaqəsiz piksellərini palette/index hesabına daxil edir. 4× böyütmə yeni exact allocation yaratdığı üçün həmin qüsur görünmür. Real smith GIF-lərində çoxlu qaralmış/yanlış rəng pikseli vardı; PNG/atlas özləri düzgün idi.

Minimal reusable düzəliş `68f824e`: encoder yalnız dəqiq RGBA window alır, lazımdırsa bounded copy; rəng kvantlaşdırması, 1-bit alpha threshold, frame duration/repeat və digər export formatları dəyişdirilməyib. İki deterministic regression testi ilkin kodda 0/2, düzəlişdən sonra 2/2; mövcud animation archive reproducibility ilə birlikdə 3/3. Eyni 36 native frame/asset ID-ləri saxlanaraq actual cache-warm GIF-lər yenidən ixrac edildi və repeat bytes exact. `gif-cache-proof.json`, `python-proof.json` sübut.

## Bədii nəticə

Müstəqil QA: dəmirçi neutral və Walk **7.2/10**, səyyah neutral **7.5/10**. Dəmirçinin baş müstəvisində ifadə və saqqal həcmi hələ zəif, ön/arxa addım bir qədər march-like, yan istiqamətdə limb overlap var. İki forma seçilir, native miqyas və material rəngi eynidir, amma premium/reward deyil. Yeni pilot köhnə personajı əvəz etmir; istifadəçinin üz/baş narahatlığının tam həlli iddia edilmir.

`human-neutral-{1x,4x}.png`, `smith-walk-{1x,4x}.png`, istiqamət üzrə real GIF-lər, `humans-editable.spriteforge` source project. Original art source:

```sh
node scripts/pro-style-world-f/humans/replay.mjs
python3 scripts/pro-style-world-f/humans/verify-native.py
```

Təzə replay yeni asset ID-ləri yaradır; həmin replay-in proof JSON-dan istifadə etmək lazımdır. Bu pilot hazır scene player kimi dəmirçinin dörd linked member-ini təqdim edir; onun actual world scene yoxlaması inteqrasiya mərhələsində aparılmalıdır.
