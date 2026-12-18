# Item Kit 3/4: vahid kamera və işıq

Bu, mövcud klassik reseptləri əvəz etmir. Bir generatorun ayrı,
**açıq şəkildə seçilən** rejimidir. Dəstəklənən altı mövzuda (fənər,
iksir, sandıq, kristal, qaya, göbələk) **Create → Pixel art → Item kit 3/4**
seç. Dəst ölçüsü 32×32 və ya 64×64 ola bilər. Qalan mövzularda və başqa
stillərdə bu seçim göstərilmir.

![Hər toxum üçün klassik render solda, yeni ortaq kameralı render sağda](images/item-kit-camera-comparison.png)

## Nə dəyişdi

- Altı model **eyni ortoqrafik kameradan** render olunur: 26° yan dönüş
  və 32° hündürlük bucağı. Yanaşma əvvəlki şəkli əymir; həndəsənin
  qabaq, yan və üst səthləri eyni kameradan çəkilir.
- Kamera, dünya ölçüsü və bağlama nöqtəsi toxumla dəyişmir. Toxum
  modelin ölçü nisbətlərini və bəzi detallarını dəyişir. 32×32-də
  pivot **(16, 25)**, 64×64-də **(32, 50)**-dir.
- Sol yuxarı işıq standartdır; sağ işıq ayrıca seçimdir. İstəyə görə
  yer kölgəsi şəffaf fonu qoruyaraq naxışla qurulur. Kilidli palitra
  aktivdirsə bütün görünən piksellər palitraya bağlanır.
- 64×64 fayl eyni 32×32 məntiqi rəsmin dəqiq 2× böyüdülməsidir,
  əlavə xırda detal vəd etmir. Qatlar redaktə olunur, amma görünməyən
  3D səthlər ixrac olunan qatların içində saxlanmır.
- PNG+JSON ixracında kamera parametrləri və istifadə olunan resept saxlanır.
  Klassik reseptlərdə profilin olmaması köhnə pikselləri dəyişdirmir.

## Nəticə və növbəti iş

Altı mövzu × altı toxum × iki ölçü üzrə **72 nəticə** yoxlanıb.
Şəffaflıq, kənar boşluğu, palitra, sabit toxum, fərqli toxum üçün
görünən dəyişiklik və 32→64 ölçülərində dəqiq 2× uyğunluğu təsdiqlənib.

Vizual baxışda fənər və sandığın üst və yan səthləri artıq eyni
bucaqdan görünür. Kristalın üzü də həmin həndəsəyə uyğun oturur.
Yeni görünüş daha ardıcıldır, amma klassik iksir və göbələk hələ
daha dolğun ikonlardır. Növbəti iş yeni mövzu deyil: həmin ikisinin
material kontrastını bir real inventar fonunda 1× ölçüdə yaxşılaşdırmaq.

Təkrar sınaq:

```sh
node scripts/check-item-kit.js
node --test tests/item-kit.test.js
node scripts/check-item-kit-browser.js
node scripts/check-procedural-godot.js output/item-kit-projection/godot-lantern
```
