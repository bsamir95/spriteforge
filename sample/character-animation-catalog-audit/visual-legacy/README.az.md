# Legacy animasiyaların native vizual auditi

**Scope:** cari `generator.create_character` ilə README gallery-dəki original preset parametrləri: fermer, Temple Knight, kompakt ork × 4 istiqamət ×37 geniş klip =12 asset, 2472 native real kadr; Lantern Courier ön/sağ 37×2=412 əlavə. Cəmi **2884** actual kadr, 518 klip-view (37×14), 206 kadr hər view. Cari generatorun render nəticələri, yeni artwork deyil. Hər tag üçün bütün kadrlar actual Engine render; əsas üç formanın bütün4 istiqaməti, courier iki istiqaməti vizual nəzərdən keçirilib. Source və core dəyişməyib.

## Konkret prioritetli tapıntılar

1. **Sərhəd riski (7 frame kontakt, crop sübutu deyil):** Orc `ko` down/up clip pos4–5 (global index104–105) hərəsində Near upper sleeve y31-ə 1px toxunur. Fermer `death` right/left pos2 (index202) Coat hem y31-ə 3px toxunur. Courier right death pos2 də 3 edge px. `priority-defects-6x.png` actual frame/owner diaqnostikası. Kətan kənarından kəsilən ilkin source texel-i ayrılıqda ölçülmədən bu **crop** adlandırılmır.
2. **Fishing line görünən bütövlüyü:** əsas üç formanın 21 kadrında line composite 8-neighbor ayrılır (`fish-cast`2, `fish-wait`7, `fish-reel`12). Hər ayrılmış piksel owner Fishing line. Məsələn Orc down fish-cast pos6/index125 (26,24)…(26,29), fermer right fish-reel pos2/index131 (27,23)…(28,28). Şəkildə görünən line hissələri qopuq görünür; texniki isolated rod/line contact ayrıca keçə bilər, qopmanın tipə/occlusion-a aid olub olmadığı yoxlanmalıdır.
3. **Yanlış pozitivlər:** 148 əsas frame 4-neighbor fragment flag. 42 water flag: 17 can piksel yalnız diaqonal bağlı, 55 real 8-neighbor ayrılan pixel Water drops FX; su effekti qüsur sayılmır. Orc equip-axe pos2 index19 down/right/left (2 can piksel), mine 11 (down1/4/5/7, right5/6, up1/5/7,left5/6), dig down4/6 (Shovel) yalnız **4-neighbor ayrılıb, 8-neighbor tam bağlıdır**. Bunlar piksel klasterinin zəif oxunaqlılığı ola bilər, üzən bədən hissəsi deyil. Fishing rod-un 4-neighbor diaqonal xətləri avtomatik səhv deyil.
4. **Bədən forması:** `idle/walk/run/sprint/carry-walk` ön/arxa görünüşlərdə ayağın həcmi köhnə geniş gövdə/ətək/çanta altında zəif oxunur (xüsusilə Orc və Knight), oynaq hərəkəti yandan daha görünür. Bu, artıq ayrılmış native 32/16 pilotların vizual üstünlüyü deməkdir; yeni artı köhnə generatora avtomatik bağlamaq olmaz. `ko/death` son kadr4–5 daha çox qıvrılmış/əyilmiş siluetdir, yerə yatma və ağırlıq aydın deyil. Köhnə əsas 3 formada 22/60 (eyni face/phase), courier 2/10 KO vs death composite exact. Fərqli hadisə olsa da art qismən təkrardır.

## Bütün kliplərin bədii müşahidəsi

| Qrup | Baxılan tag-lar | Vizual müşahidə |
|---|---|---|
| Lokomosiya | idle, walk, run, sprint, jump, dodge | Yan baxışda ayaq ritmi oxunur, ön/arxada örtülmə. Run/Sprint eyni kadr deyil (108 müqayisədə 0 exact), amma forma eynidir. Jump/dodge bədən bob/əyilmə ilə görünür; yerə ağırlıq və boşluq oyun səhnəsi ilə ayrıca yoxlanmalıdır. |
| Döyüş | attack, heavy-attack, block, hurt, ko, death | Alət/əl qövsü görünür, geriyə baxışda təbii örtülmə var. Ağır zərbə distinct kadr, blokun duruşu gövdə formasına qarışır, KO/death fərqi zəif. |
| Ferma | water, equip-axe, chop, equip-can, till, plant, harvest | Çapala, balta, su qabı fərqli funksional görünür; arxa görünüşdə çox detallar örtülür. Plant jesti semantik olaraq qeyri-müəyyəndir (diz/əl/torpaq kontaktsız preview), lakin kadrlar fərqlidir. Harvest son məhsul yaxşı fərqlənir. |
| Alətlər | mine, scythe, dig, fish-cast, fish-wait, fish-reel | Alət hərəkəti oxunur; bəzi 1px diaqonallar təmizlənməlidir, fishing sap qopması ayrıca yoxlanmalıdır. |
| Daşıma | pick-up, put-down, carry-idle, carry-walk, push, pull | Tutma və buraxma məhsul görünürlüğü ilə oxunur; bədənin çəkini daşıması və yükün yerdə dayaq əlaqəsi daha zəif. Push/pull ayrıca dünya əşyası yoxdursa boş jest kimi görünür. Carry-idle/carry-walk eyni ilk 5 faza üzrə 14/70 composite exact; hərəkət klipləri yenə ayrı metadata. |
| Ünsiyyət | sit, open, wave, laugh, cry, talk | Oturma ön/arxada sıx siluet; açma və salamlaşma əl jesti ilə, gülmə/ağlama/danışma çox kiçik rəsmi bədən fərqləri; helmet-in altında üz ifadəsi yoxdur, bu formaya bədən jesti lazımdır. |

Təmiz kadrlar: əsas üç presetdə 2472/2472 empty deyil, bütün 444 clip-view unikallıq >1; təkrar hold frame olması qüsur deyil. Courier 412/412 empty deyil. Dörd personaj forması 37×4 deyil; courier yalnız ön/sağ vizual scope, texniki 4 view ayrıca QA agentdə.

## Təkrar və çıxış

- `node render.mjs`, `node render-courier.mjs`: native per-tag sheets+manifest. `python presentation.py`, `python courier-presentation.py`: nearest-neighbor etiketli audit board.
- `node owner-check.mjs`: actual frame order və visibility/opacity nəzərə alınmaqla 4/8-neighbor fragment + canvas edge layer ownership; `python priority-board.py`: diaqnostik 6× board.
- `review-group-1/2/3/4/5/6-2x.png`: bütün tag-lar, əsas personajların front/right. Hər tag ayrıca 3× bütün12 view, 1× native board. `courier/review-group-N-3x.png`: əlavə 2 courier view.
- `catalog-proof.json`, `owner-proof.json`, `courier/catalog-proof.json`: real pixel hashes/frame position/duration/event/bounds.

**Tövsiyə:** birbaşa 37 klipi yenidən çəkmə. Əvvəl görünən line continuity və edge-risk diaqnostikasını konkret 7+21 kadr üzərində ayrıca həll et; sonra yeni native personaj üçün rig reuse, ayaq/contact və iş hərəkətlərinin az saylı pilotunu keyfiyyətli et. Legacy generator və işlək kliplər geriyə uyğun saxlanmalıdır. Bu vizual auditdə bədii bal və avtomatik premium qəbul iddiası yoxdur.
