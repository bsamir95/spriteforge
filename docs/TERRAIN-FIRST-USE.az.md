# İlk istifadə sınağı: iki PNG-dən Godot səhnəsinə

Bu sınaq artıq yoxlanmış renderer və ixracı təkrar qiymətləndirmək üçün deyil. Məqsəd SpriteForge-u tanımayan adamın həmin axını menyuları əvvəlcədən bilmədən tapıb-tapmadığını görməkdir.

## İştirakçıya verilən tapşırıq

**Vaxt: 10–15 dəqiqə.** SpriteForge-u və üç PNG-ni aç. İki 32×32 teksturadan bir yol və onun ətrafındakı zəmini qur. Ağacı yerləşdir, gövdəsindən keçmək olmasın və oyunçu üçün başlanğıc nöqtəsi qoy. Səhnəni Godot-a çıxart, orada mövcud yolu uzat və səhnəni oynat.

İlişsən, hansı ekranda olduğunun və nə axtardığının qeydini et. Səhv xəbərdarlığını olduğu kimi yazmaq və ya ekran görüntüsü saxlamaq kifayətdir. Təsadüfən ilişdiyin yeri bərpa etmək üçün eyni işi sıfırdan başlamağa məcbur deyilsən.

**Fayllar (müşahidəçi hazırlayır):** `quay-terracotta.png` (yol), `quay-gravel.png` (zəmin), `quay-tree.png` (dekor). Üçüncü fayl plitə deyil. Bu üç faylı hazır nümunədən çıxarmaq üçün layihə qovluğunda `node scripts/fixtures/editable-terrain-scene/check-mcp.js output/first-use` işlət. İştirakçıya yalnız üç PNG-ni ver; hazır xəritə, mühərrik ZIP-i və proqram addımlarını əvvəlcədən göstərmə. PNG-ləri verməzdən əvvəl Godot-da boş sınaq layihəsinin açıldığını yoxla.

## Müşahidəçi üçün

İştirakçıya düymə sırası, fayl adı və ya interfeysdə yer göstərmə. Başlamazdan əvvəl SpriteForge-u boş və ya təzə layihədə aç, Godot-un işlədiyinə əmin ol, əlavə hesab və bağlantı tələb etmə. Sadə yardım istənəndə əvvəl «nə gözləyirdin?» soruş və ilk ilişdiyi yeri qeyd et.

| Müşahidə | Keçdi / kömək lazım oldu / bitmədi | Qısa qeyd |
| --- | --- | --- |
| Hansı iki PNG-nin plitə, hansının dekor olduğunu seçdi | | |
| Hazır preset əvəzinə öz teksturasını tapdı və xəritə çəkdi | | |
| Xəritəni saxlayıb düzgün xəritə ilə Scene Editor-a keçdi | | |
| Ağac, gövdə toqquşması və oyunçu başlanğıcı qoydu | | |
| Godot-da oynadı və hazır yolu uzatdı | | |

**Qəbul:** əsas yolu yardım olmadan bitirir. Dayandısa, ilk maneəni və onu yaradan mətni qeyd et; bir düzəlişdən sonra eyni tapşırığı başqa ilk istifadəçiyə ver. Bir adamın təcrübəsi ümumi rahatlıq sübutu deyil.

Əlavə sınaq istəsən, əsas axından *sonra* 32×32 əvəzinə səhv ölçülü bir PNG ver. İştirakçı səbəbi anlayıb düzgün faylla əvəz edə bilirmi? Əsas sınaqda səhv faylı gizlincə qarışdırma.
