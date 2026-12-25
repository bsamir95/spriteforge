# Critic-Guided Refinement Pro — 25 dekabr

Baza: GitHub `work/native-asset-quality-pro`, `fc8409d` (853 regression, 852 pass, 1 optional skip ayrıca 4/4, 0 fail). Yeni branch `work/critic-refinement-pro`. Main dəyişmir, push yalnız ayrıca razılıqla. Məqsəd sadəcə reviewer balı yox, düzgün qüsur → təhlükəsiz düzəliş → nəzarətli müqayisə → imtina/rollback.

## Mərhələlər və qəbul

1. Strukturlaşdırılmış critic feedback və bounded correction loop; real SDK preview/copy/Undo, source immutability, texniki risklərə qapı, art score ayrı. Maksimum 5 cəhd.
2. Mövcud prop fırçası ilə deterministik scene grammar: məqsədli zonalar, boşluq, minimal məsafə, yol/collision/spawn qoruması, native oyun miqyasında A/B. Yeni brush engine reimplement edilməsin.
3. Mövcud OKLab rəng nüvəsini istifadə edərək material üzrə hue/chroma/lightness istiqamətli ramp və review mask ilə lokal cluster düzəlişi. Orijinal palette lock və məqsədli 1px detail saxlanılsın. Heç bir universal "bütün kölgələr bənövşəyi" məcburiyyəti yoxdur.
4. Mövcud material relief üzərində height guide və normal map native ixrac/proof. Təyin olunmamış həndəsə barədə avtomatik təxmin yoxdur. Həqiqi Godot renderi və material maska/alpha.
5. Yeni əvvəldən görülməmiş obyektlər və real scene/engine regression, müstəqil 8,5 qapısı. Yeni lisenziyalı data ayrıca; model öyrənməsi avtomatik təsdiq edilmir.

## 1. Factual pilot — tamamlandı

Source-only `scripts/critic-refinement/loop.js` (JS), `critic_detector.py` (lokal Python, optional) və `native-pilot.js` (SDK bridge).
- JSON əmri: version, atomik rəng dəyişdirmə əməliyyatı, SHA256/raw RGBA ölçü, review mask SHA256, exact x/y/from/to. Arbitrary əmrlər, sərbəst mətn, path, network və provider icra edilmir.
- Maksimum 5 cəhd; ≤32 edit/cəhd (pilot ≤8). Center və 8 qonşu birlikdə 255 alpha, explicit material review mask içində, protected olmayan, approved region palette. İzolyasiya edilmiş rəngdən qonşularda 0, replacement rəngdən ≥7/8. Palette, kontur, alpha və mənbə qorunur. Protected/unknown area, stale hash və yanlış əmrlər fail closed.
- Texniki obyektiv: uyğun tək qalan piksel sayı azalmalıdır; pisləşən və eyni nəticəli trial atılır. Uğursuz əmrlər də cəhd büdcəsini azaldır. Best raster detacheddir, orijinal dəyişmir. Art score/reward avtomatik qaytarılmır.
- Real mövcud native oak və granite: əvvəlki art score 8,1 və 7,5-dir. Açıq material layer və iki orta tonla təsdiqlənən review regionları müvafiq 700 və 170 pixel. Trunk, üst detallı yarpaq/çat/moss, kontur və başqa materiallar mühafizə edilir. Hər ikisində 0 high-confidence actionable pixel, 0 real dəyişiklik. Əvvəlki reviewer-in shape/facet tənqidi dəstəklənmir, buna görə abstain. Bu nəticə estetik irəliləyiş deyil.
- Hər iki actual assetin ayrıca editable fork-una bir bilərəkdən yanlış, palette-legal pixel: ağac (30,13), qaya (17,13). Python 8/8 qonşu sübutu ilə düz əmri verir; JS validator qəbul edir, obyektiv 1→0, 1 cəhd. Mövcud SDK `draw.stroke` real düzəliş layer-i: görünən RGBA **byte-exact source**. Correction layer off → fault, Undo → düz variant; source və anchor/collision dəyişmir, portable reopen exact. Bu iki known-positive control orijinal vizual qüsur kimi təqdim edilmir.
- 11/11 fokus test: 6 JS rollback/adversarial, 4 Python/JS parity/guard, 1 actual SDK rebuild. Bir trial 1→1 olduğu üçün rollback; naməlum əmrlər, stale hash, qorunan və yarı-şəffaf piksel, duplicate, bounds, malformed, budget yoxlamaları. Production UI/CLI/MCP registry, art reward ledger və model dəyişməyib. Növbəti həqiqi iş user-in dediyi struktur/shape və scene grammar kimi daha məzmunlu əməliyyatlar.

```sh
SPRITEFORGE_TEST_PYTHON=python3 node --test tests/critic-refinement-loop.test.js tests/critic-detector.test.js tests/critic-native-pilot.test.js
node scripts/critic-refinement/native-pilot.js output/critic-native
```

Native proof `sample/critic-refinement/native/report.json`, 4× nəzarətli müqayisədə sol — mənbə, orta — qəsdən korlanmış, sağ — dəqiq bərpa. Bu, heç bir yeni art score vermir.

### Cross-category technical proof (mərhələ 5 üçün ilk sınaq)

Eyni operatoru parametr dəyişmədən iki başqa native material kateqoriyasında sınadıq: Copper watering can və Linen trader banner, pilot16 original SDK arxivləri. Açıq visible material layer və iki orta tonla yoxlanmış 260 copper, 387 linen pixels; marker və digər rənglər maskadan kənardır. Hər ikisində natural scan 0 actionable, qəsdən natamam 1 pixel olan fork-da isə 1→0, actual SDK bərpası raw RGBA exact, hide/Undo/reopen exact. 1 əlavə fokus regression. Bu əvvəldən öyrədilməmiş yeni xarici ML holdout deyil, indiki operator üçün ayrıca material kateqoriya nəzarət sınağıdır; bədii inkişaf iddiası yox. `sample/critic-refinement/cross-category/report.json`.
