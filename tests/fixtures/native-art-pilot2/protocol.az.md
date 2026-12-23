# İkinci yerli asset pilotu — müstəqil QA protokolu

İlkin və son PNG-ləri ayrı saxla. İlk vizual qiymətləndirmə yalnız actual PNG 1× və nearest-neighbor 3× əsasında, mənbə kodu açılmadan aparılır. Eyni 28 rəngli palitra, 32px dünya toru, 3/4 kamera, üst-sol işıq və alt-sağ kölgə. Qiymət subyektiv daxili göstəricidir; texniki test və bazar keyfiyyəti təsdiqi deyil.

## Hesab
- Siluet, miqyas və native oxunaqlılıq: 30%.
- Dərinlik, işıq, material və əlaqəli detal: 30%.
- Palitra və qruplaşdırılmış piksel nəzarəti: 25%.
- Əvvəlki altı obyektlə paket/miqyas uyğunluğu: 15%.
- Yekun 0,3 addımla. 8,5 aspirasiya; zəif görünüşü texniki testlə və ya orta balla gizlətmə. Bir bounded düzəliş passı.

## Kateqoriya
- Bazar piştaxtası: canopy parçadan oxunur, ön/yan səth və dirək təması; mallar piştaxtaya oturur; altdakı boşluq görünür; hər detalın ayrı təmkinli silueti. Bütün malları bir qara-böyük kütləyə yığma.
- Xarabalıq tağ: açıq passage/piyada hissəsi, kütləli daş bloklar və real tağ dərinliyi; qırıq, aşınma və mamır təbii qruplar; boşluq və collision ayrılır, tağın üstü ayaq izi deyil.
- Herbalist/blacksmith rack: özəlliklər eyni baza şablonunun rəng dəyişimi deyil, funksional fərqli siluet; taxta, metal/şüşə/bitki uyğun; tool/prop-lar kiçik miqyasda oxunur; ayaq/pivot yerdə.

## Texniki
- Palette və görünən alfa; yarı şəffaf yalnız ayrıca kölgə; margin və native px ölçü, collision/pivot.
- Native project və ayrıca editable archive restore, byte-exact exported PNG, editable layers, no imported reference pixels.
- Variantlarda transform və pivot metadata sabit, orijinal dəyişmir. Vizual variant keyfiyyəti ayrıca qiymətləndirilir.
- İstifadəçi üçün yalnız real render A/B 1×/3×; yaxşılaşdırma və qalan qüsurlar dürüst göstərilir.
