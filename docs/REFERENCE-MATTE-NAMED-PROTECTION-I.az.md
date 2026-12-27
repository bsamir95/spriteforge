# I — mövcud piksel/alpha təmizləməsində saxlanmış qoruma

Baza `1190463`, ayrıca `work/reference-matte-review-i`. Məqsəd yeni matte generatoru deyil: mövcud əl ilə yoxlanmış alpha təmizləmə aləti işləkdir, lakin layihədə saxlanmış qorunan sahəsi olan statik mənbəni əvvəl qəbul etmirdi.

## Real boşluq və düzəliş

Əvvəl 32×32 birqatlı mixed-alpha PNG diaqnostikada uğurlu idi. Eyni piksellərə bir named protection saxlanıldıqdan sonra `sourceAssetId` yolu (UI-də də söndürülən) “Current asset must be a standalone static one-layer raster without masks, linked geometry or animation” xətası verirdi. İstifadəçinin qorumanı silib yenidən yaratması və ya fayla ixrac/yenidən import etməsi təhlükəli və təkrarlı iş idi.

- Mövcud `pixel_refinement.diagnostic_inspect / diagnostic_preview / diagnostic_create_copy` yalnız uyğun statik, birqatlı, tam opacity normal blend mənbəyə **named saved protection və aktiv canvas selection** metadata-sı əlavə qəbul edir. Əvvəlki alpha əməliyyatları və schema dəyişmir.
- Qoruma serverdə cari project-owned maska ilə müvəqqəti `protectedIndices` siyahısının birləşməsidir. Təkrarlar bir dəfə sayılır. Mövcud böyük named region-u 4096 indekslik request-ə genişləndirmək lazım deyil. UI temporary toggle named qorumanı silə bilməz.
- Yeni surətdə named region mask digest/name/id-ləri və canvas selection exact saxlanılır. Aktiv selection ayrıca qoruma deyil və özü ilə cleanup sahəsini məhdudlaşdırmır; **dəqiq seçilmiş cleanup indeksləri** qüvvədədir. Hər selected index yenidən diaqnostika ilə yoxlanır. Qorunan/noncandidate seçim whole operation reject, mismatched source RGBA, project revision və mask/selection dəyişiklikləri köhnə review-u reject edir.
- Mənbə toxunulmur, bütün unselected RGBA (hidden RGB daxil) exact. Əvvəlki `remove-partial` müqaviləsində seçilmiş çıxarılan piksel RGBA=0, yəni yalnız seçilmiş görünməz edilən RGB sıfırlanır; bütün qalan RGB və alpha eynidir. `make-opaque` əvvəlki kimi yalnız alpha dəyişir. Yeni rəng/forma infer edilmir.
- Eyni source metadata, mürəkkəb animasiya/rig/material mask/offset və layer mask guard-ları qalır. Locked palette testində kənar rənglər sadəcə hesabatda göstərilir, zorla recolor edilmir; layihənin style/palette dəyişmir. SourceAsset RGBA raw/composite exact olmalıdır; uyğun olmayan gizli RGB və mürəkkəb lay idarəsi hələ qəbul edilmir.
- Yeni tool, schema və runtime dependency yoxdur; üç description ümumilikdə +133 B. Frozen schema/discovery və startup budget testi keçib, köhnə fingerprint davranışı (named region/selection olmayan çağırışlar) saxlanılır.

## Original native mixed-alpha control

32×32 orijinal diaqnostik kol: 356 visible, 13 partial-alpha piksel. 8 deliberately authored grey fringe (bir temporary guard), 3 eyni opacity spektrində intentional yarpaq parıltısı, 2 ambiguous piksel və həqiqi transparent dəlik. Named protection 4 piksel; temporary+named union 5. 7 explicit fringe çıxarıldı, 6 partial qaldı. Parıltılar, ambiguous, guard/dəlik və bütün digər RGBA exact.

Mənbə, yeni copy, named protection və aktiv selection, pivot/anchor/collision metadata, portable reopen, bir Undo/Redo exact. 96×96 ayrıca sınaqda 6400 piksellik named qoruma (manual index limitindən böyük) tam qorundu; yalnız bir reviewed pixel çıxarıldı, locked palette və iki surviving kənar RGB dəyişmədi.

## H original GPT pear trellis (dürüst vizual nümunə)

Mənbə H-də yaradıılmış original sheet (SHA256 `0df726faf77cb798901ee6610bc81dfd1aef5db6e64274b389ec925162af4894`), əvvəlki eyni crop x1444–2171. Alpha threshold/palette map etmədən explicit nearest sample 76×76 + 2 px padding, 80×80. Native grid iddiası yoxdur.

5776/6400 visible pikselin **hamısı partial alpha**, 0 opaque: sadə opacity ölçüsü ön fonu arxa fondan fərqləndirmir. Əvvəlki H hazır rasteri saxlanılır. Vizual baxışda 8 açıq-aşkar boş fon düzbucaqlısı üçün 690 explicit native index yoxlanıldı; qorunan üç meyvə ətrafı (105 mask px) və bütün seçilməmiş RGBA exact. 5086 partial qalır. Mövcud inspect list 4096 limiti aşdı; SDK replay koordinatları açıq verir, UI bütün bu qlobal pikselləri avtomatik seçdiyi iddia olunmur.

Native A/B göstərir ki boş sahələrdə kəskin düzbucaqlılar yaranır; bu, yalnız dəqiq lokal əməliyyatın diaqnostikasıdır, **oyuna hazır tam matte/cutout deyil**. Tətbiq edilməyib, art balı/training reward yoxdur. Gizli budaq, arxa tərəf və material infer edilmir. Dürüst növbəti mərhələ daha dəqiq user-reviewed polygon və real transparent aperture auditidir, bu nümunədə blanket alpha threshold və ya yeni generator deyil.

## Replay və yoxlama

`sample/pro-reference-intelligence-i/matte/`: native source/candidate/comparison 1×/4×, 43 KiB control copy portable, actual browser screens; `proof.json` dondurulmuş marks, qoruma sahələri və ölçmələri göstərir.

```sh
node --test tests/pixel-diagnostic-named-protection-i.test.js tests/pixel-diagnostic-tools.test.js tests/pixel-refinement-diagnostics.test.js tests/pixel-refinement-workflow.test.js tests/workflow-discovery-independent.test.js
node scripts/reference-matte-i-proof.mjs
CHROMIUM=/path/to/chromium node scripts/check-pixel-diagnostics-named-protection-i-browser.js
```

20/20 fokus (0 fail, skip, cancelled), real SDK/CLI/compact lean MCP PNG/metadata exact; historical frozen registry. Chromium cari protected asset EN1440/AZ390 2/2; əvvəlki file/current asset/temporary qoruma workflow-u EN1440/AZ390 2/2. Protected mark seçilmir, temporary toggle named guard-ı bypass etmir, UI copy selection/metadata/guard/PNG exact, bir Undo, horizontal overflow və pageerror yoxdur. Linux bulud viewport; fiziki telefon/Windows/macOS/tam suite bu ayrıca branch-də yoxlanmayıb. Main/push/release yoxdur.
