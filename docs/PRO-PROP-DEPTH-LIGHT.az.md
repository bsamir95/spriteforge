# Native həcm, material və yerə oturan kölgə sınağı

**Baza 3f94523.** Məqsəd mövcud SpriteForge alətləri ilə əvvəl çəkilməmiş iki praktiki prop-u eyni Willow üslubunda hazırlamaq, həqiqətən ölçü/həcm/material hissini yoxlamaqdır. Yeni generator, model, rəng palitrası və ya production runtime kodu əlavə edilməyib.

## Əsas alət auditi

- Mövcud native strokes, laylar, palitra kilidi, Project Style Profile, named material masks və protected regions əl ilə formanın, materialın və rəng tonlarının redaktə olunmasına kifayətdir.
- Mövcud Material Finish (wood, glass, metal) seçilmiş sahədə approximate istiqamətli gradient verir. Pixel Effect offset shadow isə siluetin sadə yerdəyişməsidir. Bunlar yer müstəvisinin fiziki proyeksiyası və tam normal map hesablayan alətlər deyil; həmin effekti böyük obyektin avtomatik real cast shadow-u kimi təqdim etmədik.
- Mövcud **material_relief.preview/apply** eyni native ölçülü, müəllifin təyin etdiyi grayscale height və plane guide, ordered project material ramp, upper-left işıq ilə sərhədi aşmadan rəng pillələrini istiqamətlə dəyişir. Gizli, üstü örtülmüş, qorunan və guide-dan kənar piksellərə toxunmur.
- Əvvəlki source-only normal diagnostic kodu explicit height/plane guide üçün yalnız dəstəklənən piksellərdə tangent normal hesablayır. Qalan piksellər flat/unknown qalır; layer order və ya piksel tündlüyündən həndəsə uydurulmur.

## İki orijinal prop

1. **Daş heyvan su qabı — 62×42:** qabarıq kənarları olan boş və sulu hövzə, işıqlı üst dodaq, qaranlıq daxili su səthi, hamar olmayan monolit daş ön üz və yuxarı-sol işığa uyğun tünd yan divar. Təbii ot/mamır yalnız altda. Native dayaq [31,32], collision 42×8.
2. **Toxum yetişdirmə üçün şüşəli cold-frame — 64×50:** taxta qutu, yuxarı qalxan arxa menteşə, maili iki şüşə panel, seçilən balaca cücərtilər, metal menteşə və qaldırma tutacağı, tünd sağ divar. Native dayaq [31,40], collision 44×8. Şüşənin görünüşü əl ilə çəkilmiş rəng/işıq illüziyasıdır, dinamik işıq ötürməsi deyil.

Hər prop-da iki müstəqil redaktəolunan kölgə qatı var: birbaşa təmas altlığı və dayaqdan aşağı-sağa uzanan, müəllifin çəkdiyi qısa yer proyeksiyası. Binar mask və ayrı qat opacity-si istifadə olunur; body pikselləri tam opaque və ya transparent, yumşalma yalnız ayrıca kölgə qatındadır. Blur və çevrilmiş bütöv siluet effekti yoxdur. Bu, authored statik ground shadow-dur, dinamik fiziki işıq simulyasiyası deyil.

Native təsvirlər 99 mövcud draw.stroke əməliyyatı ilə hazırlanıb, hər aktiv 8 editable lay (6 görünən material/kölgə qatı, 2 hidden data guide). Əvvəlki Willow Market 28 RGB palitrası tam saxlanılıb (native 1×, 32 px tile/world, üç-dörddəbir kamera, upper-left işıq). Daş, taxta, su, şüşə, metal və bitki ramp-ları yalnız həmin palitranın mövcud rənglərindən ayrı müəllif layihəsində təyin edilib; original xəritə profili dəyişməyib.

## A/B və dəyərləndirmə

![Native 1× müqayisə: yuxarı orijinal editable forma, aşağı istiqamətli relief namizədi](../sample/pro-prop-depth-light/board-native.png)

İlkin trough V1 iki düzbucaqlı işıq/kölgə ləkəsi əmələ gətirdiyi üçün rədd edildi; saxlanmış dəlil `rejected-v1-trough.png` faylındadır, nümayiş üçün əsas nəticə deyil. V2-də yuxarı dodaq və alt bevel üçün ayrı, nizamsız sərhədli explicit height plane-lər müəllif tərəfindən yenidən quruldu, bütöv şaquli joint-i qısa çat əvəz etdi. Cold-frame-də iri yaşıl ləkələrin əvəzinə müxtəlif boylu native cücərti siluetləri çəkildi. Yeni rəng əlavə olunmadı.

V2-də ön daş üzünün yuxarı/alt dönüşü daha aydın, qab boşluğu və yerə oturan kölgə seçilir. Cold-frame şüşə və taxta məlumatları oxunur, amma hələ sandıqvari və prop siluetləri sadələşdirilmişdir. Bu, material və həcm iş axını sınağıdır; premium 8,5 art qəbulu, avtomatik keyfiyyət və ya yeni tam asset pack iddiası yoxdur.

