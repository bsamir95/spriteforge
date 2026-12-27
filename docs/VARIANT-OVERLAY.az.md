# Redaktə edilə bilən variasiya: hazır örtük layının köçürülməsi

Bu iş axını qar, mövcud işıq, yosun, zədə və başqa **əvvəlcədən çəkilmiş** örtük layını uyğun baza rəsminə köçürür. Yeni sənət və ya avtomatik material seçimi yaratmır.

## UI

Asset Library → Paket redaktəsi → Laylı variasiya köçürməsi. Baza assetini, yoxlanılmış donor assetini, donordakı ən üst görünən örtük layını seçin. Hər baza kadrı üçün donor kadr nömrəsini sıfırdan başlayaraq yazın (məs. `0,1,2,3,4,5`). Native əvvəl/sonra görüntüsündə bütün kadrlar yuxarıdan aşağı göstərilir. Sol sütun baza, sağ sütun nəticədir. Yalnız baxışdan sonra kopiyanı saxlayın.

**Çox variasiya lazım olanda:** hər bazanın/donorun layını, adını və kadr uyğunluğunu seçib `Variasiyanı növbəyə əlavə et` düyməsini basın. Növbəni boş saxlasanız əvvəlki tək variasiya axını dəyişmir. Növbə doludursa önizləmə yalnız orada saxlanmış reseptləri götürür, hazırkı əlavə edilməmiş formanı yox. Hər variasiyanın adını, baza/donorunu və xəritələnmiş kadrlarını ayrıca yoxlayın; 1×/3× baxışı bütün nəticələrə tətbiq olunur. Yalnız ehtiyac olduqda uğursuz və ya istənməyən sətri silin və yenidən önizləyin. Dəqiq eyni variasiyanın təkrar əlavə olunması bloklanır. 8 variasiyanın hamısını bir `Preview`/bir təsdiq/bir Undo revision ilə işləmək mümkündür. Növbə və forma düzəlişi əvvəlki təsdiqi etibarsız edir, versiya/token qoruması dəyişməyib.

Batch rədd olunarsa core xətanın əvvəlində növbənin bir əsaslı sıra nömrəsini, hazırlanan adı və baza adını göstərir; əvvəlki qoruma xətası və kodu saxlanılır. Tək variasiya xətası əvvəlki kimi qalır. Qoruyucu seçimləri zəiflətmək olmaz; yalnız həmin sətri düzəldin/silin.

**Hazır gizli laylar:** baza assetində qar, payız və ya işıq örtüyü artıq çəkilibsə, ayrıca donor yaratmaq lazım deyil. `Əsas assetin gizli layından istifadə et` düyməsini basın, həmin layı seçib əvvəl/sonra baxın. Nəticə orijinaldan ayrı native nüsxədir; seçilmiş lay mövcud ID və kadrları ilə görünən olur, digər laylar eyni qalır. Bu rejim yalnız görünən layların üstündə yerləşən, normal, tam opacity-li və maskasız gizli örtüyə və orijinal kadr ardıcıllığına icazə verir.

## MCP, CLI, SDK

`workflow.variant_overlay_preview` və `workflow.variant_overlay_commit` eyni core funksiyasını istifadə edir. `system.search` sorğusunda “layered variant transfer” və ya “qar layını köçür” yazın. CLI və SDK eyni resept JSON-u qəbul edir.

```json
{
  "version": 1,
  "variants": [{
    "sourceAssetId": "normal-stump",
    "donorAssetId": "snow-stump",
    "donorLayerId": "snow-layer",
    "name": "Stump · winter",
    "layerName": "Snow",
    "frameMap": [0],
    "allowOnePixelGrowth": true
  }]
}
```

Commit üçün preview nəticəsindəki `previewToken` və cavabın layihə `version` dəyərini `expectedVersion` kimi ötürün. MCP compact `system.invoke` zamanı `expectedVersion` xarici dispatch parametridir, `args` daxilində deyil.

Hazır gizli lay üçün eyni reseptdə `sourceAssetId` və `donorAssetId` dəyərlərini eyni baza ID-si edin, `donorLayerId` gizli layın ID-si, `frameMap` isə orijinal sıra `[0,1,...]` olsun. Yeni MCP tool və ayrıca schema yoxdur. Nəticədə həmin layın əlavə nüsxəsi yaradılmır, sadəcə yeni assetdə görünən olur.

## Təhlükəsizlik və məhdudiyyətlər

- Eyni ölçü, anchor, pivot, piksel və dünya miqyası; donor örtükdən başqa baza rəsmi hər uyğun kadrda RGBA üzrə tam eyni olmalıdır. Tək statik örtüyü dəyişən külək kadrlarına kor-koranə köçürmək olmaz.
- Ayrı donor örtüyü görünən, öz bazasındakı örtük isə gizli olmalıdır. Hər ikisi normal qarışım rejimli, tam opacity-li lay olmalı və örtük pikselləri yalnız layihə palitrasından seçilməlidir.
- Standart olaraq siluet genişlənmir. Açıq opt-in yalnız baza siluetindən 1 piksel məsafədə genişlənmə verir. Qorunan sahələrə müdaxilə qəbul edilmir.
- Hər kadrın əvvəl/sonra RGBA hash-i var; commit nəticəsi preview ilə dəqiq yoxlanılır. Köhnə laylar, kadr/clip vaxtları və anchor saxlanılır. Nəticə ayrı native assetdir; bir Undo bütün variasiyaları geri qaytarır.
- Məhdudiyyət: 256×256, ümumilikdə 1 megapiksel və 24 kadr, 8 variasiya (UI və core). Riq, mesh, bağlı üslub/direction set, xəritə və atlas dəstəklənmir. Başqa pozaya örtük proyeksiya etmir və avtomatik fəsil generatoru deyil.
