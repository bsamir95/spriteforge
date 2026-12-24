# 32×32 doğma qadın personajı — bazar sənətkarı

Mövcud uğurlu 8 istiqamətli qısa addım skeleti saxlanılıb. Yeni siluet: əl ilə təyin edilmiş daha uzun saç konturu, fərqli üz və saç klasterləri, dar çiyinli genişlənən gavalı rəngli tunika və çiynə bağlı çanta. Bu sadəcə əvvəlki kişi personajının rənginin dəyişməsi deyil. Piksellər 32×32 doğma rasterdə qurulur.

Portativ layihədə 16 skelet nöqtəsi və 20 bağlanmış redaktə olunan lay var. Standart görünüş şabalıdı saç, hörük və çanta ilədir. Alternativ mis rəngli qısa saç və kül rəngli hörük layları (Hair Copper Bob və Hair Ash Braid), həmçinin saman papaq (Hat) gizli saxlanır. Bir saç variantını göstərmək üçün standart Hair və digər alternativi gizlətmək lazımdır; yalnız bir variant görünməlidir. Bag və Hat müstəqil görünür/gizlənir. Qatların bağlı olduğu skelet nöqtələri qorunur.

8 Idle +64 Walk kadrı, səkkiz müxtəlif istiqamət. Bütün əsas kadrlar doğma SpriteForge rasterində, hər istiqamətdə səkkiz fərqli Walk kadrı; kənar kəsilməsi və ayrılmış siluet komponenti aşkarlanmadı. Üz markerləri başa nisbətən dəyişmir; qabaq/ön diaqonalda iki göz, yanda bir göz, arxada göz görünmür. İki saç variantının hər biri bütün 72 kadrda ayrıca görünür/gizlənərək faktiki rasterlə müqayisə edilib (144 yoxlama), əlavə olaraq papaq və çanta üçün hərəsinə 72 yoxlama. Əsas render dəyişmədən geri qaytarılır. PNG+JSON istiqamət ZIP-də 72 kadrın hamısı mənbə PNG ilə piksel-piksel eynidir; portativ layihə yenidən açıldıqda hash-lər eynidir.

Real çəkmə dayaq markerləri: 80 dayaq nümunəsinin 68-i görünür, 12-si örtülmə səbəbindən naməlumdur; ardıcıl 46 görünən ölçüdə maksimum sürüşmə 0,791 native piksel. Örtülmüş nümunələr “0 sürüşmə” kimi təqdim edilmir. Yeni xarakterin oyun mühərrikində ayrıca vizual sınağı bu nümunənin hüdudundan kənardır.

Fayllar: woman.spriteforge (redaktə olunan layihə), woman-directional.zip (oyun üçün hazır 8 istiqamətli PNG+JSON), woman-walk-1x/4x.png, woman-options-1x/4x.png (real doğma variant görünüşü), woman-walk-1x/4x.gif (800ms dövrə), proof.json və qa.json.

Yenidən yoxlama:
    node sample/character-archetype-pro/woman/replay.mjs
    python sample/character-archetype-pro/woman/presentation.py
    python sample/character-archetype-pro/woman/check.py

Əvvəlki stilize olunmuş 32×32 personajın layihə hash-i qorunub.

V2 variant uyğunluğu: üç saç layı və papağın ən üst native klaster sətri bir piksel qısaldılıb; arxa diaqonal saç konturu bir qədər yumşaldılıb. Skelet, üz markerləri və animasiya toxunulmazdır. 360 real izolə edilmiş modul renderində kənardan minimal boşluq: Hair / Hair Copper Bob / Hair Ash Braid / Hat = 1px; Bag = 7px. Bu, kənara toxunan layın görünürlük variantında mənbə sərhədinin itirilməsi problemini aradan qaldırmaq üçündür; mövcud təhlükəsizlik yoxlaması söndürülməyib.
