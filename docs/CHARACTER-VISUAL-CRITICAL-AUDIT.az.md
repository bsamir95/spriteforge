# Personajın vizual qüsurlarının tənqidi auditi

**24 dekabr 2026 · baza `ab8f3d2`**. Samirin göndərdiyi iradları müqayisə lövhəsi və real 104 kadrla yoxladım. Bu yenidən bədii qiymətləndirmədir, proqram koduna və orijinal art-a dəyişiklik deyil.

## 1. Lövhənin mənası ilə animasiya ardıcıllığı eyni deyil

Göndərilən 4×4 görüntü `clothing-variant-4x.png` idi. Təəssüf ki, sətirlər etiketlənməmişdi. `variant-proof.mjs` actual kod və source proof təsdiqləyir: **sətir 1 Walk kadr 2 yaşıl, sətir 2 eyni Walk kadr 2 terrakotta; sətir 3 Water kadr 2 yaşıl, sətir 4 eyni Water kadr 2 terrakotta**. Sütunlar down/up/right/left. Bu, ardıcıl 16 animation frame deyil; hər rəng variantı 104 frame-li ayrı animasiyalı dəstdir. Yaşıl/qırmızı keçid real clip flicker deyil. Eyni pozada alpha/rig/timing/sockets və qeyri-geyim pikselləri qorunmuşdu. Etiketlənməmiş lövhənin yanlış anlaşılması mənim təqdimat səhvimdir. [Etiketlənmiş real müqayisə](../sample/character-visual-audit/Geyim-muqayisesi-izahli.png) (yalnız neytral fon və kənar etiketlər əlavə edilib), [həqiqi 4×8 Walk kadrları](../sample/character-visual-audit/Actual-walk-4x-labelled.png).

## 2. Ayaqlar — ən ciddi və faktiki bədii qüsur

104 kadrın hamısını real `store.render`/`framePlacements` ilə tərkib laylarından yenidən yığdım; composite RGBA **104/104 exact**. Hər pikselin yuxarıda görünən anatomik layına görə hesablandığı üçün layer data ilə həqiqi görünüşü ayırdım.

- Heç bir kadrda **hər iki çəkmə tam yox deyil**. Lakin 3 Walk pozasında bir çəkmə 0 görünən pikselə düşür: ön 4-cü, arxa 1-ci və 5-ci kadr. Hər iki çəkmə həmin pozalarda isolated render-də 17/17 pix yaşayır; **üst-üstə düşmə/occlusion** niyə itmiş kimi görünməsini izah edir.
- Lövhədəki Walk kadr 2 ön/arxa bütün çəkmələr üçün cəmi 17 görünən piksel və cəmi **2 baldır pixeli**. Yan sağ 22 çəkmə/8 baldır, sol 21/4. Gövdə çox uzun və vizual olaraq ayaq görünüşü həddindən artıq sıxılıb: iradın mahiyyəti doğrudur. 104 kadrın 82-sində iki bud layı görünən kompozitdə 0 pikselə düşür. Statik original art-da belə bütün dörd görünüşdə bud görünmür (ön/arxa 11, sağ 8, sol 7 baldır pixeli; 30/30/17/15 çəkmə). Deməli problem təkcə render deyil: original tunika, bud və baldır nisbəti, lay örtülməsi və template motion-un custom art üzərində pozası birgə səbəbdir.
- Ön/arxa gedişdə leg pose anatomik qəbul edilmir. Real alpha 8-qonşuluqla bütün 104 kadrda tək bağlı komponentdir, amma bu **bədən anatomiyasının düzgün olması demək deyil**. Planted foot 0.24 px sürüşməni ölçmək insanın real ayaq siluetini qiymətləndirmir; 24px/s üçün contact lock-un sıxdığı pozaları manual art/rig ilə yenidən qurmaq lazımdır. Yalnız sürəti azaldıb "təmas keçdi" demək kifayət deyil.

## 3. Baş, istiqamət, şlyapa

