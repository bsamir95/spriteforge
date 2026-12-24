# SpriteForge — Personaj proporsiyası və hərəkət standartı

**Status:** insan/humanoid üçün layihəyə uyğun native personaj qurma qaydası. 32×32 pilot bir üslub profilidir; bütün personaj ölçüləri üçün universal məhdudiyyət deyil. Mövcud [Creator qəbul standartını](CHARACTER-CREATOR-STANDARD.az.md) tamamlayır, heç bir əvvəlki aləti əvəz etmir.

## 1. İstinadlardan götürülmüş prinsiplər

- [Slynyrd Pixelblog 22 — Top Down Character Sprites](https://www.slynyrd.com/blog/2019/10/21/pixelblog-22-top-down-character-sprites): əvvəl layihənin tile ölçüsü, kamera bucağı və dörd istiqamətdə uyğun neytral siluet; sonra bədən hissələri fərqli rənglərlə görünən sadə hərəkət sınağı; sonradan geyim və detallar. Yan güzgü yalnız işıq/asimmetrik aksesuar imkan verirsə.
- [Slynyrd Pixelblog 50 — Human Walk Cycle](https://www.slynyrd.com/blog/2024/5/24/pixelblog-50-human-walk-cycle): real hərəkəti müşahidə et, seçilmiş fazaları əvvəl sadə bədən sxemində qur; əks tərəfin qolu və ayağı birlikdə hərəkət edir, gövdə fazadan fazaya çəki dəyişir. Müəllifin nümunəsi daha iri yandan insan modelidir; biz 32px top-down proyeksiyaya uyğunlaşdırırıq, onu kopyalamırıq.
- [Pixnote — Character](https://pixnote.net/en/learn/character/): 32×32 üçün stilizə olunmuş 3–4 baş hündürlüyü başlanğıc istiqamətidir. Siluet, əsas rəng blokları, sonra material işığı və aksesuarlar. Üslub və növ fərqli proporsiya tələb edə bilər.
- [Lospec — Character Tutorials](https://lospec.com/pixel-art-tutorials/tags/character) müxtəlif müəlliflərin resurs kataloqudur, vahid texniki standart deyil. Walk Cycle, Character Idle, shading, siluet üzrə materialları seç; mənbə nümunəsini öz sprite-inə köçürmə.

Heç bir istinad sprite-i, rəngi və ya kadrı nümunə asset kimi kopyalanmayıb. Aşağıdakı 32px hədləri bizim yerli pilot qəbul hədəfimizdir, istinad müəlliflərinə aid universal norma deyil.

## 2. Native 32×32 profil

| Metrik | Qəbul qaydası |
|---|---|
| Canvas | 32×32, şəffaf fon, 1× native grid. Böyütmə nearest-neighbor. |
| Görünən fiqur | Mövcud Orchard worker ilə uyğun təxminən 26–28px hündürlük, 3–4 başlıq stilizə edilmiş proporsiya. Şlyapa baş həcminə daxil deyil. |
| Həcm | Bədən, çiyin, bud, baldır, çəkmə və əl ayrıca oxunsun. Neytral ön/arxa `torso` eni ilə iki ayağın birlikdə en fərqi 1–2px pilot hədəfidir; ayaqlar yaxınlaşanda və yan görünüşdə proyeksiya səbəbindən bu ölçü sərt invariant deyil. Qol/çanta/ətək ölçüyə daxil deyil. Fərqli bədən profili üçün hədləri yaz. |
| Dayaq və pivot | Eyni canvasa və native dünya vahidinə sabit pivot/anchor; pilot pivot [16,16], anchor [16,29] (köhnə ixracı pozma). Idle sabit, yerimədə support sole dünya koordinatına görə sabit; sərbəst ayaq qalxmalıdır. |
| Yan görünüş | Burun və baxış istiqamətini vizual yoxla; consistent baş/saç/şlyapa. Asimmetrik çanta, əl aləti, işıq güzgü qaydasına kor-koranə tabe deyil. |
| Palitra | Layın materialı eyni ramp-da. Kadrlar eyni palitranı xərcləyir, geyim variantı ayrı personaj/recipe; flicker ilə qarışdırma. |
| Redaktə | Anatomiya, geyim, saç/başlıq, aksesuar və avadanlıq ayrı lay. Mənbə və digər kliplərə toxunmadan kadr override/Undo. Rəsmi tamamlanmış PNG təkqatlı playback nüsxəsi ola bilər; orijinal editable project ayrıca saxlanır. |

Əsas profil təsdiqlənməmiş daha geniş, qısa, iri və ya qeyri-insan rig-i zorla bu ölçülərə salma. UI/SDK/CLI/MCP eyni layihəni və renderer-i işlətməlidir.

## 3. 8 kadr — yeriş fazalarının müqaviləsi

| 1-based kadr | Faza | Vizual məntiq |
|---|---|---|
| 1 | Contact A | A ayağı önə basır, B arxadadır. Addımın ekstremal duruşu və əks qol balansı. |
| 2 | Down A | Çəki A ayağına keçir, diz yumşalır, B sərbəst hərəkətə başlayır. |
| 3 | Passing A | B dayaq ayağının yanından keçir. Gövdə/baş contact-dan yuxarı, 32px pilotunda 1px yüksəliş oxunaqlıdır. |
| 4 | Swing B | B havada öndədir, təmas mövqeyinə yaxınlaşır; A buraxılmağa hazırdır. |
| 5 | Contact B | 1-in əks ayaq fazası. |
| 6 | Down B | Çəki B-yə keçir. |
| 7 | Passing B | A digər ayağın yanından keçir, baş təbii yüksəlişdə. |
| 8 | Swing A | A növbəti contact-a hazırlanır; 8→1 keçidində sıçrama olmamalıdır. |

Bu, bizim seçilmiş dövr və adlandırma şablonumuzdur, digər 4/6 kadr dövrləri yanlış sayılmır. 1 və 5 contact, 3 və 7 passing; qolların əks istiqamətli, təbii yellənməsi və bədənin yükü daşıması vizual baxışla təsdiqlənir. 1px baş bob istiqamətlər arasında sərt hamarlama deyil; eninə görünüşdə faza oxunması əsasdır. `phase` ayrı metadata/review manifestində qeyd oluna bilər; avtomatik olaraq klip hadisəsi kimi yazıb oyun davranışını dəyişmə.

### Baseline nədir və nə deyil?

- Sabit canvas anchor bütün 8 kadrda eyni qalır. Yan stasionar preview-də seçilmiş dayaq ayağının sole Y xətti sabit ola bilər; iki ayağın hamısı bütün kadrlarda xəttə yapışmamalıdır.
- Top-down ön/arxa gedişdə ekran Y dəyişməsi dərinlik və dünya hərəkəti deməkdir. Ayaq dünyada sabit qala bilər, hətta sprite lokal Y koordinatı dəyişsə də.
- Həqiqi dayaq metrikası: `world sole = player world translation + local sole - authored anchor`. Eyni support ayaq və müəllifin seçdiyi interval üzrə max dünya fərqini ölç. Əvvəlki 24px/s sürəti gizli azaltma. Foot joint və görünən boot sole ayrıca ölçülür. Frame onset raster quantization/engine sample fərqini qeyd et. 0.5px hesabi hədəf, actual ölçü ayrıca; gizlənmiş sole unknown, saxta sıfır deyil. Swing ayağını dəyişikliyə məcbur etmə.

## 4. Təkrarlana bilən iş axını

1. **Layihə profili:** tile, native canvas, kamera, ölçü, işıq, kölgə, material ramp; bədən eni/hündürlük nisbəti.
2. **Sadə bədən sxemi:** dörd neytral görünüş; rəng blokları ilə ayrı baş, torso, bud/baldır/çəkmə və qol/əl. Detallı geyim və aksesuar yoxdur; bu, hərəkət oxunaqlılığı üçün sınaqdır. Real native layihədə laylar redaktə olunsun.
3. **Fazalar:** əvvəl 1/3/5/7, sonra 2/4/6/8, timeline/cel və ya rig ilə. İlk 8→1 playback normal sürətdə bax, silueti 1× və 4× yoxla. Front/back perspektivdə ayağın dərinliyi (Y), side-də irəli-arxaya X, support və swing fərqli.
4. **Geyim:** dəqiq forma/faza dondurulandan sonra eyni layihədə geyim, saç, aksesuar, palette swap; frame order/duration/events və pivot pozulmur. Hər material ayrı lay olaraq daşıyır. Qısa vs uzun ətəkdə natural occlusion review ayrıca.
5. **QA:** `quality.audit_animation` mövcud optional `anatomy`, rəng, anchors və contacts. Explicit `layerNames` ver, min 2 yalnız hər ikisinin görünməsi tələb olunan front/back qaçış/yerimə profilində; side overlap 1 kifayət edə bilər. Təbii gizlənmə və səhv itkin lay arasında fərq. Kiçik qopuq piksel candidate, no unwanted alpha. Kadr fazası, istiqamət, ergonomika və estetik kompozisiya üçün insan baxışı mütləq.
6. **Actual oyun:** ən azı eyni 32px/384×320 səhnədə real Godot/Phaser, 8 frame each, yerimə sürəti, collision, idle return və native render. Reopen/Undo və PNG+JSON parity. Başqa bədən (əks proporsiya) və geyim yenidən istifadə sınağı ayrıca; universal engine və premium barədə iddia yalnız dəlil olduqda.

## 5. Qəbul və sərhədlər

Rəsmin təmizliyi, çəki transferi, ayağın dayaq/swing oxunaqlılığı, baş və qol təbiiliyi, dövr keçidi, dünya miqyası və material/üslub ayrıca qiymətləndirilsin. Kadrların bağlı olması, eyni RGB və QA keçməsi yalnız texniki qəbul sübutudur. Baş və ayaq xətti sərt rəqəm hədəfinə çatmaq üçün insan siluetini pisləşdirmə. Bədii 8.5 hədəfi yalnız real vizual baxışla; zəif nəticəni gizlətmə və uydurma bal vermə. Yalnız təsdiqlənmiş pilotdan sonra əlavə animasiya növlərinə keç.

## 6. 24 dekabr — tile-relative balanslı insan profilləri (owner correction)

V5-də birayaqlı qısa görünüşü düzəltmək üçün ayaqlar uzadıldı, amma istifadəçi bütöv bədən balansını haqlı olaraq rədd etdi. Ayaq hündürlüyünü maksimum artırmaq qəbul meyarı deyil. Yeni istinad [Slynyrd Pixelblog 55 — Top Down Character Animation](https://www.slynyrd.com/blog/2025/3/24/pixelblog-55-top-down-character-animation): ayrı istiqamətlərin anatomiyasını bir səhnədə müqayisə et, sonra dairəvi turntable ilə bütün bədəni yoxla. Qol/ayaq qalınlığı və həcmi, başın xüsusiyyəti, çiyin pivotu və siluet fazalar arasında uyğun qalsın. Bu, əvvəlki 32px pilot üçün sərt 1–2px en fərqini universal etməməyi daha vacib edir.

**Tile unit canvas footprint-dir; insanın kvadrat və ya düzbucaqlı olması deyil.** 16px tile pilotu:

| Profil | Native canvas | Başlanğıc bədii istiqamət |
| --- | --- | --- |
| 1×1 | 16×16 | Sıx, stilizə olunmuş kiçik humanoid; baş rahat oxunsun, qollar və ayaqlar forma kimi qalmalıdır. |
| 1×2 | 16×32 | Hündür, lakin balanslı dar insan; 1×1-i vertikal dartmaq olmaz. Təbii baş, çiyin, bel, bud, baldır, ayaq və əl. |
| 2×2 | 32×32 | Geniş canvas, orijinal native detallı insan və fərqli bədən tipləri. İri canvas avtomatik iri baş, uzun ayaq və ya 2× upscale demək deyil. |

Hər profil üçün `tileSize`, `footprint`, native canvas, görünən siluet, layihə perspektivi, material palette, integer native pivot/ground anchor, eyni anatomik layer role-ları, hər istiqamətin head/neck/shoulder/elbow/hand/hip/knee/ankle koordinatları, bədən profili və variant parametrləri qeyd edilməlidir. Bütün istiqamətlər eyni canvas və immutable identity saxlayır. Neutral bədən üçün baş-gövdə-ayaq: profilə görə balanslı regional həcm, sabit qol/ayaq qalınlığı, hamar native pixel clusters. Ölçülərin hər biri öz 1:1 rəsmi olmalıdır, 16px-dən 32px-ə pixel böyütmə yeni detailed Sprite deyil. Fərqli ölçü və bədən tipli istifadəçinin rig-i export/animasiya üçün ayrıca native rebind tələb edə bilər.

Mövcud `character.preview_direction_set/create_direction_set` hər set-in eyni ölçülü 4/8 istiqamətini bağlayır; `skeleton.reuse` yalnız eyni canvas qəbul edir. `character.retarget_dimensions_set` eyni cell-də raster retarget edir, yeni 1×1/1×2/2×2 native model yaratmır. Ona görə müxtəlif ölçülər üçün ümumi schema və draw primitives, native hər profile rig, ortaq **məna səviyyəli fazalar** (contact/down/passing/swing) seçilməlidir. 24px/s tək ölçülü pilot məhdudiyyətidir; hər profilin addım uzunluğu və oyun miqyası öz native vahidində ölçülür. Bir asset-i ölçüsünü dəyişdirib digər profil kimi təqdim etmə.

**Yeni iş ardıcıllığı:** (1) yalnız balanslı neytral maneken + sadə geyimli dörd view və native turntable, (2) eyni profile fərqli kişi/qadın/lean-stocky və geyim variantı, (3) explicit native rig/rest pivots, (4) real motion phase at one profile, (5) ikinci profile eyni məna fazasını yenidən qurub hərəkət və render test, (6) dörd/sonra səkkiz direction, idle/walk/run/iş klipləri yalnız bədən vizual qəbulundan sonra. Neytral forma razılaşdırılmadan 104 frame redraw etmək olmaz. QA ölçü və pivotun texniki davamlılığını yoxlayır; insan siluetinin vizual qəbulunu avtomatik pro elan etmir.
