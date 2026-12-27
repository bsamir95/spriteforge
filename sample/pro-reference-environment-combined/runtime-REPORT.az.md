# Birləşmiş səhnə — real oyun mühərriki yoxlaması

**Baza:** 6ca352b. Mövcud 384×320 Willow səhnəsinin surətində oyunçu üçün Walk20/Run48 təyin edildi; əvvəlki səhnə, 32 əvvəlki asset, 60 native personaj kadrı, 80 dekor animasiya kadrı (10 ot instansı) və terrain/prop baytları qorundu. Heç bir şəkil yenidən çəkilmədi. Editable layihə və hər iki engine ZIP burada saxlanılıb.

- **Godot 4.8:** real 4 istiqamət, fiziki Shift, 20 px/s Walk və 48 px/s Run sürəti, keçid zamanı bir yeriş tick-i, buraxıldıqda Idle, maneədə Idle. 28 yoxlanmış oyunçu texture readback-də 0 görünən RGB və 0 alpha fərqi. Tam hash ilk yoxlamada fərqli idi: import edilmiş texture-lərdə 11,425 şəffaf (alpha 0) pikselin gizli RGB-si dəyişib; 358–486/frame. [Godot-un Fix Alpha Border izahı](https://docs.godotengine.org/en/4.8/tutorials/assets_pipeline/importing_images.html) ilə uyğun gəlir. Bu, PNG və görünən native artwork fərqi deyil. Bütün 10 ot instansı həqiqətən faza dəyişdi, nümunə götürülmüş 10 texture exact RGBA idi.
- **Phaser 4 / Chromium:** real düymələr, 4 istiqamətdə Walk20, Run48, Shift buraxıldıqda Walk və input buraxıldıqda Idle. Bütün daxil edilmiş 6 Run kadr indeksi hər istiqamətdə faktiki müşahidə edildi, Walk 0–3 nümunələri; bütöv walk dövrəsi yoxlanmış kimi göstərilmir. Maneədə oyuncu x=5, Idle. Ot fazaları dəyişdi; görünən şimal-qərb otu native framebuffer-də exact yoxlanıldı.
- **Native screenshot:** actual canvas 384×320; 2× variant yalnız nearest-neighbor. Artırılmış ölçü yeni detal deyil.
- **Səssiz oyun nümunəsi:** 17 faktiki canvas çəkilişi, 1.87 saniyə, 123 rəng, native və 2× GIF decoded RGB hər kadrla exact. Bu, qeydə alınmış qısa nümunədir, davamlı və ya seamless loop iddiası deyil.

Hərəkət texniki olaraq işləyir. Bədii görkəm, ayağın yerdə sürüşmə ehtimalı və perspektiv/üslub uyğunluğu ayrıca qiymətləndirilməlidir; avtomatik premium bal verilmir. Tam native RGBA export və engine import-dakı şəffaf RGB fərqi ayrı-ayrı ölçülüb.

## Təkrar icra

Bu qovluqdakı `runtime-report.json`, `runtime-godot-alpha-diagnostics.json` və `runtime-native.png` yuxarıdakı faktiki sınağın saxlanmış nəticələridir. Kod ayrılıqda təkrar icra olunmaq üçün saxlanılıb; repozitoriyaya köçürüləndən sonra təkrar ağır sınaq başladılmayıb. İşlək checkout-da:

```sh
# Artıq hazırlanmış editable birləşmiş layihə faylı ilə:
GODOT=godot node scripts/pro-reference-environment-combined/export-godot.mjs \
  sample/pro-reference-environment-combined/combined.spriteforge /tmp/spriteforge-combined-proof

CHROMIUM=/tmp/chromium node scripts/pro-reference-environment-combined/phaser-capture.mjs \
  sample/pro-reference-environment-combined/combined.spriteforge /tmp/spriteforge-combined-proof

# İstəyə bağlı, Pillow ilə native və 2x silent GIF:
python scripts/pro-reference-environment-combined/capture-gif.py /tmp/spriteforge-combined-proof
```

Birinci skript in-memory layihənin surətini, export ZIP-lərini, preview və Godot sübutunu yaradır, mənbəni dəyişmir. İkinci skript yalnız həmin ZIP-lərin və mənbənin hash-lərini təsdiqlədikdən sonra real browser gameplay nümunəsini çəkir; fiziki screenshot elementinin fractional CSS crop-u əvəzinə native canvas PNG alınır. ZIP-lər, böyük redundant layihə arxivləri və müvəqqəti GIF kadrları tarixçəyə ikinci dəfə əlavə edilmir.
