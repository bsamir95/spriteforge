# Reference Studio · Ayrı hissələrin bir önizləmədə seçilməsi

Bu, 0.6 mərhələsinin ilk **sınaq funksiyasıdır**, avtomatik material tanıma deyil. Eyni rəngdə olsa da, bir-birinə toxunmayan iki metal detal üçün əvvəllər bir nöqtə yalnız bir detalı təklif edirdi. İndi hər detalı istifadəçi göstərir və bütün uyğun hissələr eyni önizləmədə yoxlanır.

## İstifadə

1. **Reference Studio → Suggest a sprite part** açın. İlk istədiyiniz pikseli göstərin.
2. **Add another wanted mark** rejimini seçib ayrı detala nöqtə qoyun. Əlavə nöqtəni geri almaq və ya hamısını silmək olar. Bir əsas və ən çox beş əlavə nöqtə mümkündür.
3. Birləşmiş önizləməni yoxlayın, sonra seçimi saxlayın. Bir Undo əvvəlki maskanı qaytarır. Rəsmin pikselləri və qorunan sahələr dəyişmir.

Əlavə nöqtələr eyni artıq seçilən sahədədirsə və ya təhlükəsiz deyil, bütün təklif saxlanılmır. Mövcud kənar/birləşmə, qoruma və geniş seçim yoxlamaları saxlanılır. Əl ilə çəkilən sərhəd yalnız tək nöqtəli rejimdə işləyir; çoxnöqtəli rejimdə mənfi nöqtə istifadə edilə bilər. Bu ilk dilimdə çoxnöqtəli önizləmə ilə eyni vaxtda poliqon korrektələri etmək olmur. Təsdiqdən sonra lazım gələrsə kətanda əl ilə dəqiqləşdirin.

**API:** `reference_part.preview` və `reference_part.select` opsional `additionalAnchors:[[x,y],...]` götürür. Təsdiq üçün əvvəlki kimi `fingerprint` və layihənin versiyası lazımdır. Çoxnöqtəli uğurlu cavabda hər nöqtənin piksel sayı ayrıca verilir; birləşmiş maska üçün material adı təxmin edilmir. Köhnə tək nöqtəli axın işləyir.

## Yeni, əvvəl yoxlanılmamış iki şəkil

Hər iki 40×40 şəkil SpriteForge-un rastr alətləri ilə çəkilib. Qatlar görünən həqiqi maskanı verib; giriş PNG-si isə düzləşdirilib. İstənən və qadağan piksellər, eləcə də nöqtələr əvvəlcədən müəyyənləşdirilib.

| Şəkil | Bir nöqtə | İki nöqtə | Kənar / qadağan piksel |
| --- | ---: | ---: | ---: |
| Buxar sandığı | 80 / 229 (34,9%) | 148 / 229 (64,6%) | 0 / 0 |
| Stansiya lövhəsi | 51 / 164 (31,1%) | 102 / 164 (62,2%) | 0 / 0 |

Hər iki halda daha çox metal seçildi, amma ortaq kontur rəngləri və bəzi tünd tonlar hələ qaldı. 95% əhatə həddi keçilmədi; bu nəticə tam seqmentasiya deyil. Burada insan sürəti ölçülməyib. Avtomatik uyğunlaşdırma, xarici provayder və model təlimi yoxdur.

Təkrar: `node scripts/check-reference-multi-anchor.js output/v06-multi-holdout` (dondurulmuş PNG-lər, seçilmiş maskalar və JSON nəticəsi).
