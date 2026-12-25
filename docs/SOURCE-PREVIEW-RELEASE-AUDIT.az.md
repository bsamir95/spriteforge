# 0.6 hazırlığı — mənbə ZIP paketinin real sınağı

**Baza:** `182b972a`, ayrı `work/release-06-source-fixtures`. Məqsəd mövcud `release:source`-un yalançı tam reqressiya gözləntisini aradan qaldırmaqdır; generator və runtime kodu dəyişməyib. Bu yoxlama 0.5.0 paket versiyasında aparılıb. Yekun inteqrasiya namizədi ayrıca yenidən yoxlanmalıdır; push/release edilməyib.

## Aşkar edilmiş qüsur və faktiki sübut

Köhnə mənbə ZIP həqiqi arxivdə **8 099 giriş, 98 664 194 sıxılmış / 333 721 145 açılmış bayt** idi. `sample/` geniş fayl sonluğu siyahısı ilə yüzlərlə tarixi və tədqiqat nümunəsi daxil edirdi; ancaq tam suite-in oxuduğu `.spriteforge`, `.mjs` və `.zip` fixture-ləri buraxılmışdı. Məsələn, `compact-walk.spriteforge` və `character-scene-field-pro/field-art.mjs` arxivdə faktiki yox idi. CONTRIBUTING tam `npm test`-i çıxarılmış ZIP-də də tövsiyə edirdi.

Köhnə arxiv tam çıxarıldı, mövcud eyni Node asılılıqları ilə konkret həqiqi test icra edildi:

```sh
node --test --test-name-pattern='representative shipped 16px' tests/skeleton-portable-validation.test.js
```

**1/1 uğursuz**, status 1, `ENOENT` — məhz arxivdə çatışmayan `sample/character-compact-rig-pro/art/compact-walk.spriteforge`. Bu, mühərrikdə rig-in işləməməsi deyil, buraxılış paketinin yanlış vədidir.

## Dəyişiklik

- Mənbə ZIP indi açıq `curated-source-preview` profilidir; `SOURCE-FILES.json` exact `tests`, `testCommand`, `fullRegression: false` və yoxlanmış fayl inventarını saxlayır. Geniş `sample/` skanı silindi. `scripts/source-preview-policy.js` yalnız 13 konkret nümunə faylını qəbul edir: 3 runtime giriş/izah, 4 əvvəlki orijinal native rig arxivi və 4 JSON proof, README xarici CC0 istinad səhnəsinin 2 attribution metadata sənədi. Xarici raster/arxiv, ML korpusu və təsadüfi project/ZIP daxil edilməyib. Dörd rig faylında əvvəlki frozen SHA və render sübutu var; JSON sahə auditində credential/API token/password/audio/music kimi sahələr aşkarlanmadı. Bu, ümumi repo üzrə secret scanner nəticəsi deyil.
- `npm run test:source` 6 konkret test faylını işlədir. Tam Git checkout-da `npm test` əvvəlki tam `node --test tests/*.test.js` komandası olaraq qalır. Çıxarılmış source preview-də `npm test` status 1 ilə scope izahı verir; kiçik suite-i gizlicə əvəz etmir. `.git` tam checkout və worktree halları saxlanır.
- Byte budget: maksimum 96 MiB açılmış, 32 MiB sıxılmış. Mənbə builder tələb olunan fixture-lər untracked/missing olduqda, symlink və qeyri-təhlükəsiz inventory path-lərində fail-closed. Policy sınağı scope, duplicate/unreviewed/missing/unsafe path və full suite guard-ı yoxlayır. ZIP checksum, inventory, dəqiq sample siyahısı və byte budget checker-də də yoxlanılır. Bu lokal doğrulanmış ZIP checker-dir, naməlum ZIP-ləri təhlükəsiz emal edən ümumi importçu deyil.
- `npm pack` runtime allowlist-i dəyişməyib. Tarixi pilot və research sübutu Git checkout-da qalır. Xarici reference PNG-ləri bu source preview-ə əlavə edilməyib; əvvəlki README screenshot-un müəllif/mənbə qeydləri qorunub. Tam suite, əlavə browser və engine sınaqları Git checkout ilə davam edir.

## Faktiki namizəd yoxlaması

Bu sənəd əlavə edilməzdən əvvəlki eyni kod ağacında qurulan ZIP: **1 792 giriş, 14 740 090 sıxılmış / 54 353 083 açılmış bayt**, 13 sample faylı, 4 `.spriteforge`, 0 nested `.zip`; SHA256 `8d8772a26ad9f81428ec27b607360073d7fcbf545264ab8cc2df3609af6e10cd`. Köhnə ZIP-ə nisbətən təxminən 85% sıxılmış həcm azalıb. Heç bir Git faylı silinməyib.

```sh
npm run release:source
node scripts/check-release-source.js
```

Həqiqi Linux/Node24 təmiz çıxarış: ayrı `npm ci` (108 paket), `npm test` full-suite guard status 1, `npm run test:source` **17/17 keçdi, 0 fail, 0 skip**. Bura exact 16px/32px/woman/knight native portable import/render, malformed rig rejection, 47-mask terrain və JPEG/linked style reqressiyaları daxildir. Real compact MCP prosesində iki 32px mənbə ilə 47 maska, grid dəyişiklikləri, save/reopen, anchor/collision və Godot/Phaser scene paketlərinin eyni məlumatı təsdiqləndi; HTTP Linked-style SVG servisi keçdi. Çıxarılmış preview təkrar ZIP edildikdə byte-identical nəticə alındı. Engine paket export-u yoxlanılıb, bu sınaq ayrıca Godot/Phaser editor runtime icrası deyil. Yeni policy 3 test əlavə edir; həmin 3 test 17 testin tərkibindədir, rəqəmləri toplamaq olmaz.

**Qalan sərhəd:** tam source checkout 1003+ reqressiyası yekun inteqrasiya üzrə root sınağında ayrıca aparılır; curated preview 17/17 full suite əvəzi deyil. Windows/macOS real release CI və müstəqil first-use acceptance bu işdə aparılmayıb.
