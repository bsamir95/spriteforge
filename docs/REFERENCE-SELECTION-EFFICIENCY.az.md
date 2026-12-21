# Eyni keyfiyyətdə seçim: əl konturu və köməkli üsul

**Məhsul qərarı:** tam metal hissəsi seçiləndə sərbəst konturu əsas üsul saxla. Köməkçi seçimi kiçik, rəngcə aydın sahələr üçün təklif et. Yalnız çıxarma düyməsi əlavə etməyin bu sınaqda əsas çətinliyi həll edəcəyinə dəlil yoxdur.

## Müqayisə

SpriteForge ilə çəkilmiş, əvvəldən alətə verilməmiş iki 48×48 PNG. Əl konturunun nöqtələri, köməkli klik və ayırıcı xətt, həmçinin qatların həqiqi maskaları nəticəyə baxmazdan əvvəl hazırlandı. Hər iki yol eyni meyara yoxlanıldı: ən azı **95% dəqiqlik**, **95% əhatə**, kənarda saxlanacaq hissələrdə **0 piksel**. Kənar sayına maskadakı şəffaf sahə də daxildir. Mükəmməl maska ayrıca ölçüldü.

| Əşya | Sərbəst kontur | Köməkli seçim |
| --- | --- | --- |
| Yağ fənəri | 399 metal pikselindən ilkin 387-si; həddə 15 seçim əməliyyatı | İmtina: göstərilən ayırıcı xətt qonşuya yolu tam bağlamadı. |
| Bürünc tava | 347 metal pikselindən ilkin 340-ı; həddə 14 seçim əməliyyatı | İlkin 174/347; həddə 29 seçim əməliyyatı. Qalan əməliyyatların 16-sı çatmayan hissəni əlavə etmək, 12-si artıq hissəni çıxarmaq idi. |

Tam piksel bərabərliyi üçün tava: əl konturu 30, köməkli seçim 39 seçim əməliyyatı. Fənər tam əl maskası 34 əməliyyata çatdı. Köməkli giriş yalnız dörd koordinat, əl konturu isə 15–16 nöqtə istədi; ancaq bu, sonradan az düzəliş demək deyil.

Bunlar **eyni qısa düzəliş qaydası ilə avtomatlaşdırılmış seçim əməliyyatlarıdır**. Sınaq düzəliş lazım olan yerləri həqiqi maskadan tapır; real istifadəçi onları əvvəlcədən bilmir. Çoxnöqtəli sərbəst hərəkət, ümumi redaktə vaxtı və real istifadə rahatlığı ayrıca yoxlanmalıdır. Texniki SDK göstəriciləri fərdi əməliyyat gecikməsidir, insan vaxtı deyil.

## Brauzer yoxlaması və növbəti addım

Ayrı, sadə düzbucaqlı nəzarət nümunəsində hər iki üsul eyni 63 pikseli seçdi və rəsmi dəyişmədi. Əl konturu 3 interfeys addımı və 1 seçim sorğusu, köməkli yol 11 addım və 5 seçim/önizləmə sorğusu tələb etdi. Bu, qəsdən əl konturu üçün asan sınaqdır, bütün şəkillərə ümumiləşdirilmir. Həm də göstərdi ki, artıq hissəni həmin önizləmənin üstündə çıxarmaq olmur; əvvəl seçim təsdiqlənməlidir.

Növbəti dizayn sınağı: **önizləmə maskasına həm əlavə et, həm çıxar; təsdiqləyənə qədər layihəyə yazma**. Sonra iki oxşar, amma fərqli PNG üçün real insan tapşırığını əks sıra ilə et: birində əl konturu, o birində köməkli üsul. Vaxtı şəkil görünəndən ölç, bitəndə maskanı eyni 95/95/0 həddi ilə yoxla. Tək istifadəçidə nəticə istiqamət verir, ümumi sürət sübutu deyil.

## Sərbəst konturu yenidən çəkmədən düzəltmək

Seçim hazırdırsa, **Reference Studio → Add with lasso** və ya **Subtract with lasso** seç. Eyni seçimlər **Selection controls** menyusunda da var. Bir kontur bir seçim dəyişiklikdir; Undo həmin addımı qaytarır. Rəsm pikselləri və adlandırılmış qoruma maskaları dəyişmir. CLI, SDK və MCP üçün `selection.polygon` çağırışına `combine:'add'` və ya `combine:'subtract'` əlavə et; köhnə çağırışlar əvvəlki kimi seçimi əvəz edir.

Tavanın əvvəlki xarici əl konturu metal olmayan 169 pikseli də seçirdi. İçindəki sahəyə bir çıxarma konturu əlavə edəndə bu say 66-ya endi, 347 metal pikselindən 338-i qaldı. Bu, ilkin düzəlişdir: 95/95/0 həddini hələ keçmir və insan vaxtını ölçmür. Eyni alət bunun kimi kəsikləri bütöv seçimi yenidən qurmadan etməyə imkan verir.

### Seçimdən şəffaf boşluğu çıxarmaq

Konturu çəkəndən sonra **Reference Studio → Trim transparent from selection** seç. Əmr cari kadrın görünən nəticəsində tam şəffaf olan pikselləri seçimdən çıxarır. Yarımşəffaf kənarları, görünən detalların seçimini, rəsm piksellərini və qoruma maskasını saxlayır. İçəridə materialdan olmayan görünən hissələri özü tanımır. Kadr dəyişəndə əməliyyat yenidən avtomatik işləmir. Dəyişiklik bir Undo ilə geri qayıdır.

API: `selection.trim_transparent {assetId,frame?}`. `node scripts/check-reference-trim-benchmark.js` tavanın eyni iki konturu ilə şəffaf boşluğun çıxmasını və metal seçiminin dəyişməməsini yoxlayır.

Tava sınağında bir addımda **40 şəffaf piksel** çıxarıldı: artıq seçim 66-dan 26-ya düşdü, 338 metal pikselinin hamısı qaldı. Qalan 26 görünən pikselə alət qəsdən toxunmur. Bir Undo əvvəlki maskanı pikselinə qədər qaytardı.
