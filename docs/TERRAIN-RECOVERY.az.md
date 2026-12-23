# Terrain bərpa planı

23 dekabr 2026. Bu yeni inkişaf xətti GitHub-dakı `2d56b85` commit-indən başlayır. 22 dekabrda lokal olaraq hazırlanmış, lakin GitHub-a göndərilməmiş terrain kodu bu checkout-da yoxdur. Əvvəlki görüntülər və test hesabatları istiqamət üçün istifadə olunur; əvvəlki commit-lərin eynilə bərpası iddia edilmir.

## Qəbul qaydaları

- Mövcud layihələr, atlas ID-ləri, maskalar və ixrac formatları dəyişmədən işləməlidir; yeni görünüş opt-in olmalıdır.
- Texniki düzgünlük və vizual keyfiyyət ayrı-ayrılıqda qiymətləndirilir. 1× miqyasda render yoxlanır, yalnız test sayı ilə keyfiyyət iddia edilmir.
- Su: təbii sahil, dayaz və dərin su fərqi, təkrarlanmayan sakit tekstura.
- Yol: kvadrat dönüşlər yox, qıvrımlı və müxtəlif enli kontur; torpaq/ot keçidi, uzun yol və şaxələnmə sınaqları.
- Relyef: üst səth, şaquli üz, ayaq nöqtəsi və real hündürlük; pilləkən/rampa keçidi, tutulmuş kənarlar və düzgün occlusion.
- Materiallar: təkrarsız, bir-biri ilə birləşən piksel qrupları; materialın özünə uyğun kontur və tonlar.
- Növbəti mərhələlər: çay/göl və körpü inteqrasiyası, animasiyalı su və şəlalə, çoxmateriallı fırça və undo, Tiled/Godot/Phaser, UI/CLI/SDK/MCP uyğunluğu. Hər biri yalnız yoxlanmış faktlar əsasında tamamlanmış sayılır.
- Hər stabil commit ayrıca, yoxlanmış Git arxivi kimi ehtiyat nüsxəyə köçürülür. Main və yayımlanan versiya ayrıca razılıq olmadan dəyişdirilmir.

## İlk bərpa mərhələsi

- Rev8: qumlu sahil, dayaz və dərin su üçün ayrı rəng zolaqları, Blob47 variantları.
- Rev9: ot/torpaq üçün beş-beş alternativ, köhnə reseptlər eyni qalır.
- `terrain.trail.preview/save`: sərbəst qıvrımlı yollar, ayrıca raster qatlar; ikinci art reviziyası daha sakit torpaq görünüşü verir.
- `terrain.elevation.preview/stroke/save`: 0–3 səviyyəli relyef, üzvi kontur, cənub rampası və atomik hündürlük fırçası. Qrafik keçid məlumatı var; real oyun hərəkəti hələ inteqrasiya olunmayıb.
- `terrain.waterway.preview/export`: sərbəst çay/göl, müxtəlif enli qollar və su maskası, ayrıca PNG/JSON ixracı; quru sahillər arasında yoxlanmış taxta körpü və keçid maskası.

Bu hissələrin yeni pilotları əvvəlki itkin mənbə kodunun tam əvəzi deyil. Fırçanın ekran üzərində interaktiv istifadəsi, bütün bu elementlərin tək xəritədə redaktəsi, su animasiyası, şəlalə, çoxmateriallı terrain, canlı oyun mühərriki keçidləri və Phaser sınağı hələ tamamlanmayıb. Dinamik brauzer yoxlaması cari mühitdə Chromium icra faylı olmadığından işə salınmadı.

`terrain.world` reseptində seçimli `decoration:'meadow'` quru düzənliklərə toxumla təkrarlanan xırda qamış, daş, ot və gül qrupları yerləşdirir. Vizual qatdır; su, körpü, cığır, yüksəklik və onların keçid maskasına toxunmur. İxrac `decoration-mask.png` faylını və statistikanı saxlayır. Şəffaf maskanın kənarında bütün ilkin piksellər dəyişməz qalır. Bu mərhələ sadə 2D orijinal prosedur detaldır; kommersiya nümunələrinin kopyası deyil.
