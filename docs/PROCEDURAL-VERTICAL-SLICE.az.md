# Prosedural resurs pilotu: Trail Signal Lantern

Məqsəd: açıq təsvir və seçilmiş reseptdən başlayıb **tək statik resursu**
generator, redaktor və oyun mühərrikindən keçirmək. Sprite sheet yaradılmır.
Nümunə Spriteforge-un daxili Brass Lantern reseptindən gəlir; xarici şəkil
provayderi çağırılmayıb. Dizayn qeydi rəsmin məzmununu idarə edən AI promptu
deyil. Formanı subject, stil, toxum, işıq, palitra və digər ayarlar dəyişir.

## Brauzer addımları

1. **Create → Brass Lantern → Pixel art**, 32×32, seed 193, pixel resolution
   32, sol işıq, shadow off, accent `#6caba0`. İstəyə görə ideyanı **Design note**
   sahəsinə yaz; qeyd layihədə və ixracda qalır.
2. Önizləməni yoxla və **Generate** seç. Layihə arada dəyişibsə köhnə
   önizləmənin üstündən yadda saxlanmır; əvvəl yeni nəticə göstərilir.
3. Redaktorda rəng məhdudiyyəti qorunmaqla şüşəyə işıq pikseli çək.
   **Properties → Edit properties**-də ad və bağlama nöqtəsini təyin et.
4. **Save editable project** layihəni qatlar və reseptlə birlikdə saxlayır.
   **Export → Reusable asset · PNG + JSON** isə yalnız seçilən kadrı yazır.
5. ZIP-i açıb `asset.png` və `asset.json` fayllarını eyni qovluqda saxla.
   Godot yoxlayıcısı bu faylları faktiki oxuyur; atlas və ya sprite sheet lazım deyil.

## Başqa layihədə yenidən istifadə

1. Hədəf layihəni aç: **Asset Library → Import → Import reusable asset ZIP**.
   İxrac olunmuş ZIP-i seç; arxivi açmağa məcbur deyilsən.
2. Asset bir raster qatında yeni draft kimi açılır. Şəffaf kətan, PNG pikselləri,
   ad, qeyd, pivot və varsa collision köçürülür. Hədəf layihənin palitrası
   və mövcud assetləri dəyişmir. İdxal mənbəyi yeni generator çıxışı deyil.
3. Variant üçün **Duplicate** et, surəti çək və ixrac et. Seed dəyişməklə
   yeni prosedural forma istəyirsənsə, bunu ayrıca Generator Lab-da et.
   PNG+JSON əvvəlki qatları, vektorları və animasiya kadrlarını bərpa etmir.
   Bunlar lazımdırsa, `.spriteforge` mənbə layihəsini saxla.

Brauzer, CLI, SDK və MCP idxalda eyni `import.reusable_asset` əməliyyatını
çağırır. CLI-da böyük Base64 dəyərini komanda arqumentinə yazmaqdansa,
JSON-u standart girişdən oxutmaq üçün `node cli.js import.reusable_asset -`
istifadə et. JSON-da `projectId` və ZIP-in Base64 məzmunu kimi `data` ver.

## İxrac qaydası

| Sahə | Mənası |
| --- | --- |
| PNG, ölçü və bounds | PNG tam kətandır, kəsilmir. `bounds` görünən piksellərin düzbucaqlısını, `margin` isə dörd kənardakı boşluğu verir. Boş kadr ixrac edilmir. |
| Bağlama və toqquşma | `pivot` yuxarı-sol küncdən hesablanan piksel koordinatıdır. `collision` varsa eyni koordinat sistemindədir. |
| Resept və həqiqi çıxış | Seed, renderer revision, resept və yaradılma anının rəsmi təsir edən profil ayarları ayrı saxlanır. Eyni resept **və** profil ilkin pikselləri bərpa edir; əl redaktəsi üçün .spriteforge faylını saxla. Köhnə resursun yaradılma profili saxlanmamış ola bilər. |
| Piksel şəbəkəsi | Revision 2 piksel reseptində addım və başlanğıc göstərilir, ixrac olunan kadrın həmin şəbəkəyə uyğunluğu ayrıca yoxlanır. Digər resurslarda şəbəkə dəqiq müəyyən edilmirsə `null` olur. |
| Görünən rəng və şəffaflıq | Faktiki rənglər, aktiv palitra kilidindən kənar piksel sayı və şəffaf/yarımşəffaf/örtülü piksel sayları göstərilir. 256 rəngdən sonra siyahı kəsilir və qeyd düşür. İki SHA-256 dəyəri var: PNG faylı və açılmış RGBA baytları. |

## Təkrar sınaq

```sh
node --test tests/asset-contract.test.js tests/generator-catalog.test.js
node scripts/check-procedural-vertical.js output/procedural-pilot
node scripts/check-procedural-godot.js output/procedural-pilot
node scripts/check-procedural-godot.js output/procedural-pilot output/procedural-pilot/godot-preview.png
node scripts/check-procedural-item-pack.js
node scripts/check-reusable-roundtrip.js --classic-only
```

Brauzer skripti üçün Playwright Chromium və ya `SPRITEFORGE_BROWSER_PATH`
ilə yerli Chromium lazımdır. Görüntü üçün Godot-a işlək ekran mühiti lazımdır;
başsız sınaq metadata və importu yoxlayır, görüntü yaratmır. UI, CLI, SDK və MCP
stdio eyni server əməliyyatını istifadə edir: `export.reusable_asset`. MCP kompakt
rejimində əməliyyatı `system.invoke` vasitəsilə çağırmaq olar.

## Godot nəticəsi

![Godot-da həqiqi viewport: 32×32 fənər, 1× və 6×, bağlama nöqtəsi (16, 28)](images/procedural-lantern-godot.png)

Godot 4.8 importdan sonra 32×32 ölçünü və `(16, 28)` pivotunu təsdiqlədi.
Həqiqi ekranda 1× piksellər və 6× bloklar PNG ilə müqayisə edildi.

## Vizual baxış və dayanma qaydası

Pilotun qulpu və altda genişlənən metal gövdəsi silueti 1× ölçüdə tanıdır.
Açıq od və göy-yaşıl yan işıq şüşəni metaldan ayırır. Diaqonal metal
xaç 32×32-də şüşənin bir hissəsini örtür; daha xırda ikon tələb olunsa,
ilk sadələşdirəcəyimiz detal budur. Bu, kommersiya səviyyəsi və ya müstəqil
istifadəçi təsdiqi deyil.

[Paket sınağı](PROCEDURAL-ITEM-PACK.md) altı mövzunu, iki ölçünü və altı toxumu
əhatə edir. [Kataloq](PROCEDURAL-CATALOG.md) mənbə və məhdudiyyətləri göstərir.
Növbəti bədii prioritet daha çox mövzu əlavə etmək deyil: qutu və fənərin
daha frontal kamerasını qaya və kristalla eyniləşdirən ortaq proyeksiya və
işıq qaydası qurmaq, sonra həmin 72 nümunəni yenə sınaqdan keçirməkdir.