Dördüncü sütun actual `left` art və direction metadata-dır; neytral fon üzərində burun sol tərəfə çıxır, üçüncü sağa. Buna görə **sola baxışın sağa çevrilməsi təsdiqlənmədi**. Amma iki yan profil həqiqətən eyni baş/kepka həndəsəsi hissini vermir: sol baş daha iri arxa saç/şlyapa çıxıntısı göstərir. Bunlar ayrıca çəkilmiş static source dizayn variantlarıdır, məsələ yalnız kadrların yanlış adlanması deyil. Ön və arxada izolə hood/face piksel sayı tam sabit; yanlarda raster rotasiyanın 2–3 piksel dəyişkənliyi var (hood 52–54, face 71–74). Baş formasının sağ/sol variantını bir native silhouette standartına bağlamaq və yalnız həqiqi asimmetrik çanta/əl detalını ayrıca saxlamaq lazımdır.

## 4. Qollar, əllər və aksesuarlar

Ön/arxa Walk kadrlarında qollar gövdənin yanına həddindən artıq açılır, çiyin–qol keçidi sərt və qarışıqdır. Bu, texniki detached component deyil (8-neighbor connectivity exact) amma görünüş bədii olaraq uğursuzdur. Bir əl 24 frame-də tam occluded olur, hər iki əl eyni anda 0 deyil. Far əl təbii örtülə bilər, amma bu qədər zəif oxunaqlılığın hər bir pozasını qiymətləndirmək lazımdır. Actual left Water kadr 3–4-də 4-qonşuluqla 2 və 1 piksellik qarmaqvari fraqment dəqiq müəyyən edildi, hamısı **Watering can** layına aiddir; diagonal bağlı olduqları üçün 8-neighbor onları qopmuş saymır. Can spout dizaynı itmiş əl kimi görünür, aparıcı əl-pivot və alət siluetini yenidən çəkmək lazımdır.

Boz/yaşıl əşya suvarma qabıdır, gizli `Watering can` yalnız Water clip-də açılır (Walk-da yox). Çanta layı silinmir; 3 ön Water kadrında (3–5) visible 0 olur, can örtür. Lövhədə ön Water kadr 2-də 2 pix, arxada 8 pix qalır; yan tərəfdə Walk kadr 2-də 3 pix, Water kadr 2-də 15 pix. Bu, lay-depth/occlusion və art direction problemini təsdiqləyir. Çantanın hər zaman görünməsi fiziki olaraq şərt deyil, amma gövdə materialı və tutuş normal kol/çanta/can kimi oxunmalıdır. Water-də real su effekti də yoxdur.

## Qəbul qərarı və düzəliş sırası

Əvvəlki 7.5/10 bədii qiymət çox səxavətli idi. **Bədii 5.7/10** — subyektiv, native görünüşə əsasən. Texniki ixrac və testlər işləyir, lakin bu personajı hazır kommersiya art/animation kimi qəbul etmirəm. Texniki keçid vizual keçid deyil. Yeni klip kataloqu əlavə etmək yox, **bir personajı düzgün bitirmək**:

1. Ön və arxa neutral stance: daha qısa tunika ətəyi, oxunan diz/baldır/çəkmə, nominal pivot və həqiqi anatomiya; sonra 8 Walk pozasını tək-tək yoxla. Əvvəl orijinal art-ı düzəlt, sonra motion-u calibrate et.
2. Yanlar ayrıca yoxlanılsın: 1× left/right mirroring head silhouette consistency, ayaq debriyaj və near/far sıra. Şlyapa və saçın yalnız məqsədli fərqləri saxlanılsın.
3. Qol çiyin, dirsək, əl-qab tutuşu, çanta və can spout. Water clip üçün oxunaqlı jest — taxılan alət normal forma saxlamalıdır (başqa clip-də gizli).
4. Vizual QA: hər 32×32 actual frame-də real layer occlusion və limb görünüş diaqnostikası + human review. Hər qüsur avtomatik silinməsin; natural occlusion ayrıca. 24px/s actual contact ≤0.5px, PNG metadata/Undo və source exact texniki meyarı saxlanılsın, lakin anatomik görünüş keçməyənə qədər art qəbul edilməsin.
5. Müqayisə ilə həqiqi sprite sheet həmişə ayrı və etiketli göstərilsin. İstifadəçi bu auditə əsasən düzəliş mərhələsini ayrıca başlada bilər.

Sübut: [summary.json](../sample/character-visual-audit/summary.json), [replay script](../sample/character-visual-audit/audit.mjs). Alət, mənbə, animasiya faylı, main/push/release dəyişdirilməyib.
