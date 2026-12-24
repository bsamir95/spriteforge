# Vahid səhnə əməliyyatları — qalan işlərin qəbul meyarları

Bu sənəd icra planıdır; gələcək funksiyaların hazır olduğunu iddia etmir. Baza: native 420 kadr/64 klip, atributlar, layer ownership, field və carry pilotları. Bütün yeni oyun davranışı açıq opt-in olmalıdır; əvvəlki səhnə və ixrac formatı dəyişməməlidir.

## Mərhələ A — üç istiqamətli torpaq təması
- `down-left-right` yalnız həqiqi native üç istiqamət olduqda açılır; koordinat actual layer contact-dan çıxarılır, təxmin edilmir.
- Hər iki real mühərrikdə E/R, sessiya vəziyyəti, səhv hadisə/istiqamət/hədəf və eyni anda düymə testi; əvvəlki down-right ixrac hash-ləri dəyişməsin.
- UI: mövcud sahə seçimi saxlanır; yeni capability yalnız təsdiqlənə bilən actor üçündür. Seçilmiş layihə export/import, dörd səthin qarşılıqlı nəticəsi və screenshot.

## Mərhələ B — əkmə və məhsul yığımı
- Scene action contract: initiation precondition, native clip, contact/target, exact event, once-only state transition, actor lock/release. Məcburi çevirmə və mirror yoxdur.
- Actual 7-frame Plant və Harvest down clip-ləri ilə pilot. Əkmə hadisəsində yerə seed buraxılması; hazır crop ayrıca redaktə olunan və növbəti sessiyada açıq mature fixture. Böyümə modeli və inventar ayrıca scope; dərhal məhsul yetişdirmə kimi saxta davranış olmasın.
- Harvest-də world→held eyni raster/anchor; hazır məhsul yalnız bir dəfə götürülür. Field, prop, collision və state invariant-ləri, köhnə E/R və F qorunur.
- Hədəf xaricində və ya yanlış istiqamətdə action başlamamalıdır. Hər iki mühərrikdə event və görünüş faktiki sübutla.

## Mərhələ C — balıq tutma
- Actual right cast→wait→reel 7+4+6 native clips; bobber/line separation, su hədəfi və anchor.
- Nominasiya edilmiş su hədəfi olmadan başlanmır; cast yalnız hadisə anında, gözləmə loop-u və reel deterministik. Side-water, su kənarı, wrong facing/blocked input. Digər istiqamətlər avtomatik yaranmır.
- Balığın tutulması, reward və inventar qaydaları ayrıca explicit; indiki local clip balıq tutmuş sayılmır.

## Mərhələ D — ağac kəsmə
- Existing right chop 8 frame. Actual axe/wood contact təmas nöqtəsi və nominasiya edilmiş tree prop/collider; event bir dəfə tətbiq.
- Native editable tree/stump replacement, collision dəyişməsi və draw order eyni əməliyyatda. Ağac kəsilmiş sayılması yalnız real world prop vəziyyətinin dəyişməsi təsdiqlənəndə.
- Qalan istiqamətlər native art tələb edir. 

## Ümumi qəbul
- UI/REST/MCP/CLI/SDK eyni core; strict validation, deterministic exports, obsolete stale state və rollback yoxlaması.
- Mühərrik sınağı texniki qəbuldur, vizual qiymət ayrıca native 1× və 4× real screenshot ilə veriləcək. 
- Full regression, sənədləşmə, ayrıca commit, tam git bundle; push/main/release üçün Samirin ayrıca razılığı.
