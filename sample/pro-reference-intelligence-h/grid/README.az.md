# H — açıq seçilən düzbucaqlı native-grid bərpası

Həqiqi çatışmazlıq: əvvəlki `grid_inspect` yalnız X=Y olan tamölçülü kvadrat blokları axtarırdı. Girişdə X və Y fərqli integer nearest əlaqəsi olduqda itkisiz bərpa mümkün olsa da, kvadrat grid imtina edirdi. Adi Prepare Reference ölçü nisbətini **dartılmış girişə** görə saxlayır, ona görə obyektin müəllif proporsiyası itirdi.

İşləyən alətlər saxlanılıb. İndi yalnız açıq opt-in `includeRectangular:true` ilə X və Y üzrə 2–16 tamədəd faktorları təhlil edilir. Kvadrat namizədi əvvəlki `scale`; fərqli Y varsa əlavə `scaleY`. Bütün keçidlər eyni fazaya uyğun olmalıdır. İki ox üçün ən azı 3 müxtəlif keçid və iki görünən rəng, bütöv bloklar, şəffaf padding, canonical RGBA-nın exact round-trip şərti. Harmonik namizədlər hamısı göstərilir. Qəti seçim, preview, version/fingerprint, ayrıca editable asset və bir Undo mövcud axınla işləyir.

## Native sübut

Xarici rəsm və ya model istifadə edilməyib. Kiçik kottec və bitki bu test üçün əl ilə koordinatlı native raster alətləri ilə ayrıca müəllif nümunəsi kimi çəkilib. Namizədi yoxlamadan əvvəl orijinal grid və tətbiq edilən faktorlar məlumdur; bu bədii premium qiymətləndirmə deyil.

| Giriş | Həqiqi native | Əvvəlki exact | Əvvəlki normal prepare görünən ölçü | Yeni exact |
|---|---|---|---|---|
| Kottec 123×72, X3/Y2 | 40×34 | imtina | 40×23 | 1360/1360 RGBA |
| Bitki 48×133, X2/Y5 | 22×26 | imtina | 9×26 | 572/572 RGBA |
| Yerli qarışıq X3/Y2 və X2/Y5 | vahid grid yoxdur | imtina | sınaq deyil | imtina |

`cottage-1x.png`, `plant-1x.png` və 4× nearest lövhələri: **solda** köhnə Prepare Reference, **ortada** açıq seçilən düzbucaqlı exact nəticə, **sağda** məlum orijinal. Köhnə nəticələrdə müvafiq 634/1360 və 246/572 canvas RGBA fərqi var. Yeni nəticə 0 fərq; source RGBA-nın yenidən böyüdülmüş+padding rekonstruksiyası müvafiq 8856/8856 və 6384/6384 dəqiq. Native pixelScale 1; əvvəlki layihə stili, mənbə və assetlər dəyişməyib. Portable project yenidən açıldıqda exact və bir Undo.

## Sınaqlar

- Əvvəlki exact+approx grid 15/15.
- Yeni rectangular 6/6 (iki müəllif nümunəsi, 4×6 harmonik alternativlər kvadrat namizəd daxil, qarışıq/çirkli/kəsilmiş/bir-oxlu rədd, partial alpha+transparent RGB canonical, stale və yanlış scale/crop, SDK/CLI/compact lean MCP real parity).
- Dondurulmuş MCP/discovery müqaviləsi 4/4; 3 mövcud input descriptor-a yalnız 146 baytlıq optional sahə, bütün ilkin ID/schema/effect/annotation saxlanır.
- Actual Chromium EN1440 və AZ390: opt-in, default abstain, namizədi əl ilə seçmək, exact PNG, toggle dəyişəndə əvvəlki review etibarsızlaşır, editable copy/Undo, qarışıq mənbə imtina, səhifə daşması və page error yoxdur. `browser/report.json`.
- Python Pillow müstəqil oracle: iki truth RGBA, genişləndirilmiş bütün mənbə RGBA, source hash, əvvəlki fərqlər və 4× native lövhə bit-bit təsdiqlənib.

Məhdudiyyət: faktiki grid həqiqi müəllif proporsiyasını və ya oyun dünyasında ölçüsünü təkbaşına sübut etmir. Gələcək real iş coarse-to-fine arbitrary mənbələrin manual ölçü, material və perspektiv uyğunlaşdırmasıdır; bu exact alət semantik model deyil. Default, approximate və palette axınları dəyişdirilməyib; qarışıq/şəkildə yerli müxtəlif ölçülər üçün bərpa təxmin edilmir.

Repo kökündə təkrar:

```bash
node --test tests/pixel-grid-rectangular.test.js
node scripts/pro-reference-intelligence-h/grid/replay.mjs
python scripts/pro-reference-intelligence-h/grid/verify.py
CHROMIUM=/path/to/chromium node scripts/pro-reference-intelligence-h/grid/browser.mjs
```

Müstəqil vizual baxış: 1× kottecdə köhnə variantın damı yastılaşmış, fasadı enli; bitki həddən artıq ensiz və uzunsov idi. Yeni variant məlum native dam hündürlüyünü, qab gövdəsini və yarpaqların aralığını vizual olaraq bərpa edir. Bu həndəsi bərpadır, bədii premium keyfiyyət artımı deyil.
