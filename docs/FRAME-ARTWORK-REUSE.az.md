# Seçilmiş kadrlarda müstəqil rəsm surəti

Baza: dfe8639 · work/pro-frame-artwork-reuse. Məqsəd fərqli animasiya pozalarını yenidən çəkmədən seçilmiş kadrlarda eyni raster rəsmdən istifadə etməkdir, animasiya generatoru deyil.

Animation → Select frames → Edit selected frames → Copy artwork to selected frames. Açıq seçilmiş raster qatını, hədəflərdən kənar mənbə kadrını və hədəf sayını göstərir. Tək raster qatının hədəf rəsmi əvəzlənir; hər kadrın öz layer offset/opacity, rig/pose, duration, tag, event və başqa qatlarındakı rəsm qalır. Mövcud linklər yalnız hədəf cel-də müstəqil surətə çevrilir; hədəfdən kənar bağlı cels və mənbə saxlanır. Bu, əvvəlki **Copy previous cel** əməliyyatının dəyişdirilməsi deyil.

Yeni MCP/CLI/SDK aləti və ya schema yoxdur. UI eyni native core `workflow.batch`-ə hər hədəf üçün `timeline.cel link` + `unlink` göndərir. Mənbənin ilkin explicit cel-i varsa linki sonradan silir; mənbə base fallback idisə reset ilə exact ilkin forma saxlanır; əvvəlcədən linked donor dəyişmir. 100 addım həddi: 49 hədəf (mənbə təmizlənərsə), 50 hədəf (əvvəlcədən bağlı mənbə). Böyük seçim atomik olaraq rədd edilir, gizli hissələrə bölünmür. Mənbə hədəf ola bilməz. Locked/approved/vector və linked Style Family seçilmir. Pin edilmiş project version köhnələndə bütün batch rədd edilir. Cancel heç nə yazmır.

## Yoxlamalar

```sh
node --test tests/frame-artwork-copy.test.js
SPRITEFORGE_BROWSER_PATH=/path/to/chromium node scripts/check-frame-artwork-copy-browser.js
```

- 4/4 focused test: üç mənbə halında (base fallback, explicit cel, əvvəlcədən linked donor) 16×16 ikiqatlı 6 native kadr. Hər hədəf 1 və 3 (zero-based) source pixels hash və bytes exact; digər 4 kadr, mənbə (raw frame metadata daxil), layer keys, rig angles, timing, tag, event, layer stacks, clips exact. Hədəflərdən biri əvvəl başqa, seçilməmiş kadra linked idi; həmin kadr tam qorundu. Sonrakı tək hədəf redaktəsi digər kadrlara yayılmadı.
- Bir project version və bir Undo exact. Stale version, source-only/duplicate/out-of-range targets, locked layer, 49/50 atomic limit fail-closed.
- 6 native frame selected editable project export/import exact; Godot və Phaser paketlərində hər altı frame-in atlas crop-u native RGBA, duration və event exact. Burada engine playback ayrıca test edilməyib; export payload dəlilidir.
- Real Chromium EN 1440 və AZ 390: UI-dan iki qeyri-bitişik hədəf seçildi, qat və mənbə təsdiqləndi. Cancel no-write; stale external edit fail-closed; actual copy + one Undo exact. 0 page errors. İlk testdə selection-mode açılmadığına görə iki seçim assertion fail etmişdi; düzgün istifadə yolu ilə son təkrar yoxlamalar keçdi.
- Sənəddə rəsmlər üzrə artist approval və ya art balı iddia edilmir. Bu, mövcud native core alətlərinin istifadəsini rahatlaşdıran UI workflow-dur. Köhnə frame copy müqaviləsinə toxunulmayıb.