| | Daş su qabı | Cold-frame |
|---|---:|---:|
| Opaque body | 1310 px | 1705 px |
| Explicit guide | 225 px | 202 px |
| İşıq açılıb / qaralıb | 66 / 54 | 22 / 58 |
| Relief dəyişən | 120 px | 80 px |
| Qorunmuş | 2 px | 2 px |
| Kölgəyə məxsus partial alpha | 295 px | 303 px |
| Normal dəstəklənən / bütün body | 94 / 1310 | 78 / 1705 |

Normal diagnostic tam rekonstruksiya deyil: 94 və 78 pixel üçün iki oxda eyni explicit plane daxilində dəqiq height nümunəsi var. Digər 1216 və 1627 visible body pixel unknown flat normal kimi saxlanılıb. Bununla runtime-da tam obyekt üçün lightmap/normal map qəbulunu iddia etmirik.

Named material mask-lar: daş masonry/crown 900 px, su 171 px, lokal moss 34 px; taxta 937 px, şüşə 321 px, metal 66 px, cücərtilər 66 px. Bunlar explicit layer ownership və seçilən exact rənglərdir; avtomatik material recognition deyil. Qorunan accent-lər maskadan kənarda qalır.

## Willow native xəritədə

![Mövcud Willow Market Scene Editor 384×320 native səhnədə, iki yeni prop və əvvəllər çəkilən 28px personaj comparator](../sample/pro-prop-depth-light/context-reviewed-native.png)

Mövcud Willow Scene Editor xəritəsinin orijinal terrain, 12 yerləşdirmə, bütün source asset-lər və profile exact saxlanıldı. Yeni prop-ların base/reviewed variantları mövcud editable asset ZIP export → preview → restore vasitəsilə orijinalın ayrı açılmış layihəsinə daxil edildi; hər lay blob hash-i, named material mask və protected mask, anchor/pivot/collision exact. 28 visible pixel ölçülü əvvəlki compact actor yalnız 1× miqyas müqayisəsi üçün statik PNG olaraq yerləşdirilib, yeni personaj və ya rig deyil. Hər iki A/B eyni yerdə eyni prop forması, kölgəsi və eyni actor ilə göstərildi; xəritədə yalnız plan/fingerprint ilə baxılmış 200 relief pixel dəyişdi, maska xaricində 0. Səhnə saxlanılıb, editable portable project açılışında composite və yeni lay/mask-lar exact.

## Sübut və təkrar icra

- 2 base + 2 reviewed variant, 32 isolated editable layer render və 4 native composite portable reopen; reviewed apply/Undo/Redo, stale version reject, source, alpha, guide və digər laylar exact.
- Müstəqil Python/Pillow yoxlaması: RGB/alpha, projection sərhədləri, mask exactlığı, 4 qorunan piksel, normal vahid vektor və unknown flat, eyni native scene-də 200 pixel, maska xaricində 0. Təlim yoxdur.
- Sınaq və bütün A/B dəlilləri [sample/pro-prop-depth-light/](../sample/pro-prop-depth-light/) tam Git checkout-da; 4 editable ZIP, 4 variant portable author project, native board/rejected trace və PNG/hash proof. Böyük əvvəlki xəritə arxivinin bir daha repository-də təkrarlanması əvəzinə context replay kodu saxlanılıb.
- Repro: `node scripts/prop-depth-light/build.mjs <out>`, `node scripts/prop-depth-light/context.mjs <out>`, `python scripts/prop-depth-light/verify.py <out>` (mövcud optional Python + Pillow). Runtime core/CLI/MCP/SDK schema dəyişməyib. Tam platform reqressiyası və actual yeni engine runtime bu source-only pilotun iddiası deyil.

### Faktiki SDK Godot/Phaser export sınağı

Eyni editable context arxivi mövcud SDK ilə açılıb hər iki engine layihəsi ZIP-i çıxarıldı. 384×320, native 32px tilemap, `scene.json`, `atlas.png`, `map.json`, `tileset.json` hər iki paketdə eyni; 2 prop × 2 engine = 4/4 çıxarılmış PNG-nin decoded RGBA-sı, native ölçüsü, anchor və collision footprint-ləri exact. Godot ZIP-dəki native `preview.png` Scene Editor görüntüsü ilə pixel-exact. Source layihəsi, reviziya və tam portable export data-sı export-dan əvvəl/sonra tam eyni. `engine-export-proof.json` SHA/metadata dəlilidir; actual engine playback, yeni material shader və ya dinamik normal map runtime-ı sınaqdan keçirilməyib. Repro: əvvəl `context.mjs` ilə context arxivi yaradıldıqdan sonra `node scripts/prop-depth-light/export-check.mjs <out>`.
