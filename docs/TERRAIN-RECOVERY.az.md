# Terrain bərpa planı

23 dekabr 2026. Bu yeni inkişaf xətti GitHub-dakı `2d56b85` commit-indən başlayır. 22 dekabrda lokal olaraq hazırlanmış, lakin GitHub-a göndərilməmiş terrain kodu bu checkout-da yoxdur. Əvvəlki görüntülər və test hesabatları istiqamət üçün istifadə olunur; əvvəlki commit-lərin eynilə bərpası iddia edilmir.

## Qəbul qaydaları

- Mövcud layihələr, atlas ID-ləri, maskalar və ixrac formatları dəyişmədən işləməlidir; yeni görünüş opt-in olmalıdır.
- Texniki düzgünlük və vizual keyfiyyət ayrı-ayrılıqda qiymətləndirilir. 1× miqyasda render yoxlanır, yalnız test sayı ilə keyfiyyət iddia edilmir.
- Su: təbii sahil, dayaz və dərin su fərqi, təkrarlanmayan sakit tekstura.
- Yol: kvadrat dönüşlər yox, qıvrımlı və müxtəlif enli kontur; torpaq/ot keçidi, uzun yol və şaxələnmə sınaqları.
- Relyef: üst səth, şaquli üz, ayaq nöqtəsi və real hündürlük; pilləkən/rampa keçidi, tutulmuş kənarlar və düzgün occlusion.
- Materiallar: təkrarsız, bir-biri ilə birləşən piksel qrupları; materialın özünə uyğun kontur və tonlar.
- Növbəti mərhələlər: çay/göl və körpü, animasiyalı su və şəlalə, çoxmateriallı fırça və undo, Tiled/Godot/Phaser, UI/CLI/SDK/MCP uyğunluğu. Hər biri yalnız yoxlanmış faktlar əsasında tamamlanmış sayılır.
- Hər stabil commit ayrıca, yoxlanmış Git arxivi kimi ehtiyat nüsxəyə köçürülür. Main və yayımlanan versiya ayrıca razılıq olmadan dəyişdirilmir.
