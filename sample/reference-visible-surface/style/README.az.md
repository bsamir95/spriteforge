# Görünən səth — müstəqil material sınağı

Mənbə: Crawl CC0 mangrove2, art agentinin yeni seçdiyi 32×32 istinad. Əl ilə təsdiqlənən qəhvəyi RGB siyahısı, gövdə və yarpaq başlanğıc nöqtələri və qara kontur istisnaları istifadə olundu. Semantik material tanıma iddiası yoxdur.

- 695 görünən pikseldən 476 bölmələrə təyin edildi, 219 saxlanıldı (214 qara kontur və 5 toxumla əlaqəsiz).
- Orijinal və qatlara ayrılmış kompozit eyni qaldı; 89 gövdə pikseli dəyişdi, 927 digər koordinatın RGBA dəyəri toxunulmaz qaldı, alpha/siluet tam qorundu.
- Willow layihəsinin hazır palitrasından seçilmiş dörd tünd tonu yalnız yaddaşdakı nüsxədə taxta rampası kimi qeyd etdik. Tünd rampa birinci açıq variantdan az kontrast itkisi göstərdi (24→11 birləşmiş, 6→2 tərs detal kənarı).
- 5 rəngli detal seçimi dörd rəngli yanaşmadan üstün olmadı. Qara kontur və yarpaq çox tünd qaldığından bütöv üslub uyğunlaşması və premium keyfiyyət təsdiqlənmir. Native 1× və 8× müqayisə: solda orijinal, ortada dörd rəng, sağda detal palitrası.
- Repozitoriya və əsas Willow layihəsi dəyişdirilmədi.

## Məhdud alternativ — yekun rədd

Həqiqi Willow layihəsinin 64×80 Meadow broadleaf ağacının rənglərini SDK vasitəsilə çıxardıq. Alternativ sınaqda gövdə üçün eyni isti taxta tonları (#694936, #896047, #b47b52, #d9a36a) və mütləq parlaqlıq xəritələmə, yarpaq üçün mövcud ot rampası və əlavə #a9bc72 tonu seçildi. Bu seçimdə 92 gövdə və 384 yarpaq pikseli dəyişdi; 543 qara kontur və şəffaf piksel dəqiq eyni qaldı. Mənbə və qat kompoziti dəyişmədi.

`alternative-1x.png` — native ölçüdə soldan sağa orijinal, yalnız isti gövdə, isti gövdə+yarpaq, mövcud Willow ağacı; `alternative-4x.png` eyni düzülüşün 4× böyütməsidir. Fərqli canvas ölçüləri gizlədilmir, miqyas eynidir. Yaşıl uyğunluğu yaxşılaşsa da tünd gövdə yastı qəhvəyi səthə çevrildi; yalnız gövdə üçün 93 detal kənarı birləşdi, bütün materiallar üçün 333 kənar birləşdi. Əvvəlki variantda 11 idi. Bu metriklər eyni sahədə hesablanmır; bütün materialdakı sayın yalnız gövdə ölçüsü ilə birbaşa faiz müqayisəsi düzgün deyil. **Alternativ rədd edilir**: qarşıya qoyulan təbii material detallarını qoruma məqsədi ödənmədi. Heç bir variant təsdiqlənmiş premium nümunə kimi yayımlanmır.

Təkrar sınaq (repo kökündən):
```
node sample/reference-visible-surface/style/mangrove.mjs
node sample/reference-visible-surface/style/mangrove-alternative.mjs
```

## Yeni CC0 holdout — sarcophagus

`node sample/reference-visible-surface/style/sarcophagus-style.mjs` ilə təkrar edilir. Əvvəlcədən nəzərdən keçirilmiş 292 piksellik ochre maskası dəqiq yüklənildi, ayrıca redaktə olunan qata ayrıldı. Layihənin mövcud yeddi isti swatch-ı (tünd qəhvəyidən açıq qızılıya: #694936, #896047, #b18b52, #d9a36a, #e0b969, #eac58a, #f1d79a) istifadə edildi. Operator metal rəng rolu seçdi; materialın semantik metal olduğu iddia edilmir.

- Seçilmiş 292 piksel dəyişdi və 7/7 rəng saxlandı. 732 seçilməyən piksel, alpha, ilkin mənbə və ara qat kompoziti dəqiq eyni qaldı.
- 428 material-daxili fərqli güclü kənarın dördrəngli müqayisədə 86-sı itirdi; yeddirəngli variantda **0** itdi və **0** tərs döndü. Bütöv kompozitdə 0 itmiş, 3 tərs kənar qaldı (material sərhədi); fərqli sahələr olduğu üçün qarışdırılmamalıdır.
- Native 1× və 4× müqayisədə sol orijinal, sağ seçilmiş materialın yeni variantıdır. Qızılı rəng daha isti, açıq və sakit göründü; ornamentin xırda zolaqları oxunur. Bütün obyektin üslub çevrilməsi və premium keyfiyyət iddia edilmir.
