# Research-only keyfiyyət qapısı

Bu modul rəssam deyil, model təlim etmir və nəticəyə avtomatik bədii bal vermir. Yalnız **müstəqil baxışın və texniki sübutun** konkret native RGBA nəticəyə bağlandığı namizədləri təlim üçün seçir. Bədii bal mənbə müəllifindən fərqli reviewer tərəfindən qeyd edilməlidir; reviewer identifikatoru bir bəyanatdır, kriptoqrafik şəxsiyyət yoxlaması deyil. Lisenziya və hüquq sübutu da sənədləşdirilmiş bəyanatdır, avtomatik hüquqi qərar deyil. Açıq təsdiq olmadan yeni modelə və ya SpriteForge runtime-a heç nə qoşulmur.

```sh
node scripts/quality-learning/gate.js path/to/manifest.json new-ledger.json
node --test tests/quality-learning-gate.test.js
```

CLI repo kökündən icra olunur, manifestdəki fayl yolları həmin kökə nisbidir. Mövcud faylın üstünə yazmır, mənbəni silmir və dəyişdirmir. İctimai şəkildə təqdim edilən nümunələrin hüquqlarını ayrıca yoxlamaq lazımdır.

## Manifest müqaviləsi

- `schemaVersion: 1`
- `groupLocks`: hər müstəqil mənbə ailəsinin qrup ID-si → `train`, `validation`, `test`. Qohum/cropped/recolored obyektləri eyni qrupa və ailəyə bağlamaq lazımdır.
- `previousLedger`: son iterasiyanın `{path, sha256}` bağlantısı. Bu seçim olduqda bütün əvvəlki qrup rolları sabitdir, mənbə/ailə/canonical native frame hash tarixçəsi ötürülür. Növbəti təlimdə bunu buraxmaq əvvəlki sınağın qorunması barədə təminatı ləğv edir.
- `candidates`: ən çox 128; hər namizədin `id, category, groupId, familyId, producerId, role` sahələri, aşağıdakı sübutları.
- `source`: `{path,sha256,license,rightsReviewed:true,rightsEvidence:{path,sha256}}`. Dəstəklənən lisenziya identifikatorları: MIT, CC0-1.0, CC-BY-4.0, CC-BY-SA-4.0, repository-original, owner-authorized. Sadəcə identifikator yazmaq kifayət deyil.
- `artifacts`: 1–16 faktiki native PNG, hərəsi `{path,pngSha256,rgbaSha256,width,height}`, ən çox 512×512; bir namizəd 2 megapikseldən çox olmur. `rgbaSha256`: PNG decode edilmiş dəyişməz RGBA baytlarının SHA256-si (şəffaf RGB də daxil).
- `contract`: `{allowedPalette:["#abcdef",...],alpha:"binary"}`. `alpha:"preserve"` olduqda hər artifact-in `alphaSha256` sahəsi əvvəlcədən təsdiqlənmiş native alpha planına tam uyğun gəlməlidir.
- `checks`: kateqoriyaya uyğun hər metrik adı → `{passed:boolean,evidence:{path,sha256}}`. Evidence JSON daxilində `candidateId,artifactRgbaSha256s,checks` olmalıdır; eyni metrikdəki faktiki `passed` dəyəri manifestlə uyğun gəlməlidir. Əlavə faktiki ölçülər saxlanıla bilər.
- `review`: yoxdursa karantin; olduqda `{reviewerId,kind:"independent-human"|"independent-reviewer",scoreTenths:0..100,inspectedNative:true,inspectedContext:true,evidence:{path,sha256}}`. Evidence JSON-da `candidateId,artifactRgbaSha256s,review` və eyni reviewer/score/native/context qeydləri. Məsələn, reviewer-in real 8,7/10 balı `87` olur. Balı təxmin etməmək; 0,3 addım tövsiyə edilir.
- `limits` (optional): sistem limitini azaltmaq mümkündür; artırmaq mümkün deyil.

Kateqoriyaların məcburi texniki yoxlamaları `gate.js` daxilindəki `REQUIRED_CHECKS` müqaviləsindədir. Naməlum kateqoriya və çatışmayan metrik təlimə daxil edilmir. Texniki metriklər şahidlik edilmiş faktlara bağlanır; gate bədii anlayış və ya metriklərin mənasını özü yoxlamış sayılmır.

## Nəticə

- `reject`: sərt xəta və ya 8,5/10-dan aşağı açıq bədii bal; `hardFailures` və `policyReasons` ayrı.
- `quarantine`: dəyərləndirmə çatmır, kateqoriya dəstəklənmir və ya variasiya/büdcə/ailə limiti. Mənbə saxlanır.
- `reserved-validation`, `reserved-test`: dondurulmuş holdout; mükafat və təlim seçimi yoxdur.
- `rewarded-train`: bütün sərt kriteriyalar keçib, müstəqil bal ≥8,5, təlim rolu, sıra/variasiya limitindən keçib. `rewardUnits` sadəcə bəyənilmiş açıq balın onluq vahididir; modelin avtomatik öyrəndiyi qiymət deyil.

Seçim kateqoriyalara növbəli şəkildə, hər kateqoriyada qəbul balı və stabil ID sırası ilə aparılır. Ailə / mənbə / kateqoriya / ümumi limitləri qoruyur. Eyni canonical native kadr və source hash split-lər arasında bloklanır. 16×16 eyniməntiqi nümunələmə ilə yüksək siluet oxşarlığı və kiçik RGBA fərqi yaxın nüsxə siqnalıdır; semantik tanıma deyil. Tarixi ledger-lərdə exact hash və ailə/mənbə/qrup qorunur, amma əvvəlki run-ların approximate yaxınlıq siqnalı saxlanılmır.

Testlər bilərəkdən süni qiymətləndirmə protokolları istifadə edir; onların 8,7 və digər balları real artist keyfiyyəti göstəricisi deyil.
