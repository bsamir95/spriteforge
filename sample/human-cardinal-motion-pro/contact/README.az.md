# İnsan animasiyası: görünən çəkmə dabanının təmas auditi

Mövcud `quality.audit_animation.contacts` skelet nöqtəsini ölçürdü. Çəkmənin raster qatı ayrıca 2 piksel sürüşdükdə həmin ölçü bunu görmürdü. Əlavə edilmiş **istəyə bağlı** `sole: { layerId, tolerance }` yalnız konkret sümüyə bağlanmış rigid raster qatı ölçür. Əvvəlki API və davranış qalır. Tolerans default 1 native piksel; skeletin toleransından ayrıdır.

- İzolyasiya olunmuş rasterin ən aşağı dolu sətrinin piksel mərkəzlərinin ortası götürülür.
- Hər ölçülən pikselin üst qat tərəfindən örtülmədiyi real render ardıcıllığı ilə yoxlanılır (eyni rəng örtüyü də aşkar edilir).
- Normallaşdırılmış anchor native ölçü ilə vurulur, deklarasiya edilmiş sürət isə kadrların real müddətləri üzrə kadrın başlanğıcına kompensasiya olunur. `axis` yalnız seçilmiş istiqamətləri müqayisə edir.
- Örtülmüş, yarı-şəffaf, kənarda kəsilməsi mümkün, boş/gizli və qeyri-rigid qat üçün ölçmədən imtina edilir. Bir mövqe naməlumdursa bütün intervalın `sole.drift` dəyəri `null` qaytarılır. `sole-contact-not-comparable` xəbərdarlığı keçmiş test kimi qəbul edilmir.
- `sole-drift` toleransdan yuxarı raster sürüşməsinə xəbərdarlıq edir. Dəyişiklik etmir, ayağın real fiziki təmasını və ya vizual keyfiyyəti özbaşına müəyyən etmir. Hər audit üçün ayrıca 8 milyon render-piksel büdcəsi var.

## Təkrar yoxlama

Repo kökündən `node sample/human-cardinal-motion-pro/contact/replay.mjs [fitted-right.spriteforge]`. İkinci mənbənin default yolu `output/human-hybrid/input/human-right/editable.spriteforge`-dir (əgər çıxış qovluğu yoxdursa həmin portativ faylı arqument kimi göstərin). Birləşmiş cultivation arxivi repo daxilindədir. `proof.json` mənbə SHA-256, hər kadrın ölçüsü və nəticəni saxlayır. `cardinal-native.png` və `cardinal-4x.png` həqiqi native renderlərdir; sıra: down walk/run, left walk/run, up walk/run, right walk/run.

- Down/left/up birləşmiş arxivdən, right hazır fit edilmiş masterdən yoxlanıldı. Yeriş/qaçış üçün əvvəlki müəllifin plant fazası və dünya sürəti sübutları istifadə olunur.
- 64 real walk/run kadrı: 16 deklarativ dayaq intervalının 12-si tam ölçüldü (maksimum 0.5 piksel); 4 interval qismən deyil, bütün ölçü boyunca görünməyən arxa çəkmə səbəbindən naməlumdur. 45 ölçülmüş, 15 örtülmüş mövqe.
- 53 pickup/putdown/fishing kadrında 200 aktiv IK hədəfi ölçüldü, maksimum qalıq təxminən 5.03×10⁻¹⁵ native piksel. 18 sabit ayaq intervalının 7-si tam ölçüldü (0 piksel); 11 interval tam müqayisə oluna bilmir (51 ölçülmüş, 55 örtülmüş mövqe). Hədəf IK nəticəsi əl ilə əşya arasında raster təmasını özlüyündə sübut etmir.
- Fit edilmiş right masterin in-memory dublikatında walk klipinin 5-ci mövqeyində çəkmə qatının x sürüşməsi 2 piksel artırıldı. İlkin skelet/sole 0/0 → 0/2 oldu, mənbə dəyişmədi. Bu yeni yoxlamanın konkret əlavə dəyəridir.
- Up pickup/putdown və digər istiqamətdə fishing bu mənbələrdə hazır deyil. Bu iş yeni kadr, fiziki hərəkət, oyun mexanikası və ya art balı təqdim etmir. Şəkildə yan görünüşdə əlin və arxa ayağın üst-üstə gəlməsi real görünür; görünməyən hissəyə bal vermək düzgün olmaz.

Testlər: `node --test tests/contact-sole-qa.test.js tests/animation-qa.test.js` 10/10; `node --test tests/workflow-discovery-independent.test.js` 4/4.
