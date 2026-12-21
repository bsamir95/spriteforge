# Detal kontrastı: oyun ölçüsündə yoxlama

**Layer actions → Detail contrast** aləti statik rastr sprite-da seçdiyin rəngin yalnız görünən hissəsini yoxlayır. Əvvəl pəncərə, etiket və ya sap kimi kiçik sahəni seç. Sonra həmin qatın cari rəngini və yeni rəngi seç. Palitra kilidlidirsə, yeni rəng yalnız layihənin palitrasından götürülür. 1× və böyüdülmüş baxışda əvvəl və sonranı müqayisə et. **Save as editable copy** yeni layihə asseti yaradır; orijinal, digər qatlar və şəffaflıq olduğu kimi qalır.

Ölçü dəyişən piksellə yanında qalan qeyri-şəffaf piksel arasındakı 0–255 parlaqlıq fərqidir. Şəffaf fon, seçilmiş eyni rəngin daxili kənarı, üst qatın tam örtdüyü piksel və qatın təsir etmədiyi piksel müqayisədə sayılmır. “Zəif kənarlar” həddən aşağı olan cütlərdir. Bu, WCAG ölçüsü və ya bədii keyfiyyət balı deyil; rakursu, materialı və rəngin üsluba uyğunluğunu insan 1× baxışda qiymətləndirir.

- Pixor CC0 kənd evinin sağ pəncərəsi: 18 şüşə pikseli, 32 görünən sərhəd cütü. Seçilmiş həddə (24) əvvəl 14 zəif cüt var idi; yeni rənglə 0 qaldı, heç bir cüt zəifləmədi. Sol pəncərə, çərçivə, ətraf yerlər və ikiqat səhnə kölgəsi dəyişmədi.
- İksir rəfi: alternativ rəng zəif sərhədlərin sayını 3-dən 0-a endirdi, amma başqa 8 cütü zəiflətdi. Bu variant qəbul edilmədi. Bir göstəricinin yaxşılaşması bütün detalın yaxşılaşması demək deyil.
- Məhdudiyyət: tətbiq kiçik (ən çox 256×256), statik, ofsetsiz, normal qarışıqlı rastr qatında, görünən opaq piksel üzərində işləyir. Obyekti tanımır və naxış/siluet yaratmır.

SDK/MCP: detail_contrast.preview üçün assetId, layerId, from, to və istəyə bağlı threshold ötür. Son nəticəni preview fingerprint və expectedVersion ilə detail_contrast.apply vasitəsilə surət kimi saxla. Kompakt MCP-də expectedVersion system.invoke zərfinə aiddir. MCP iki tam PNG verir; SDK/REST həmçinin 1× detal kəsiyini verir.

Brauzer/MCP sübutu: SPRITEFORGE_CHROMIUM mühit dəyişəni ilə scripts/check-detail-contrast.js skriptinə ev və rəf layihələrini, sonra nəticə qovluğunu ötür. Godot üçün yaradılan ZIP yeni səhnədə eyni pəncərə pikselini saxlayır.
